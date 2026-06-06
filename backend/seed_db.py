#!/usr/bin/env python3
"""
Seed Script: populate DynamoDB tables from fixture CSV files via the validation pipeline.
Run from the healthcare-platform root: python3 backend/seed_db.py
"""
import os
import sys
import django

# Script must be run from the healthcare-platform root (one level above backend/)
# python3 backend/seed_db.py
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, PROJECT_ROOT)

os.environ['DJANGO_SETTINGS_MODULE'] = 'backend.config.settings'
# No DEMO_MODE override — always uses real AWS infrastructure

# Load AWS credentials from .env if not already in environment
env_file = os.path.join(PROJECT_ROOT, '.env')
if os.path.exists(env_file):
    with open(env_file, 'r') as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith('#') and '=' in line:
                line = line.replace('export ', '', 1)
                key, _, value = line.partition('=')
                value = value.strip('"').strip("'")
                if key and value and key not in os.environ:
                    os.environ[key] = value

django.setup()

# Now import from api views (which imports all helpers)
from api.views import (
    execute_validation_pipeline,
    save_upload_analytics,
    save_audit_log,
    save_patient_records_batch,
    save_quarantine_records_batch,
    parse_csv_data,
    get_db_connection,
    init_analytics_db,
    get_dynamo_resource,
    get_table_name,
    GOLD_DIR,
    SILVER_DIR,
    QUARANTINE_DIR,
    RAW_DIR,
)
from django.conf import settings

FIXTURE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tests', 'fixtures')
CSV_FILES = [f for f in os.listdir(FIXTURE_DIR) if f.endswith('.csv')]

print(f"Found {len(CSV_FILES)} fixture CSV files to process...")
print(f"Mode: {'DEMO (SQLite)' if settings.DEMO_MODE else 'LIVE AWS (DynamoDB + S3)'}")

# Ensure local SQLite tables exist (used as local cache even in AWS mode)
init_analytics_db()

# Ensure data directories exist
for d in [RAW_DIR, SILVER_DIR, GOLD_DIR, QUARANTINE_DIR]:
    os.makedirs(d, exist_ok=True)

# Check which files have already been processed
already_processed = set()
dynamo = get_dynamo_resource()
if dynamo:
    try:
        table = dynamo.Table(get_table_name("telemetry"))
        response = table.scan(ProjectionExpression="filename")
        already_processed = {r.get("filename") for r in response.get('Items', []) if r.get("filename")}
        print(f"Found {len(already_processed)} files already in DynamoDB telemetry table.")
    except Exception as e:
        print(f"Warning: Could not check DynamoDB for existing files: {e}")

processed = 0
for fname in CSV_FILES:
    fpath = os.path.join(FIXTURE_DIR, fname)
    
    if fname in already_processed:
        print(f"  ✓ Skipping {fname} — already seeded in DynamoDB")
        continue
    else:
        print(f"  + Processing new file: {fname}")

    try:
        with open(fpath, 'r', encoding='utf-8', errors='ignore') as f:
            raw_content = f.read()
        
        records = parse_csv_data(raw_content)
        if not records:
            print(f"  ✗ No records parsed from {fname}")
            continue
        
        print(f"    Parsed {len(records)} records, running validation pipeline...")
        metrics = execute_validation_pipeline(records, fname)
        
        if metrics.get("clean_data"):
            save_patient_records_batch(metrics["clean_data"])

        if metrics.get("quarantined_records_data"):
            save_quarantine_records_batch(metrics["quarantined_records_data"], fname)
        
        save_upload_analytics(fname, metrics)

        quarantined = metrics.get("quarantined_records", 0)
        status_str = "Quarantined" if quarantined > 0 else "Success"
        save_audit_log(
            event_name="IngestionUploadProxy",
            user="seed_migration",
            role="admin",
            resource=fname,
            status=status_str,
            details=f"Seed: validated {metrics.get('validated_records', 0)} records, auto-fixed {metrics.get('schema_corrections', 0)} fields."
        )
        
        print(f"    ✓ Done: total={metrics['total_records']} validated={metrics['validated_records']} quarantined={metrics['quarantined_records']} score={metrics['data_quality_score']}")
        processed += 1

    except Exception as e:
        print(f"  ✗ ERROR processing {fname}: {e}")
        import traceback
        traceback.print_exc()

print(f"\nSeed complete — {processed} files newly processed.")

# Print final summary from DynamoDB
if dynamo:
    try:
        telem_table = dynamo.Table(get_table_name("telemetry"))
        response = telem_table.scan(Select='COUNT')
        telem_count = response.get('Count', 0)
        
        pr_table = dynamo.Table(get_table_name("patient-records"))
        response = pr_table.scan(Select='COUNT')
        pr_count = response.get('Count', 0)
        
        audit_table = dynamo.Table(get_table_name("audit-logs"))
        response = audit_table.scan(Select='COUNT')
        audit_count = response.get('Count', 0)
        
        quar_table = dynamo.Table(get_table_name("quarantine"))
        response = quar_table.scan(Select='COUNT')
        quar_count = response.get('Count', 0)
        
        print(f"DynamoDB Summary: telemetry={telem_count}  patient-records={pr_count}  audit-logs={audit_count}  quarantine={quar_count}")
    except Exception as e:
        print(f"Could not fetch DynamoDB summary: {e}")
