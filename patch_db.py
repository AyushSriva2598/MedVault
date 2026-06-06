import re

with open("backend/api/views.py", "r") as f:
    content = f.read()

# Replace SQLite connection logic
sqlite_logic = r'''import sqlite3

def get_db_connection\(\):
  db_path = os.path.join\(settings.BASE_DIR, "db.sqlite3"\)
  conn = sqlite3.connect\(db_path\)
  conn.row_factory = sqlite3.Row
  return conn'''

dynamo_logic = '''import boto3
from decimal import Decimal

def get_dynamo_resource():
    if not settings.AWS_ACCESS_KEY_ID:
        return None
    return boto3.resource(
        'dynamodb',
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_DEFAULT_REGION
    )

def get_table_name(base_name):
    prefix = settings.BUCKET_NAME.replace("-data-lake", "") if settings.BUCKET_NAME else "medvault-dev"
    return f"{prefix}-{base_name}"
'''
content = re.sub(sqlite_logic, dynamo_logic, content)

# Replace init_analytics_db
init_logic = r'''def init_analytics_db\(\):[\s\S]*?conn\.close\(\)'''
dynamo_init_logic = '''def init_analytics_db():
    pass # Managed by Terraform now'''
content = re.sub(init_logic, dynamo_init_logic, content)

# Replace save_audit_log
save_audit_logic = r'''def save_audit_log.*?print\(f"Failed to write audit log: \{e\}"\)'''
dynamo_audit_logic = '''import uuid

def save_audit_log(event_name, user, role, resource, status, details, ip_address="127.0.0.1"):
  dynamo = get_dynamo_resource()
  if not dynamo: return
  table = dynamo.Table(get_table_name("audit-logs"))
  now_str = datetime.datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')
  try:
    table.put_item(Item={
        "id": str(uuid.uuid4()),
        "event_time": now_str,
        "event_name": event_name,
        "user": user,
        "role": role,
        "ip_address": ip_address,
        "resource": resource,
        "status": status,
        "details": details
    })
  except Exception as e:
    print(f"Failed to write audit log to DynamoDB: {e}")'''
content = re.sub(save_audit_logic, dynamo_audit_logic, content, flags=re.DOTALL)

# Replace save_upload_analytics
save_upload_logic = r'''def save_upload_analytics.*?print\(f"Failed to save upload analytics to DB: \{e\}"\)'''
dynamo_upload_logic = '''def save_upload_analytics(filename, metrics):
  dynamo = get_dynamo_resource()
  if not dynamo: return
  table = dynamo.Table(get_table_name("telemetry"))
  now_str = datetime.datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')
  try:
    table.put_item(Item={
        "id": filename,
        "filename": filename,
        "total_records": metrics.get("total_records", 0),
        "validated_records": metrics.get("validated_records", 0),
        "quarantined_records": metrics.get("quarantined_records", 0),
        "deduplicated_records": metrics.get("deduplicated_records", 0),
        "schema_corrections": metrics.get("schema_corrections", 0),
        "data_quality_score": Decimal(str(metrics.get("data_quality_score", 100.0))),
        "timestamp": now_str,
        "last_accessed": now_str
    })
  except Exception as e:
    print(f"Failed to save upload analytics to DynamoDB: {e}")'''
content = re.sub(save_upload_logic, dynamo_upload_logic, content, flags=re.DOTALL)

# Replace save_patient_records_batch
save_patient_logic = r'''def save_patient_records_batch.*?print\(f"Failed to batch save patient records: \{e\}"\)'''
dynamo_patient_logic = '''def save_patient_records_batch(records):
  dynamo = get_dynamo_resource()
  if not dynamo: return
  table = dynamo.Table(get_table_name("patient-records"))
  try:
    with table.batch_writer() as batch:
      for r in records:
        diagnosis = r.get("diagnosis_code") or r.get("diagnosis", "")
        item = {
            "patient_id": r.get("patient_id"),
            "patient_name": r.get("patient_name", "Unknown"),
            "name": r.get("name", r.get("patient_name", "Unknown")),
            "name_hash": r.get("name_hash"),
            "dob": r.get("dob"),
            "diagnosis_code": diagnosis,
            "diagnosis": diagnosis,
            "visit_date": r.get("visit_date"),
            "ssn_masked": r.get("ssn_masked"),
            "mrn_masked": r.get("mrn_masked"),
            "ssn": r.get("ssn", ""),
            "mrn": r.get("mrn", ""),
            "age": r.get("age", 0),
            "_source_file": r.get("_source_file"),
            "_processed_at": r.get("_processed_at"),
            "_pipeline_run_id": r.get("_pipeline_run_id"),
            "_transforms_applied": r.get("_transforms_applied"),
            "_auto_fixes": str(r.get("_auto_fixes", "0")),
            "_version": r.get("_version", 1),
            "_source": r.get("_source")
        }
        # DynamoDB requires decimals, remove floats
        item = json.loads(json.dumps(item), parse_float=Decimal)
        batch.put_item(Item=item)
  except Exception as e:
    print(f"Failed to batch save patient records: {e}")'''
content = re.sub(save_patient_logic, dynamo_patient_logic, content, flags=re.DOTALL)

with open("backend/api/views.py", "w") as f:
    f.write(content)

