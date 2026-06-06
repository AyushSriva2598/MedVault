# ============================================
# Lambda — Validation Pipeline + FHIR Ingestion
# ============================================

variable "name_prefix" { type = string }
variable "region" { type = string }
variable "s3_bucket_id" { type = string }
variable "s3_bucket_arn" { type = string }
variable "lambda_role_arn" { type = string }
variable "dynamodb_table_name" { type = string }
variable "hash_salt" {
  type      = string
  sensitive = true
}

# ── Package Lambda code ──
data "archive_file" "pipeline_zip" {
  type        = "zip"
  source_dir  = "${path.root}/../../lambda/handlers"
  output_path = "${path.root}/builds/pipeline.zip"
}

data "archive_file" "fhir_zip" {
  type        = "zip"
  source_file = "${path.root}/../../lambda/handlers/fhir_ingestion.py"
  output_path = "${path.root}/builds/fhir.zip"
}

# ── Validation Pipeline Lambda ──
resource "aws_lambda_function" "pipeline" {
  function_name    = "${var.name_prefix}-validate-pipeline"
  role             = var.lambda_role_arn
  handler          = "validate_pipeline.handler"
  runtime          = "python3.12"
  timeout          = 300    # 5 minutes
  memory_size      = 512    # MB

  filename         = data.archive_file.pipeline_zip.output_path
  source_code_hash = data.archive_file.pipeline_zip.output_base64sha256

  environment {
    variables = {
      BUCKET_NAME     = var.s3_bucket_id
      HASH_SALT       = var.hash_salt
      DYNAMODB_TABLE  = var.dynamodb_table_name
      ENVIRONMENT     = "production"
    }
  }

  tags = {
    Name    = "${var.name_prefix}-validate-pipeline"
    Purpose = "CSV-validation-auto-fix-anonymization-dedup"
  }
}

# CloudWatch log group for pipeline
resource "aws_cloudwatch_log_group" "pipeline" {
  name              = "/aws/lambda/${aws_lambda_function.pipeline.function_name}"
  retention_in_days = 30
}

# ── FHIR API Ingestion Lambda ──
resource "aws_lambda_function" "fhir_ingestion" {
  function_name    = "${var.name_prefix}-fhir-ingestion"
  role             = var.lambda_role_arn
  handler          = "fhir_ingestion.handler"
  runtime          = "python3.12"
  timeout          = 120    # 2 minutes
  memory_size      = 256    # MB

  filename         = data.archive_file.fhir_zip.output_path
  source_code_hash = data.archive_file.fhir_zip.output_base64sha256

  environment {
    variables = {
      BUCKET_NAME   = var.s3_bucket_id
      FHIR_BASE_URL = "http://hapi.fhir.org/baseR4"
      ENVIRONMENT   = "production"
    }
  }

  tags = {
    Name    = "${var.name_prefix}-fhir-ingestion"
    Purpose = "Scheduled FHIR API data pull"
  }
}

# CloudWatch log group for FHIR
resource "aws_cloudwatch_log_group" "fhir" {
  name              = "/aws/lambda/${aws_lambda_function.fhir_ingestion.function_name}"
  retention_in_days = 30
}

# Outputs
output "pipeline_function_arn" {
  value = aws_lambda_function.pipeline.arn
}

output "pipeline_function_name" {
  value = aws_lambda_function.pipeline.function_name
}

output "fhir_function_arn" {
  value = aws_lambda_function.fhir_ingestion.arn
}

output "fhir_function_name" {
  value = aws_lambda_function.fhir_ingestion.function_name
}
