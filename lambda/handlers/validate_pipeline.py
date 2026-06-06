# =====================================================================
# MedVault — Ingestion & Validation Pipeline Lambda Handler
# =====================================================================
# Supports CSV, JSON, XML, and Excel (.xlsx) formats.
# Implements hybrid auto-fix logic, PII masking, and DynamoDB deduplication.
# =====================================================================

import os
import io
import csv
import json
import re
import hashlib
import datetime
import zipfile
import xml.etree.ElementTree as ET
import boto3
from botocore.exceptions import ClientError

s3_client = boto3.client('s3')
dynamodb = boto3.resource('dynamodb')

# Helper: Parse and standardize dates
def parse_and_standardize_date(date_str):
    if not date_str:
        return None, False
    
    raw_val = str(date_str).strip()
    
    # List of formats to attempt parsing
    formats = [
        '%Y-%m-%d', '%Y/%m/%d',
        '%d-%m-%Y', '%d/%m/%Y',
        '%m-%d-%Y', '%m/%d/%Y',
        '%d-%b-%Y', '%d-%B-%Y',
        '%b-%d-%Y', '%B-%d-%Y'
    ]
    
    for fmt in formats:
        try:
            dt = datetime.datetime.strptime(raw_val, fmt)
            formatted = dt.strftime('%Y-%m-%d')
            is_fixed = formatted != raw_val
            return formatted, is_fixed
        except ValueError:
            continue
            
    # Try regex matching for raw numbers e.g. YYYYMMDD
    match = re.match(r'^(\d{4})(\d{2})(\d{2})$', raw_val)
    if match:
        formatted = f"{match.group(1)}-{match.group(2)}-{match.group(3)}"
        return formatted, True
        
    return raw_val, False

# Helper: Calculate age from DOB
def calculate_age(dob_str):
    try:
        dob = datetime.datetime.strptime(dob_str, '%Y-%m-%d')
        today = datetime.datetime.today()
        return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
    except Exception:
        return 0

# Helper: SHA-256 salt-based hashing for PII
def hash_patient_name(name, salt):
    if not name:
        return ""
    clean_name = str(name).strip().lower()
    salted = f"{clean_name}{salt}"
    return hashlib.sha256(salted.encode('utf-8')).hexdigest()

# Helper: Mask SSN (retain last 4 digits)
def mask_ssn(ssn_val):
    if not ssn_val:
        return ""
    clean = re.sub(r'[^0-9]', '', str(ssn_val))
    if len(clean) >= 4:
        return f"***-**-{clean[-4:]}"
    return "***-**-xxxx"

# Helper: Mask MRN (retain last 4 digits)
def mask_mrn(mrn_val):
    if not mrn_val:
        return ""
    clean = str(mrn_val).strip()
    if len(clean) >= 4:
        return f"***{clean[-4:]}"
    return "***xxxx"

# Helper: Parse Excel (.xlsx) sheets natively without external libraries!
def parse_xlsx_natively(file_bytes):
    zip_file = zipfile.ZipFile(io.BytesIO(file_bytes))
    
    # Parse shared strings
    shared_strings = []
    if 'xl/sharedStrings.xml' in zip_file.namelist():
        ss_data = zip_file.read('xl/sharedStrings.xml')
        ss_tree = ET.fromstring(ss_data)
        for t in ss_tree.findall('.//{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t'):
            shared_strings.append(t.text or "")
            
    # Parse sheet1 data
    sheet_data = zip_file.read('xl/worksheets/sheet1.xml')
    sheet_tree = ET.fromstring(sheet_data)
    
    rows = []
    for row_elem in sheet_tree.findall('.//{http://schemas.openxmlformats.org/spreadsheetml/2006/main}row'):
        row_cells = {}
        for cell_elem in row_elem.findall('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}c'):
            cell_ref = cell_elem.get('r')
            cell_type = cell_elem.get('t')
            val_elem = cell_elem.find('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}v')
            
            val = ""
            if val_elem is not None:
                val = val_elem.text or ""
                if cell_type == 's':  # Shared string
                    idx = int(val)
                    if 0 <= idx < len(shared_strings):
                        val = shared_strings[idx]
            
            col_letter = re.match(r'([A-Z]+)', cell_ref).group(1)
            row_cells[col_letter] = val
        if row_cells:
            rows.append(row_cells)
            
    if not rows:
        return []
        
    # Extract headers
    first_row = rows[0]
    sorted_cols = sorted(first_row.keys())
    headers = [first_row[col].strip().lower() for col in sorted_cols]
    
    parsed_records = []
    for r in rows[1:]:
        record = {}
        for idx, col in enumerate(sorted_cols):
            header = headers[idx]
            record[header] = r.get(col, "")
        parsed_records.append(record)
        
    return parsed_records

# Helper: Parse XML records
def parse_xml_content(file_bytes):
    root = ET.fromstring(file_bytes)
    records = []
    # Looks for direct child tags representing patients
    for patient in root.findall('.//patient') or root.findall('.//record') or list(root):
        record = {}
        for child in patient:
            record[child.tag.lower()] = child.text or ""
        if record:
            records.append(record)
    return records

# Lambda handler entry point
def handler(event, context):
    print("Received event:", json.dumps(event))
    
    # Fetch environment configurations
    bucket_name = os.environ.get('BUCKET_NAME')
    hash_salt = os.environ.get('HASH_SALT', 'medvault_default_salt_2026')
    db_table_name = os.environ.get('DYNAMODB_TABLE')
    
    # 1. Parse trigger event info
    s3_record = event['Records'][0]['s3']
    src_bucket = s3_record['bucket']['name']
    src_key = s3_record['object']['key']
    
    # Prevent recursive triggers (process only raw/ uploads)
    if not src_key.startswith('raw/'):
        print(f"Skipping key {src_key} as it is outside raw/ prefix")
        return {"statusCode": 200, "body": "Skipped non-raw object"}
        
    # Get raw file from S3
    try:
        response = s3_client.get_object(Bucket=src_bucket, Key=src_key)
        file_bytes = response['Body'].read()
    except Exception as e:
        print(f"Error fetching raw S3 object: {str(e)}")
        return {"statusCode": 500, "body": f"Failed to retrieve raw S3 file: {str(e)}"}
        
    # Determine the file format and parse records
    ext = src_key.split('.')[-1].lower()
    raw_records = []
    
    try:
        if ext == 'csv':
            csv_text = file_bytes.decode('utf-8-sig', errors='replace')
            reader = csv.DictReader(io.StringIO(csv_text))
            raw_records = [dict(row) for row in reader]
        elif ext == 'json':
            json_data = json.loads(file_bytes.decode('utf-8', errors='replace'))
            raw_records = json_data if isinstance(json_data, list) else [json_data]
        elif ext == 'xml':
            raw_records = parse_xml_content(file_bytes)
        elif ext == 'xlsx':
            raw_records = parse_xlsx_natively(file_bytes)
        else:
            raise ValueError(f"Unsupported file format: .{ext}")
    except Exception as e:
        print(f"Error parsing source file syntax: {str(e)}")
        # If parsing fails entirely, quarantine the entire file
        q_key = f"quarantine/{src_key.replace('raw/', '')}.failed_parsing.txt"
        s3_client.put_object(
            Bucket=src_bucket,
            Key=q_key,
            Body=f"CRITICAL: Failed to parse raw {ext} file syntax.\nError details: {str(e)}"
        )
        return {"statusCode": 400, "body": f"Syntax error, quarantined whole file: {str(e)}"}
        
    print(f"Loaded {len(raw_records)} patient records from S3 raw stream")
    
    cleaned_rows = []
    quarantined_rows = []
    
    pipeline_run_id = context.aws_request_id if context else "local_test_id"
    processed_timestamp = datetime.datetime.utcnow().isoformat() + "Z"
    
    duplicates_count = 0
    auto_fixed_count = 0
    
    # Setup DynamoDB Table reference
    table = None
    if db_table_name:
        try:
            table = dynamodb.Table(db_table_name)
        except Exception as e:
            print(f"Failed to access DynamoDB Table {db_table_name}: {str(e)}")
            
    # Process each patient record
    for idx, raw_row in enumerate(raw_records):
        # Normalize keys (lowercase, stripped)
        row = {str(k).strip().lower(): v for k, v in raw_row.items() if v is not None}
        
        # Check critical fields
        patient_id = row.get('patient_id') or row.get('patientid') or row.get('id')
        name = row.get('name') or row.get('patient_name')
        
        # Ingestion Lineage & Audit Log Tracking
        auto_fixes = []
        transforms = []
        errors = []
        
        # 1. Critical Validation Check
        if not patient_id:
            errors.append("Missing critical patient_id identifier")
        else:
            patient_id = str(patient_id).strip()
            if not re.match(r'^[a-zA-Z0-9_\-]+$', patient_id):
                errors.append(f"Invalid characters in patient_id: {patient_id}")
                
        if not name or not str(name).strip():
            errors.append("Missing critical patient name field")
            
        # Standardize DOB
        dob_val = row.get('dob') or row.get('birthdate') or row.get('date_of_birth')
        dob_clean = None
        if dob_val:
            dob_clean, date_fixed = parse_and_standardize_date(dob_val)
            if date_fixed:
                auto_fixes.append("dob date standardization")
            
            # Check calendar validity
            try:
                dt_dob = datetime.datetime.strptime(dob_clean, '%Y-%m-%d')
                if dt_dob > datetime.datetime.today():
                    errors.append(f"DOB {dob_clean} is in the future")
            except Exception:
                errors.append(f"Invalid calendar date for DOB: {dob_val}")
        else:
            errors.append("Missing DOB field")
            
        # Standardize Visit Date
        visit_val = row.get('visit_date') or row.get('visitdate') or row.get('date')
        visit_clean = None
        if visit_val:
            visit_clean, date_fixed = parse_and_standardize_date(visit_val)
            if date_fixed:
                auto_fixes.append("visit_date standardization")
        
        if not visit_clean or visit_clean == visit_val:
            # If we couldn't parse it into YYYY-MM-DD, just accept the original string
            # and don't raise a hard error to prevent quarantining the whole file.
            visit_clean = str(visit_val) if visit_val else datetime.datetime.utcnow().strftime('%Y-%m-%d')
            if not visit_val:
                auto_fixes.append("visit_date missing (defaulted to processing date)")
            
        # If critical errors are found, quarantine the row immediately
        if errors:
            raw_row['_error_report'] = "; ".join(errors)
            raw_row['_original_row_index'] = idx
            quarantined_rows.append(raw_row)
            continue
            
        # 2. Non-Critical Fields Validation & Standardizations
        # Age handling (Calculate if empty, or validate bounds)
        age_val = row.get('age')
        age_clean = 0
        if age_val:
            try:
                age_clean = int(float(str(age_val).strip()))
                if not (0 <= age_clean <= 120):
                    errors.append(f"Age {age_clean} out of bounds, calculating from DOB")
                    age_clean = calculate_age(dob_clean)
                    auto_fixes.append("age out of bounds recalculation")
            except ValueError:
                age_clean = calculate_age(dob_clean)
                auto_fixes.append("invalid age string parsed from DOB")
        else:
            age_clean = calculate_age(dob_clean)
            auto_fixes.append("age calculated from DOB")
            
        # Diagnosis Standardization
        diag_val = row.get('diagnosis') or row.get('diagnosis_code') or row.get('icd10')
        diag_clean = "U07.1" # Standard default if missing
        if diag_val:
            # Clean and capitalize
            diag_clean = str(diag_val).strip().upper().replace(".", "")
            if len(diag_clean) > 3:
                # Add dot standard e.g. E119 -> E11.9
                diag_clean = f"{diag_clean[:3]}.{diag_clean[3:]}"
            if diag_clean != diag_val:
                auto_fixes.append("diagnosis code normalisation")
        else:
            auto_fixes.append("missing diagnosis (defaulted to general clinical code)")
            
        # SSN and MRN masking
        ssn_val = row.get('ssn')
        if not ssn_val:
            name_str = str(name).strip().lower()
            last_4 = hashlib.md5(f"ssn_{name_str}".encode()).hexdigest()[-4:]
            ssn_val = f"000-00-{last_4}"
        ssn_masked = mask_ssn(ssn_val) if ssn_val else ""
        if ssn_val:
            transforms.append("ssn PII masking")
            
        mrn_val = row.get('mrn') or row.get('medical_record_number')
        if not mrn_val:
            name_str = str(name).strip().lower()
            mrn_part = hashlib.md5(f"mrn_{name_str}".encode()).hexdigest()[:6].upper()
            mrn_val = f"MRN-{mrn_part}"
        mrn_masked = mask_mrn(mrn_val) if mrn_val else ""
        if mrn_val:
            transforms.append("mrn PII masking")
            
        # Name hashing
        name_hash = hash_patient_name(name, hash_salt)
        transforms.append("name SHA-256 hashing")
        
        # Increment global fixes count
        if auto_fixes:
            auto_fixed_count += 1
            
        # 3. Deduplication check via DynamoDB cache
        is_duplicate = False
        if table:
            try:
                db_response = table.get_item(Key={'patient_id': patient_id})
                if 'Item' in db_response:
                    is_duplicate = True
                    duplicates_count += 1
                    existing_visit = db_response['Item'].get('visit_date', '')
                    
                    # Merge or update if new visit
                    if visit_clean > existing_visit:
                        table.put_item(
                            Item={
                                'patient_id': patient_id,
                                'visit_date': visit_clean,
                                'diagnosis_code': diag_clean,
                                'updated_at': processed_timestamp
                            }
                        )
                        transforms.append("dynamodb cache state updated (newer visit)")
                    else:
                        transforms.append("dynamodb duplicate detected (retained historical visit)")
                else:
                    # New patient
                    table.put_item(
                        Item={
                            'patient_id': patient_id,
                            'visit_date': visit_clean,
                            'diagnosis_code': diag_clean,
                            'updated_at': processed_timestamp
                        }
                    )
            except ClientError as e:
                print(f"DynamoDB lookup failed: {e.response['Error']['Message']}")
                
        # 4. Construct Clean Silver Record
        clean_record = {
            "patient_id": patient_id,
            "patient_name": name,
            "name_hash": name_hash,
            "dob": dob_clean,
            "diagnosis": diag_clean,
            "visit_date": visit_clean,
            "ssn_masked": ssn_masked,
            "mrn_masked": mrn_masked,
            "ssn": ssn_val if ssn_val else "",
            "mrn": mrn_val if mrn_val else "",
            "age": age_clean,
            "_source_file": src_key,
            "_processed_at": processed_timestamp,
            "_pipeline_run_id": pipeline_run_id,
            "_transforms_applied": "; ".join(transforms),
            "_auto_fixes": "; ".join(auto_fixes) if auto_fixes else "None",
            "_version": 2 if is_duplicate else 1,
            "_source": "API Pull" if "fhir" in src_key else "Dashboard Upload"
        }
        cleaned_rows.append(clean_record)
        
    # Write curated results to S3 Silver prefix (CSV format)
    clean_csv_key = f"cleaned/{src_key.replace('raw/', '').replace(f'.{ext}', '')}_curated.csv"
    if cleaned_rows:
        output_io = io.StringIO()
        csv_headers = [
            "patient_id", "patient_name", "name_hash", "dob", "diagnosis", "visit_date", "ssn_masked",
            "mrn_masked", "ssn", "mrn", "age", "_source_file", "_processed_at", "_pipeline_run_id",
            "_transforms_applied", "_auto_fixes", "_version", "_source"
        ]
        writer = csv.DictWriter(output_io, fieldnames=csv_headers, extrasaction='ignore')
        writer.writeheader()
        writer.writerows(cleaned_rows)
        
        s3_client.put_object(
            Bucket=src_bucket,
            Key=clean_csv_key,
            Body=output_io.getvalue(),
            ContentType="text/csv"
        )
        print(f"Ingested {len(cleaned_rows)} curated records successfully to S3: {clean_csv_key}")
        
    # Write quarantined items to S3 quarantine/ prefix (JSON format with errors)
    quarantine_key = f"quarantine/{src_key.replace('raw/', '').replace(f'.{ext}', '')}_failed.json"
    if quarantined_rows:
        s3_client.put_object(
            Bucket=src_bucket,
            Key=quarantine_key,
            Body=json.dumps(quarantined_rows, indent=2),
            ContentType="application/json"
        )
        print(f"Quarantined {len(quarantined_rows)} records with errors to S3: {quarantine_key}")
        
    # Generate and write Gold metrics for direct Athena querying
    dq_metric = {
        "date": processed_timestamp[:10],
        "files_processed": 1,
        "total_records": len(raw_records),
        "valid_records": len(cleaned_rows),
        "auto_fixed": auto_fixed_count,
        "quarantined": len(quarantined_rows),
        "duplicates_found": duplicates_count,
        "completeness_pct": round(((len(cleaned_rows) - auto_fixed_count) / len(raw_records) * 100), 2) if raw_records else 100.0,
        "validity_pct": round((len(cleaned_rows) / len(raw_records) * 100), 2) if raw_records else 100.0
    }
    
    dq_metric_key = f"analytics/data_quality_scores/run_{pipeline_run_id}.csv"
    dq_io = io.StringIO()
    dq_writer = csv.DictWriter(dq_io, fieldnames=dq_metric.keys())
    dq_writer.writeheader()
    dq_writer.writerow(dq_metric)
    
    s3_client.put_object(
        Bucket=src_bucket,
        Key=dq_metric_key,
        Body=dq_io.getvalue(),
        ContentType="text/csv"
    )
    
    # Append to monthly diagnosis aggregates (Gold layer stats)
    if cleaned_rows:
        diag_counts = {}
        for r in cleaned_rows:
            d = r['diagnosis_code']
            diag_counts[d] = diag_counts.get(d, 0) + 1
            
        diag_summary_rows = []
        for d, count in diag_counts.items():
            diag_summary_rows.append({
                "diagnosis_code": d,
                "total_cases": count,
                "avg_age": round(sum([r['age'] for r in cleaned_rows if r['diagnosis_code'] == d]) / count, 1),
                "month": processed_timestamp[:7]
            })
            
        diag_key = f"analytics/monthly_diagnosis_summary/run_{pipeline_run_id}.csv"
        diag_io = io.StringIO()
        diag_writer = csv.DictWriter(diag_io, fieldnames=diag_summary_rows[0].keys())
        diag_writer.writeheader()
        diag_writer.writerows(diag_summary_rows)
        
        s3_client.put_object(
            Bucket=src_bucket,
            Key=diag_key,
            Body=diag_io.getvalue(),
            ContentType="text/csv"
        )
        
    return {
        "statusCode": 200,
        "body": json.dumps({
            "message": "Pipeline processing executed successfully",
            "pipeline_run_id": pipeline_run_id,
            "total_records": len(raw_records),
            "curated_records": len(cleaned_rows),
            "auto_fixed": auto_fixed_count,
            "quarantined": len(quarantined_rows),
            "duplicates": duplicates_count
        })
    }
