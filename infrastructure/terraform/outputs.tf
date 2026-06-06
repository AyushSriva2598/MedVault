# ============================================
# MedVault — Terraform Outputs
# ============================================

output "s3_bucket_name" {
  description = "Data lake S3 bucket name"
  value       = module.s3.bucket_id
}

output "lambda_pipeline_arn" {
  description = "Validation pipeline Lambda ARN"
  value       = module.lambda.pipeline_function_arn
}

output "lambda_fhir_arn" {
  description = "FHIR ingestion Lambda ARN"
  value       = module.lambda.fhir_function_arn
}

output "athena_workgroup" {
  description = "Athena workgroup name"
  value       = module.athena.workgroup_name
}

output "glue_database" {
  description = "Glue catalog database name"
  value       = module.glue.database_name
}

output "dynamodb_table" {
  description = "Dedup lookup table name"
  value       = module.dynamodb.table_name
}

output "cloudtrail_name" {
  description = "CloudTrail trail name"
  value       = module.cloudtrail.trail_name
}
