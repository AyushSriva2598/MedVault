# ============================================
# MedVault — Root Terraform Configuration
# ============================================

terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.5"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.4"
    }
  }
}

provider "aws" {
  region = var.aws_region
  # Credentials loaded from environment variables:
  # AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY
  # (set by sourcing .env in deploy_infrastructure.sh)

  default_tags {
    tags = {
      Project     = var.project_name
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}

# Fetch current AWS account ID
data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

locals {
  account_id  = data.aws_caller_identity.current.account_id
  region      = data.aws_region.current.name
  name_prefix = "${var.project_name}-${var.environment}"
}

# ──────────────────────────────────────────────
# Module 1: CloudTrail (FIRST — logs everything)
# ──────────────────────────────────────────────
module "cloudtrail" {
  source      = "./modules/cloudtrail"
  name_prefix = local.name_prefix
  account_id  = local.account_id
  s3_bucket_arn = module.s3.bucket_arn
  s3_bucket_id  = module.s3.bucket_id
}

# ──────────────────────────────────────────────
# Module 2: IAM — Roles & Policies
# ──────────────────────────────────────────────
module "iam" {
  source      = "./modules/iam"
  name_prefix = local.name_prefix
  account_id  = local.account_id
  region      = local.region
  s3_bucket_arn     = module.s3.bucket_arn
  dynamodb_table_arn = module.dynamodb.table_arn
}

# ──────────────────────────────────────────────
# Module 3: S3 — Data Lake Bucket
# ──────────────────────────────────────────────
module "s3" {
  source      = "./modules/s3"
  name_prefix = local.name_prefix
  account_id  = local.account_id
}

# ──────────────────────────────────────────────
# Module 4: DynamoDB — Dedup Lookup Table
# ──────────────────────────────────────────────
module "dynamodb" {
  source      = "./modules/dynamodb"
  name_prefix = local.name_prefix
}

# ──────────────────────────────────────────────
# Module 5: Lambda — Validation Pipeline
# ──────────────────────────────────────────────
module "lambda" {
  source      = "./modules/lambda"
  name_prefix = local.name_prefix
  region      = local.region
  s3_bucket_id      = module.s3.bucket_id
  s3_bucket_arn     = module.s3.bucket_arn
  lambda_role_arn   = module.iam.lambda_role_arn
  dynamodb_table_name = module.dynamodb.table_name
  hash_salt         = var.hash_salt
}

# ──────────────────────────────────────────────
# Module 6: S3 Event Notification → Lambda
# ──────────────────────────────────────────────
module "s3_events" {
  source      = "./modules/s3_events"
  s3_bucket_id       = module.s3.bucket_id
  lambda_function_arn = module.lambda.pipeline_function_arn
  lambda_function_name = module.lambda.pipeline_function_name
}

# ──────────────────────────────────────────────
# Module 7: Glue — Data Catalog
# ──────────────────────────────────────────────
module "glue" {
  source      = "./modules/glue"
  name_prefix = local.name_prefix
  s3_bucket_id = module.s3.bucket_id
}

# ──────────────────────────────────────────────
# Module 8: Athena — SQL Analytics
# ──────────────────────────────────────────────
module "athena" {
  source      = "./modules/athena"
  name_prefix = local.name_prefix
  account_id  = local.account_id
}

# ──────────────────────────────────────────────
# Module 9: EventBridge — FHIR API Scheduler
# ──────────────────────────────────────────────
module "eventbridge" {
  source      = "./modules/eventbridge"
  name_prefix = local.name_prefix
  fhir_lambda_arn  = module.lambda.fhir_function_arn
  fhir_lambda_name = module.lambda.fhir_function_name
}

# ──────────────────────────────────────────────
# Module 10: CloudWatch — Monitoring & Alarms
# ──────────────────────────────────────────────
module "cloudwatch" {
  source      = "./modules/cloudwatch"
  name_prefix = local.name_prefix
  pipeline_function_name = module.lambda.pipeline_function_name
  fhir_function_name     = module.lambda.fhir_function_name
}
