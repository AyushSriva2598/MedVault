# ============================================
# S3 — Data Lake Bucket
# ============================================

variable "name_prefix" { type = string }
variable "account_id" { type = string }

resource "aws_s3_bucket" "data_lake" {
  bucket = "${var.name_prefix}-data-lake-${var.account_id}"

  tags = {
    Name    = "${var.name_prefix}-data-lake"
    Purpose = "Healthcare data lake with Bronze/Silver/Gold layers"
  }
}

# Enable versioning for audit compliance
resource "aws_s3_bucket_versioning" "data_lake" {
  bucket = aws_s3_bucket.data_lake.id
  versioning_configuration {
    status = "Enabled"
  }
}

# Server-side encryption (AES-256)
resource "aws_s3_bucket_server_side_encryption_configuration" "data_lake" {
  bucket = aws_s3_bucket.data_lake.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
    bucket_key_enabled = true
  }
}

# Block ALL public access — HIPAA requirement
resource "aws_s3_bucket_public_access_block" "data_lake" {
  bucket = aws_s3_bucket.data_lake.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Lifecycle rules — transition old data to cheaper storage
resource "aws_s3_bucket_lifecycle_configuration" "data_lake" {
  bucket = aws_s3_bucket.data_lake.id

  # Move raw/ files to Infrequent Access after 30 days
  rule {
    id     = "raw-to-ia"
    status = "Enabled"
    filter {
      prefix = "raw/"
    }
    transition {
      days          = 30
      storage_class = "STANDARD_IA"
    }
  }

  # Move quarantine/ files to IA after 60 days
  rule {
    id     = "quarantine-to-ia"
    status = "Enabled"
    filter {
      prefix = "quarantine/"
    }
    transition {
      days          = 60
      storage_class = "STANDARD_IA"
    }
  }
}

# Athena query results bucket
resource "aws_s3_bucket" "athena_results" {
  bucket = "${var.name_prefix}-athena-results-${var.account_id}"

  tags = {
    Name    = "${var.name_prefix}-athena-results"
    Purpose = "Athena query results storage"
  }
}

resource "aws_s3_bucket_public_access_block" "athena_results" {
  bucket = aws_s3_bucket.athena_results.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_lifecycle_configuration" "athena_results" {
  bucket = aws_s3_bucket.athena_results.id

  rule {
    id     = "expire-results"
    status = "Enabled"
    filter {}
    expiration {
      days = 7
    }
  }
}

# Outputs
output "bucket_id" {
  value = aws_s3_bucket.data_lake.id
}

output "bucket_arn" {
  value = aws_s3_bucket.data_lake.arn
}

output "athena_results_bucket" {
  value = aws_s3_bucket.athena_results.id
}
