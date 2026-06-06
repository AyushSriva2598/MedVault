# 🏥 MedVault: Cloud-Native Healthcare Compliance Platform

MedVault is a serverless, end-to-end clinical data ingestion, validation, and analytics platform built to automate the processing of high-throughput clinical records while maintaining strict compliance with the **Health Insurance Portability and Accountability Act (HIPAA)** and **HL7 FHIR** data standards.

The platform provides secure, role-based access to patient health information (PHI) and aggregates system analytics through a cloud-native serverless architecture.

---

## 📐 System Architecture & Medallion Data Flow

MedVault utilizes a serverless **Medallion Architecture** to ingestion-pipeline clinical records, enforcing verification gates and encryption boundaries at each layer:

```mermaid
graph TD
    %% Roles & Ingestion
    subgraph Client [Client Interface Layer]
        Doc["🏥 Doctor Persona<br>(Full Access / Upload)"]
        Analyst["📊 Compliance Analyst<br>(Redacted PII / SQL)"]
        Admin["🔑 System Administrator<br>(IaC & Audits)"]
        UI["Vite + React UI Client<br>(JWT Authenticated)"]
    end

    subgraph API [Application Gateway]
        Django["Django REST Backend<br>(auth, analytics proxy)"]
    end

    Doc -->|Upload Files| UI
    Analyst -->|Analytics Queries| UI
    Admin -->|System Auditing| UI
    UI --> Django

    %% Ingestion Pipeline
    subgraph S3 [S3 Medallion Data Lake]
        Bronze["📁 Bronze Zone (raw/)<br>Raw patient intake drop zone"]
        Silver["📁 Silver Zone (cleaned/)<br>Normalized, PII-masked records"]
        Gold["📁 Gold Zone (gold/)<br>Aggregated compliance runs JSON"]
        Quarantine["📁 Quarantine Zone (quarantine/)<br>Malformed / Schema validation fails"]
    end

    Django -->|Direct Upload Proxy| Bronze

    subgraph Pipeline [Validation & Sanitization Engine]
        Trigger["S3 Event Trigger<br>(ObjectCreated:*)"]
        Lambda["AWS Lambda Ingestion Handler<br>(validate-pipeline)"]
        DynamoDeduplication[("Amazon DynamoDB<br>(patient-lookup deduplication cache)")]
    end

    Bronze --> Trigger
    Trigger --> Lambda
    Lambda <-->|Deduplication & Cross-Check| DynamoDeduplication

    Lambda -->|Valid & Masked Records| Silver
    Lambda -->|Failed Syntax / Bad Records| Quarantine
    Lambda -->|Telemetry Outputs| Gold

    %% Analytics & Schema Cataloging
    subgraph AnalyticsEngine [Serverless Query Engine]
        Glue["AWS Glue Catalog<br>(medvault_dev_db)"]
        Athena["Amazon Athena<br>(Ad-hoc SQL Analytics)"]
    end

    Silver --> Glue
    Gold --> Glue
    Athena -->|Execute SQL| Glue
    Django -->|Query Proxy| Athena

    %% Governance & Monitoring
    subgraph Governance [Security & Compliance]
        CloudTrail["AWS CloudTrail<br>(S3 / DynamoDB logs)"]
        CloudWatch["AWS CloudWatch<br>(Metrics & Alarms)"]
    end

    Django --> CloudTrail
    Lambda --> CloudWatch
```

### 1. Bronze Zone (Raw Intake)
* Clinical records are uploaded in multiple formats: **CSV, JSON, XML, or Excel (.xlsx)**.
* Files are written directly to the `raw/` directory of the S3 Data Lake, triggering an S3 Event Notification.

### 2. Validation & Sanitization (AWS Lambda)
* The S3 Event triggers the `medvault-dev-validate-pipeline` Lambda.
* **Auto-Fix Logic**: Validates and normalizes malformed dates (supporting 10+ calendar formats and raw YYYYMMDD digits), calculates missing ages based on DOB, and standardizes ICD-10 diagnosis codes (e.g. converting `E119` to `E11.9`).
* **PII Masking**: Patient names are cryptographically hashed using SHA-256 with a secret salt. Sensitive identifiers like SSNs and MRNs are masked, retaining only the last 4 digits.
* **Deduplication**: Dynamically queries a DynamoDB lookup cache table to verify if the patient already exists. If a record has a newer visit date, the lookup cache is updated; duplicate historical logs are detected and managed.

### 3. Silver Zone (Cleaned & Redacted)
* Successfully sanitized records are saved to the `cleaned/` directory as flat, query-ready CSV structures.

### 4. Quarantine Zone (Error Handling)
* Records failing critical schema checks (e.g., missing Name, invalid Patient ID structure, future Date of Birth) are isolated and written to the `quarantine/` folder along with a detailed error manifest report (`_error_report`).
* Complete file syntax parse failures (e.g., corrupted XML or malformed JSON) quarantine the entire file.

### 5. Gold Zone (Analytics & Run Summaries)
* Summary reports for each ingestion run containing counts of processed, quarantined, auto-fixed, and duplicate records are saved to the `gold/` zone.

---

## 🛠️ Technology Stack

| Component | Technology | Description |
|---|---|---|
| **Frontend** | React 19 (Vite), Tailwind CSS v4, Recharts | Interactive charts, responsive dashboard layout, and state management. |
| **Backend** | Django REST Framework, Python 3, Boto3 | REST endpoints, JWT authentication, and secure AWS service proxying. |
| **Infrastructure** | S3, DynamoDB, Lambda, Athena, Glue, CloudTrail | Serverless storage, lookup cache, pipeline triggers, and SQL engines. |
| **IaC** | Terraform v1.15.x | Fully-provisioned cloud infrastructure using modular state. |

---

## 📂 Project Structure

```text
healthcare-platform/
├── backend/                  # Django REST API Backend Application
│   ├── api/                  # Django views, serializers, routers, and proxy APIs
│   ├── config/               # Base settings, database configs, and WSGI/ASGI launchers
│   ├── requirements.txt      # Backend Python dependencies
│   ├── seed_db.py            # Populate Django database with default security roles
│   └── run_backend.sh        # Starts backend server (checking credentials & DEMO_MODE)
├── frontend/                 # React Frontend Application (Vite + Tailwind v4)
│   ├── src/                  # Components, pages, routing, context, and styles
│   ├── package.json          # Node scripts and dependencies
│   └── vite.config.js        # Vite build and server config
├── infrastructure/           # Infrastructure-as-Code Configuration
│   └── terraform/            # Terraform modules (s3, dynamodb, lambda, iam, athena, glue)
├── lambda/                   # Serverless Lambda Function Handlers
│   └── handlers/             # Pipeline validation scripts (validate_pipeline.py, fhir_ingestion.py)
├── docs/                     # Technical specifications, research documentation, and HTML reports
├── deploy_infrastructure.sh  # Deployment script with AWS account state management
├── reset_showcase.sh         # Resets database, wipes S3 buckets, and re-provisions DynamoDB
└── README.md                 # Full project technical documentation
```

---

## 🔑 Role-Based Access Control (RBAC) & PII Redaction

MedVault provides secure endpoints for three distinct roles:

```text
               MedVault Platform RBAC Boundaries
┌──────────────────┬──────────────────┬──────────────────┐
│  🏥 DOCTOR ROLE  │ 📊 ANALYST ROLE  │  🔑 ADMIN ROLE   │
├──────────────────┼──────────────────┼──────────────────┤
│ • Full PII Access│ • Redacted PII   │ • Full System    │
│ • Upload Raw CSV │   (SHA-256 Names)│   Administration │
│ • View Patients  │ • S3 cleaned/    │ • View AWS Logs  │
│ • S3 raw/ write  │   & analytics/   │ • Full Access to │
│ • S3 cleaned/    │   read-only      │   S3 & Databases │
│   read-only      │ • Runs Athena SQL│ • Audit Trails   │
└──────────────────┴──────────────────┴──────────────────┘
```

### Hashing and Masking Cryptography
* **Salt Hashing**:
  $$\text{Name Hash} = \text{SHA256}(\text{lowercase(Patient Name)} + \text{Salt})$$
  The `hash_salt` is loaded dynamically from Terraform values, ensuring PII names cannot be reverse-engineered by unauthorized roles.
* **SSN Masking**: Translates any raw input (e.g. `987-65-4321`) into `***-**-4321`.
* **MRN Masking**: Replaces the prefix of the Medical Record Number, leaving only the last 4 digits (e.g. `MRN-91A2` becomes `***91A2`).

---

## 🚀 Getting Started & Setup Guide

### 1. Credentials Configuration
Create a `.env` file in the root directory to manage your active AWS credentials:
```bash
export AWS_ACCESS_KEY_ID="your_aws_access_key"
export AWS_SECRET_ACCESS_KEY="your_aws_secret_key"
export AWS_DEFAULT_REGION="ap-south-1"
```

### 2. Infrastructure Deployment
MedVault uses a custom deployment script that automatically manages Terraform state backups when switching AWS accounts to prevent resource recreation conflicts:
```bash
# Sourcing variables and executing Terraform deployment
chmod +x deploy_infrastructure.sh
./deploy_infrastructure.sh
```
The script will initialize the workspace, validate configurations, deploy AWS resources, and sync local S3 bucket environment variables.

### 3. Initialize and Seed the DB
Set up the local/remote Django DB and seed initial users:
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python3 manage.py migrate
python3 seed_db.py
```

### 4. Run the Servers

* **Start Backend**:
  ```bash
  # Automatically handles local SQLite fallback if DEMO_MODE=True in settings.py
  ./run_backend.sh
  ```
  
* **Start Frontend**:
  ```bash
  cd frontend
  npm install
  npm run dev
  ```
  Open `http://localhost:5173` in your browser.

---

## 🔧 Maintenance and Showcase Reset

To reset the platform for demonstrations (wipes local SQLite databases, empties S3 medallion paths, and resets DynamoDB tables to a fresh state):
```bash
chmod +x reset_showcase.sh
./reset_showcase.sh
```

---

## 📄 License & Academic Note
This project is submitted as a **Data Engineering Project** by:
* **Ayush Srivastava** (Enrollment: `202401100600061`)
* **Avni Gupta** (Enrollment: `202401100600056`)
* **Batch**: IT A
