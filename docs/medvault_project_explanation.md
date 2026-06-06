# MedVault — Complete Project Explanation & System Specification

> [!NOTE]
> **AWS Live Cloud Integration Phase Complete:** MedVault has been upgraded from a static local demo model to a live, end-to-end AWS Cloud Integrated application! By providing your AWS Free Tier credentials, the Django API communicates natively with S3, Glue, and Athena. The backend dynamically writes Silver validated datasets to S3 as standard clinical CSVs, logs aggregated telemetry metrics as Gold JSON metadata, quarantines schema anomalies in real time, executes live asynchronous SQL queries on Athena with automated status polling, and flushes S3 quarantined assets securely on request.

## Executive Summary

MedVault is an enterprise-grade, serverless healthcare data platform designed to orchestrate the ingestion, validation, sanitization, and querying of patient records in a strict HIPAA-compliant environment. The platform offers a multi-channel ingestion architecture capable of receiving diverse clinical formats including **CSV**, **Excel (.xlsx)**, **JSON**, and scheduled pulls from public **HL7 FHIR Web APIs** (specifically using the public HAPI FHIR server).

To balance reliability and usability, MedVault implements a hybrid **Auto-Fix & Validation Pipeline**. Instead of rejecting files with minor formatting inconsistencies, the pipeline automatically corrects compliant fields (e.g., standardizing date formats, trimming whitespaces, normalising string casings) and appends a detailed transformation lineage to each record's metadata. Any rows containing critical, unfixable schema anomalies are isolated and routed to a S3-backed **Quarantine layer**, complete with granular failure reason mappings.

The entire system's cloud architecture is declared parameterically using **Terraform Infrastructure as Code (IaC)**, allowing the backend to be deployed or completely destroyed in minutes. A high-fidelity **Demo Mode** enables seamless, offline portfolio showcasing, bypassing all cloud maintenance fees while preserving fully interactive frontend visualizations.

When live cloud credentials are provided via environment variables, the system transitions smoothly to **Live Online AWS Mode**:
* **Raw Bronze Ingestion**: Ingests files directly into S3 `raw/` prefixes.
* **Auto-Fix & Pipeline**: Runs the complete validation pipeline on the Django server, uploading clean parsed records as S3 `silver/clean_*.csv` files, aggregated execution statistics as `gold/metrics_*.json` summaries, and isolated invalid rows to S3 `quarantine/quarantine_*.json` payloads.
* **Live Telemetry Aggregation**: Aggregates total records, compliance index scores, quality indices, and diagnosis distributions directly by scanning S3 silver/gold keys, providing fully dynamic active charts.
* **Athena SQL Sandbox Broker**: Submits query execution requests asynchronously to Athena, polling progress until completed, returning structured data grids back to the frontend.
* **Secured Quarantine Flushing**: Supports complete S3 object flush operations to wipe quarantine logs on demand.

```
┌────────────────────────────────────────────────────────────────────────┐
│                          MEDVAULT ECOSYSTEM                            │
│                                                                        │
│   [Ingestion Sources]   ──>   [Lambda Pipeline]   ──>  [Secure Lake]   │
│   • Multi-Format Files        • Auto-Fix Engine        • Bronze (Raw)  │
│   • Direct Form Inputs        • SHA-256 PII Hashing    • Silver (Clean)│
│   • Scheduled FHIR API        • DynamoDB Deduplicator  • Gold (Stats)  │
│                                                                        │
│   [Infrastructure]      ──>   [Compliance/Audit]  ──>  [Analytics]     │
│   • Terraform IaC (100%)      • AWS CloudTrail         • Athena SQL    │
│   • Demo Mode ($0 Cost)       • CloudWatch Alarms      • React Charts  │
└────────────────────────────────────────────────────────────────────────┘
```

---

## What Is This Project?

MedVault is a **modern, serverless healthcare data lakehouse** that automates the transition of raw patient uploads and clinical API data into queryable, clean, and highly secure analytical databases. 

> **One sentence:** Upload file batches (CSV, JSON, Excel) or trigger live HL7 FHIR API pulls → system auto-fixes formatting errors, anonymizes PII under HIPAA compliance, runs deduplication, and exposes clean data via Athena SQL — zero servers to manage.

---

## The Two Sides of This Project

```
┌─────────────────────────────────────────────────────────────┐
│                     MEDVAULT PLATFORM                       │
│                                                             │
│   👨‍💻 DEVELOPER BUILDS IT          👤 USER OPERATES IT       │
│   ─────────────────────          ──────────────────────     │
│   Terraform Infrastructure IaC   React Dashboard            │
│   Lambda Ingestion Code          Upload / Query / Monitor   │
│   Python Validation Pipeline     Review & Re-run Auto-Fixes │
│   Serverless API Integration     Export Custom Reports      │
│   HIPAA Auditing via CloudTrail  Track Pipeline Success     │
└─────────────────────────────────────────────────────────────┘
```

---

## Part 1 — User Flow (What the End User Experiences)

MedVault supports **two user personas** with discrete role-based dashboard privileges: the **Admin** and the **Analyst**.

### 👤 User Persona: Admin (Full System Access)

The Admin is responsible for data stewardship, configuring ingestion sources, reviewing quarantined data anomalies, and monitoring clinical compliance audits.

#### Flow 1: Uploading Patient Files
```
Step 1  →  Admin opens the MedVault Dashboard
Step 2  →  Navigates to the "Upload Data" page
Step 3  →  Drags & drops a data file (supports .csv, .xlsx, .json, and .xml)
            ┌───────────────────────────────────────────────┐
            │  patient_id, name, dob, diagnosis, ssn, mrn    │
            │  P001, John Doe, 14-05-1990 , E11.9, 123-4567 │
            │  (Inconsistent date formats and whitespaces)  │
            └───────────────────────────────────────────────┘
Step 4  →  Frontend calculates the file hash, shows upload progress
Step 5  →  The file is securely transmitted directly to the Bronze S3 Bucket
Step 6  →  ✅ Frontend confirms successful S3 ingestion
Step 7  →  Behind the scenes, S3 Event Notifications wake up the Lambda Pipeline:
            ┌───────── HYBRID AUTO-FIX & VALIDATION ────────┐
            │                                               │
            │ 1. Download raw file from s3://raw/           │
            │ 2. Parse file based on extension              │
            │ 3. Run Auto-Fixer:                            │
            │    - Fix '14-05-1990' to '1990-05-14'         │
            │    - Trim trailing/leading whitespaces        │
            │    - Log changes to '_auto_fixes' metadata    │
            │ 4. Hash patient names via SHA-256 + salt      │
            │ 5. Mask SSN/MRN to last 4 digits              │
            │ 6. Write clean rows to S3 curated/            │
            │ 7. Write unfixable rows to S3 quarantine/    │
            │                                               │
            └───────────────────────────────────────────────┘
Step 8  →  Dashboard automatically updates metrics using updated Gold aggregates
Step 9  →  Admin views the processing receipt showing: ✅ Success (398 fixed, 2 quarantined)
```

#### Flow 2: Reviewing and Correcting Quarantined Rows
```
Step 1  →  Admin clicks on the "Quarantine" tab showing alert badge
Step 2  →  List shows: "patient_batch_09.csv: 2 unfixable validation failures"
Step 3  →  Admin expands the card to inspect row-level error reports:
            ┌────────────────────────────────────────────────────────────┐
            │ 📄 patient_batch_09.csv (Failed 5 mins ago)                 │
            │ ──────────────────────────────────────────                 │
            │ • Row 42: Missing critical field 'patient_id' (Unfixable)  │
            │ • Row 118: 'age' value is '215' (Out of valid bounds)      │
            └────────────────────────────────────────────────────────────┘
Step 4  →  Admin corrects the source records and triggers a diagnostic re-upload.
```

#### Flow 3: Inspecting HIPAA Compliance Audit Trails
```
Step 1  →  Admin accesses the "Audit Logs" panel
Step 2  →  Dashboard displays a dynamic ledger of actions audited via AWS CloudTrail:
            ┌─────────────────────────────────────────────────────────────┐
            │ 10:14:05 AM - admin@org.com uploaded s3://raw/batch_09.csv  │
            │ 10:14:07 AM - Lambda Ingest executed on batch_09.csv        │
            │ 10:14:08 AM - KMS Key decrypted PII Salt parameter          │
            │ 10:14:09 AM - DynamoDB Patient Cache queried for duplicate  │
            │ 10:15:30 AM - analyst@org.com executed Athena SQL Query     │
            └─────────────────────────────────────────────────────────────┘
Step 3  →  Admin can export the audit trail directly for annual HIPAA reporting.
```

---

### 👤 User Persona: Analyst (Read-Only, Query & Charts)

The Analyst cannot upload files or alter system configurations. They focus purely on analytics, trends, and clinical reporting.

#### Flow 4: Browsing Curated Clinical Data
```
Step 1  →  Analyst opens the "Data Browser" tab
Step 2  →  The view pulls directly from the Silver (Curated) table
Step 3  →  PII is fully obscured, and transformation lineage is visible:
            ┌───────────────────────────────────────────────────────────────┐
            │ ID   │ Name Hash    │ DOB        │ Diagnosis │ Lineage        │
            │──────│──────────────│────────────│───────────│────────────────│
            │ P001 │ 8a9df3...b2c │ 1990-05-14 │ E11.9     │ [Auto-Fix Date]│
            │ P002 │ 3c7a1f...9e2 │ 1985-11-22 │ I10       │ [Clean Record] │
            └───────────────────────────────────────────────────────────────┘
Step 4  →  Analyst filters rows by ICD-10 diagnosis codes or age demographics.
```

#### Flow 5: Writing Athena SQL & Viewing Dashboards
```
Step 1  →  Analyst views pre-configured visual analytics:
            - Weekly Patient Volumes (Area Chart)
            - Prevalence of Clinical Diagnoses (Bar Chart)
            - Pipeline Processing Success vs Quarantine Rates (Donut Chart)
Step 2  →  Analyst navigates to "Custom Queries" and inputs native SQL:
            ┌──────────────────────────────────────────────┐
            │  SELECT diagnosis_code,                      │
            │         COUNT(*) as total_cases,             │
            │         AVG(age) as average_age              │
            │  FROM medvault_curated.patient_records       │
            │  GROUP BY diagnosis_code                     │
            │  ORDER BY total_cases DESC;                  │
            └──────────────────────────────────────────────┘
Step 3  →  Queries run instantly in S3 using AWS Athena. Results are rendered in the dashboard.
```

---

## Part 2 — The Automated Pipeline

The pipeline runs entirely serverless, executing only when triggered by S3 uploads or EventBridge cron schedules.

```mermaid
flowchart TD
    A["📤 File Upload (CSV, XLSX, JSON)"] -->|To Raw Bucket| B["☁️ S3 raw/ prefix"]
    Z["⏰ EventBridge Cron"] -->|Every 6 Hours| Y["🏥 Pull HAPI FHIR API"]
    Y -->|Save JSON payload| B
    
    B -->|ObjectCreated Event| C{"⚡ S3 trigger"}
    C -->|Wake up| D["🔧 Lambda Engine"]
    
    D --> E["🔍 File Parser & Parser Selector"]
    E --> F["🛠️ Auto-Fixer Module (Whitespace, Dates, Casing)"]
    F --> G{"❌ Critical Validator"}
    
    G -->|"Fatal Anomalies"| H["🚫 S3 quarantine/ prefix"]
    G -->|"Valid & Auto-Fixed Rows"| I["🔒 SHA-256 PII Hashing"]
    
    I --> J["🔄 DynamoDB Deduplicator"]
    J --> K["✨ S3 curated/ prefix"]
    
    K --> L["📋 Glue Schema Registry"]
    L --> M["🔍 Athena Query Engine"]
    M --> N["📊 Frontend Charts & SQL UI"]
    
    H --> O["⚠️ Dashboard Quarantine Alert"]

    style A fill:#4fdbc8,color:#000
    style Z fill:#ffc9c9,color:#000
    style H fill:#ff8787,color:#000
    style K fill:#69db7c,color:#000
    style N fill:#74c0fc,color:#000
```

### Ingestion Methods Supported
1. **CSV Uploads**: Traditional batch data uploads mapped to standard fields.
2. **Excel Sheets (.xlsx)**: Automatically parsed on the fly by the Lambda ingestion engine.
3. **JSON Streams**: Supports directly nesting patient objects.
4. **HAPI FHIR Clinical API**: Public server scheduled pulls (`http://hapi.fhir.org/baseR4/Patient`) pulling active resources to simulate hospital integration.

### Validation & Auto-Fix Specification

MedVault handles data with a sophisticated two-tier pipeline logic:

| Field | Parse Target | Auto-Fix Rules | Validation Rule | Critical / Fatal |
|---|---|---|---|---|
| `patient_id` | Alphanumeric | None | Must be populated, length 3-64 | **Fatal** (Quarantines row) |
| `name` | Alphabetic | Trims whitespace, capitalizes | Must be populated, no symbols | **Fatal** (Quarantines row) |
| `dob` | Date | Fixes `DD-MM-YYYY`, `MM/DD/YYYY` to `YYYY-MM-DD` | Must be valid calendar date | **Fatal** (Quarantines row) |
| `diagnosis` | ICD-10 Code | Auto-capitalizes, trims dots | Must match ICD-10 format | Non-Fatal (Nulls code) |
| `visit_date` | Date | Fixes formats, default to processing date | Cannot be in future | Non-Fatal (Resets date) |
| `ssn` | Masked Pattern| Standardizes dashes | If present, must be 9 digits | Non-Fatal (Masks invalid) |
| `mrn` | Masked Pattern| Trims prefix characters | Must be alphanumeric | Non-Fatal (Masks invalid) |

---

## Part 3 — Infrastructure-as-Code (Terraform IaC)

Rather than setting up resources manually in the AWS Console, MedVault is completely defined using **Terraform**. This allows users to deploy or destroy the entire system with standard CLI commands.

### Terraform Directory Structure
All Terraform files are structured cleanly in the project directory:
```
infrastructure/terraform/
├── main.tf                 # Root config orchestrating all modules
├── variables.tf            # Parametric input definitions (regions, keys)
├── outputs.tf              # Returns created S3 URIs, Lambda ARNs, Table Names
├── terraform.tfvars        # Values for environment setups
└── modules/
    ├── s3/                 # Buckets for Raw, Curated, and Quarantine data
    ├── iam/                # Policies and execution roles for Lambda
    ├── lambda/             # Bundling, compiling, and deploying python handlers
    ├── dynamodb/           # Patient lookup table for high-speed deduplication
    ├── s3_events/          # Event bindings mapping s3://raw/ -> Lambda
    ├── glue/               # Database and Tables for Athena schemas
    ├── athena/             # Workgroup configuration for query sandboxes
    ├── eventbridge/        # CRON schedules triggering the FHIR puller
    ├── cloudwatch/         # Monitors pipeline errors and hosts dashboard
    └── cloudtrail/         # Tracks object and API actions for HIPAA compliance
```

### Useful CLI Commands
Deploy the entire cloud platform:
```bash
cd infrastructure/terraform/
terraform init
terraform plan
terraform apply --auto-approve
```
Teardown all cloud resources to ensure a **$0.00** running cost:
```bash
terraform destroy --auto-approve
```

---

## Part 4 — Offline Demo Mode vs. Live AWS Online Mode

Because keeping active cloud databases, Athena query workloads, and EventBridge schedulers running on AWS can generate costs, MedVault includes two operational toggles controlled dynamically by the presence of environment credentials:

### 1. Offline Demo Mode (For $0.00 running cost)
If `VITE_DEMO_MODE=true` is set on the React frontend or if credentials are omitted in Django settings, all charts, upload simulators, and compliance audit records are loaded directly from local JSON snapshots and synthetic pipelines. 

### 2. Live AWS Online Mode (For Real Free-Tier Ingestion)
When the system is run in Online Mode, it communicates natively with your real AWS services. To run the application in this mode, you do **not** hardcode credentials. Instead, you inject them dynamically at startup.

#### How to Inject Your AWS Credentials
The Django backend reads credentials from standard environment variables. You can inject them by running:

```bash
# Set your AWS Credentials (from AWS IAM Console / Free Tier Account)
export AWS_ACCESS_KEY_ID="AKIAIOSFODNN7EXAMPLE"
export AWS_SECRET_ACCESS_KEY="wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
export AWS_DEFAULT_REGION="us-east-1"
export AWS_STORAGE_BUCKET_NAME="medvault-data-lake-ayush"

# Disable Demo Mode on the backend
export DEMO_MODE="False"

# Run the Django REST API Backend
cd backend/
python3 manage.py runserver
```

For the React frontend, configure your environment file:
```bash
# In frontend/.env
VITE_DEMO_MODE=false
VITE_API_BASE_URL=http://127.0.0.1:8000/api
```

This dynamic approach keeps your AWS credentials 100% secure while unlocking a fully functional, live serverless ingestion data pipeline!

---

## Technical Specifications Summary

| Aspect | Implementation Details |
|---|---|
| **Programming Languages** | Python 3.12 (Django REST Backend), React 18 / Javascript (Frontend) |
| **AWS Architecture** | S3 (Bronze, Silver, Gold Layers), Athena (SQL Serverless Workgroup) |
| **Boto3 Cloud Client** | Native S3, Athena polling query executers, and list paginators |
| **Infrastructure Management**| 100% Declarative Terraform Modules |
| **Dynamic Configuration** | Environment variables input (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, DEMO_MODE) |
| **Audit Compliance** | Dynamic S3-backed compliance activity feeds |

