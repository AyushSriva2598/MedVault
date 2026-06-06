# =====================================================================
# MedVault Healthcare Platform — E2E Clinical Pipeline Verification Tests
# =====================================================================

import os
import sys
import json
import unittest

# Configure Python path to find the backend module
SYS_BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if SYS_BASE_DIR not in sys.path:
  sys.path.insert(0, SYS_BASE_DIR)

# Configure Django settings environment
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.config.settings')

import django
django.setup()

from django.test import Client
from django.conf import settings

class MedVaultPipelineTests(unittest.TestCase):

  @classmethod
  def setUpClass(cls):
    settings.DEMO_MODE = True
    from backend.api.views import LOCAL_DYNAMODB, get_db_connection, RAW_DIR, SILVER_DIR, GOLD_DIR, QUARANTINE_DIR
    LOCAL_DYNAMODB.clear()
    import glob
    try:
      conn = get_db_connection()
      cursor = conn.cursor()
      for table in ["patient_records", "upload_analytics", "audit_logs"]:
        try:
          cursor.execute(f"DELETE FROM {table}")
        except Exception:
          pass
      conn.commit()
      conn.close()
    except Exception as e:
      print("Could not clean database in setUpClass:", e)
      
    # Clean local directories
    for folder in [RAW_DIR, SILVER_DIR, GOLD_DIR, QUARANTINE_DIR]:
      for file_path in glob.glob(os.path.join(folder, "*")):
        try:
          if os.path.isfile(file_path):
            os.remove(file_path)
        except Exception:
          pass

  def setUp(self):
    self.client = Client()
    # Force DEMO_MODE = True for E2E tests to run locally without live AWS credentials
    settings.DEMO_MODE = True
    # Paths to local fixtures
    self.fixtures_dir = os.path.join(SYS_BASE_DIR, "tests", "fixtures")
    self.csv_fixture = os.path.join(self.fixtures_dir, "raw_patients.csv")
    self.json_fixture = os.path.join(self.fixtures_dir, "raw_patients.json")
    self.xml_fixture = os.path.join(self.fixtures_dir, "raw_patients.xml")

  def get_admin_token(self):
    response = self.client.post(
        '/api/auth/login',
        data=json.dumps({
            "username": "admin",
            "password": "adminsecretpassword2026"
        }),
        content_type='application/json'
    )
    self.assertEqual(response.status_code, 200)
    res_data = response.json()
    return res_data["access_token"]

  def get_analyst_token(self):
    response = self.client.post(
        '/api/auth/login',
        data=json.dumps({
            "username": "analyst",
            "password": "analystsecretpassword2026"
        }),
        content_type='application/json'
    )
    self.assertEqual(response.status_code, 200)
    res_data = response.json()
    return res_data["access_token"]

  def test_01_authentication_roles(self):
    """
    Test 01: Verify role authentication is strictly handled
    """
    print("\n[E2E TEST 01] Verifying user credentials and role token generation...")
    # Admin credentials checking
    admin_token = self.get_admin_token()
    self.assertTrue(len(admin_token) > 0)
    
    # Analyst credentials checking
    analyst_token = self.get_analyst_token()
    self.assertTrue(len(analyst_token) > 0)

    # Invalid user login attempt checking
    response = self.client.post(
        '/api/auth/login',
        data=json.dumps({
            "username": "hacker",
            "password": "badpassword"
        }),
        content_type='application/json'
    )
    self.assertEqual(response.status_code, 401)
    print(" -> Authentication boundaries verified successfully.")

  def test_02_csv_ingestion_normalization_quarantine(self):
    """
    Test 02: Upload CSV, verify auto-fixer, masking, and missing-fields isolation
    """
    print("\n[E2E TEST 02] Uploading CSV and verifying PII-masking & quarantining...")
    token = self.get_admin_token()
    
    with open(self.csv_fixture, 'rb') as f:
      response = self.client.post(
          '/api/ingest/upload',
          {'file': f},
          HTTP_AUTHORIZATION=f"Bearer {token}"
      )
      
    self.assertEqual(response.status_code, 200)
    res_data = response.json()
    self.assertTrue(res_data["demo_mode"])
    
    metrics = res_data["metrics"]
    self.assertEqual(metrics["total_records"], 5)
    # 3 passed, 1 quarantined (missing patient_id), 1 deduplicated (duplicate patient_id & visit date check)
    self.assertEqual(metrics["validated_records"], 3)
    self.assertEqual(metrics["quarantined_records"], 1)
    self.assertEqual(metrics["deduplicated_records"], 1)
    self.assertEqual(metrics["schema_corrections"], 5) # Dates and diagnostic upper cases auto-fixed!
    self.assertEqual(metrics["data_quality_score"], 60.0)
    print(" -> CSV pipeline validation completed successfully.")

  def test_03_json_ingestion(self):
    """
    Test 03: Upload JSON stream and check FHIR bundle ingestion selectors
    """
    print("\n[E2E TEST 03] Uploading JSON stream and checking clinical field normalizers...")
    token = self.get_admin_token()
    
    with open(self.json_fixture, 'rb') as f:
      response = self.client.post(
          '/api/ingest/upload',
          {'file': f},
          HTTP_AUTHORIZATION=f"Bearer {token}"
      )
      
    self.assertEqual(response.status_code, 200)
    res_data = response.json()
    metrics = res_data["metrics"]
    
    self.assertEqual(metrics["total_records"], 2)
    # Sarah Jenkins passes, Emily Watson gets quarantined due to missing diagnosis ICD-10 code!
    self.assertEqual(metrics["validated_records"], 1)
    self.assertEqual(metrics["quarantined_records"], 1)
    print(" -> JSON stream parsed and validated successfully.")

  def test_04_xml_ingestion(self):
    """
    Test 04: Ingest XML document payloads
    """
    print("\n[E2E TEST 04] Ingesting XML patient documents...")
    token = self.get_admin_token()
    
    with open(self.xml_fixture, 'rb') as f:
      response = self.client.post(
          '/api/ingest/upload',
          {'file': f},
          HTTP_AUTHORIZATION=f"Bearer {token}"
      )
      
    self.assertEqual(response.status_code, 200)
    res_data = response.json()
    metrics = res_data["metrics"]
    
    self.assertEqual(metrics["total_records"], 2)
    self.assertEqual(metrics["validated_records"], 2)
    self.assertEqual(metrics["quarantined_records"], 0)
    print(" -> XML parser selecting completed successfully.")

  def test_05_telemetry_reporting(self):
    """
    Test 05: Verify telemetry endpoints feed aggregated metrics
    """
    print("\n[E2E TEST 05] Testing telemetry endpoints feeding the dashboard...")
    token = self.get_admin_token()
    response = self.client.get(
        '/api/analytics/telemetry',
        HTTP_AUTHORIZATION=f"Bearer {token}"
    )
    self.assertEqual(response.status_code, 200)
    metrics = response.json()
    self.assertTrue(metrics["total_records"] > 0)
    self.assertTrue(metrics["compliance_score"] > 0)
    self.assertTrue(len(metrics["recent_activity"]) > 0)
    self.assertTrue(len(metrics["diagnosis_distribution"]) > 0)
    print(" -> Live dashboard telemetry stats fetched successfully.")

  def test_06_athena_sql_workbench(self):
    """
    Test 06: Test SQL Console workbench and verify role boundaries
    """
    print("\n[E2E TEST 06] Testing Athena SQL Query Console and role boundaries...")
    admin_token = self.get_admin_token()
    analyst_token = self.get_analyst_token()
    
    # 1. Analyst query execution checking (Analyst must receive redacted results)
    response = self.client.post(
        '/api/analytics/query',
        data=json.dumps({"query": "SELECT patient_name, dob, age, ssn, mrn, diagnosis FROM patient_records"}),
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {analyst_token}"
    )
    self.assertEqual(response.status_code, 200)
    res_data = response.json()
    self.assertTrue("columns" in res_data)
    self.assertTrue("rows" in res_data)
    
    # Verify PII fields are redacted for analyst
    cols = res_data["columns"]
    for row in res_data["rows"]:
      for idx, col in enumerate(cols):
        if col.lower() in ['patient_name', 'dob', 'age', 'ssn', 'mrn']:
          self.assertEqual(row[idx], "***REDACTED***")
    
    # 2. Admin query execution (Should pass successfully with real data)
    response = self.client.post(
        '/api/analytics/query',
        data=json.dumps({"query": "SELECT patient_name, dob, age FROM patient_records"}),
        content_type='application/json',
        HTTP_AUTHORIZATION=f"Bearer {admin_token}"
    )
    self.assertEqual(response.status_code, 200)
    admin_data = response.json()
    self.assertTrue(len(admin_data["rows"]) > 0)
    # Verify fields are NOT redacted for admin
    for row in admin_data["rows"]:
      for idx, col in enumerate(admin_data["columns"]):
        if col.lower() in ['patient_name', 'dob', 'age']:
          self.assertNotEqual(row[idx], "***REDACTED***")
          
    print(" -> Athena SQL Console workbench access boundaries validated successfully.")

  def test_07_quarantine_flush(self):
    """
    Test 07: Validate compliance logs and quarantine clean execution triggers
    """
    print("\n[E2E TEST 07] Verifying quarantines and flush commands...")
    token = self.get_admin_token()
    
    # 1. Fetch quarantined records
    response = self.client.get(
        '/api/compliance/quarantine',
        HTTP_AUTHORIZATION=f"Bearer {token}"
    )
    self.assertEqual(response.status_code, 200)
    quar_list = response.json()
    self.assertTrue(len(quar_list) > 0)
    
    # 2. Flush quarantined logs
    response = self.client.delete(
        '/api/compliance/quarantine',
        HTTP_AUTHORIZATION=f"Bearer {token}"
    )
    self.assertEqual(response.status_code, 200)
    self.assertEqual(response.json()["message"], "Quarantine logs successfully flushed and cleared.")
    print(" -> Compliance logs and quarantine flushes executed successfully.")

if __name__ == '__main__':
  unittest.main()
