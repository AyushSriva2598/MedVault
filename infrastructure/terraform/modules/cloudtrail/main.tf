# ============================================
# CloudTrail — Audit Logging
# ============================================

variable "name_prefix" { type = string }
variable "account_id" { type = string }
variable "s3_bucket_arn" { type = string }
variable "s3_bucket_id" { type = string }

# Dedicated bucket for CloudTrail logs
resource "aws_s3_bucket" "trail_logs" {
  bucket = "${var.name_prefix}-cloudtrail-logs-${var.account_id}"

  tags = {
    Name    = "${var.name_prefix}-cloudtrail-logs"
    Purpose = "HIPAA audit trail storage"
  }
}

resource "aws_s3_bucket_public_access_block" "trail_logs" {
  bucket = aws_s3_bucket.trail_logs.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_policy" "trail_logs" {
  bucket = aws_s3_bucket.trail_logs.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "AWSCloudTrailAclCheck"
        Effect = "Allow"
        Principal = {
          Service = "cloudtrail.amazonaws.com"
        }
        Action   = "s3:GetBucketAcl"
        Resource = aws_s3_bucket.trail_logs.arn
      },
      {
        Sid    = "AWSCloudTrailWrite"
        Effect = "Allow"
        Principal = {
          Service = "cloudtrail.amazonaws.com"
        }
        Action   = "s3:PutObject"
        Resource = "${aws_s3_bucket.trail_logs.arn}/AWSLogs/${var.account_id}/*"
        Condition = {
          StringEquals = {
            "s3:x-amz-acl" = "bucket-owner-full-control"
          }
        }
      }
    ]
  })
}

# The trail itself
resource "aws_cloudtrail" "main" {
  name                          = "${var.name_prefix}-audit-trail"
  s3_bucket_name                = aws_s3_bucket.trail_logs.id
  include_global_service_events = true
  is_multi_region_trail         = false
  enable_logging                = true

  # Log S3 data events on the data lake bucket
  event_selector {
    read_write_type           = "All"
    include_management_events = true

    data_resource {
      type   = "AWS::S3::Object"
      values = ["${var.s3_bucket_arn}/"]
    }
  }

  # Log Lambda invocations
  event_selector {
    read_write_type           = "All"
    include_management_events = false

    data_resource {
      type   = "AWS::Lambda::Function"
      values = ["arn:aws:lambda"]
    }
  }

  depends_on = [aws_s3_bucket_policy.trail_logs]

  tags = {
    Name    = "${var.name_prefix}-audit-trail"
    Purpose = "HIPAA compliance audit logging"
  }
}

# Outputs
output "trail_name" {
  value = aws_cloudtrail.main.name
}

output "trail_logs_bucket" {
  value = aws_s3_bucket.trail_logs.id
}
