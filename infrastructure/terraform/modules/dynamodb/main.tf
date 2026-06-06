# ============================================
# DynamoDB — Dedup Lookup Table
# ============================================

variable "name_prefix" { type = string }

resource "aws_dynamodb_table" "patient_lookup" {
  name         = "${var.name_prefix}-patient-lookup"
  billing_mode = "PAY_PER_REQUEST"  # No provisioned capacity = $0 at rest
  hash_key     = "patient_id"

  attribute {
    name = "patient_id"
    type = "S"
  }

  point_in_time_recovery {
    enabled = true
  }

  tags = {
    Name    = "${var.name_prefix}-patient-lookup"
    Purpose = "Patient deduplication lookup table"
  }
}

resource "aws_dynamodb_table" "patient_records" {
  name         = "${var.name_prefix}-patient-records"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "patient_id"

  attribute {
    name = "patient_id"
    type = "S"
  }
  
  # For PartiQL query demonstrations
  attribute {
    name = "name"
    type = "S"
  }
  
  global_secondary_index {
    name               = "NameIndex"
    hash_key           = "name"
    projection_type    = "ALL"
  }

  tags = {
    Name    = "${var.name_prefix}-patient-records"
    Purpose = "DynamoDB replacement for patient records localdb"
  }
}

resource "aws_dynamodb_table" "telemetry" {
  name         = "${var.name_prefix}-telemetry"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }

  tags = {
    Name    = "${var.name_prefix}-telemetry"
    Purpose = "DynamoDB replacement for telemetry localdb"
  }
}

resource "aws_dynamodb_table" "audit_logs" {
  name         = "${var.name_prefix}-audit-logs"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }

  tags = {
    Name    = "${var.name_prefix}-audit-logs"
    Purpose = "DynamoDB replacement for audit_logs localdb"
  }
}

resource "aws_dynamodb_table" "quarantine" {
  name         = "${var.name_prefix}-quarantine"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }

  tags = {
    Name    = "${var.name_prefix}-quarantine"
    Purpose = "DynamoDB replacement for quarantine localdb"
  }
}

# Outputs
output "table_name" {
  value = aws_dynamodb_table.patient_lookup.name
}

output "table_arn" {
  value = aws_dynamodb_table.patient_lookup.arn
}
