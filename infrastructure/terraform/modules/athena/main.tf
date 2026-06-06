# ============================================
# Athena — SQL Analytics Workgroup
# ============================================

variable "name_prefix" { type = string }
variable "account_id" { type = string }

resource "aws_athena_workgroup" "main" {
  name = "${var.name_prefix}-workgroup"

  configuration {
    enforce_workgroup_configuration = true
    result_configuration {
      output_location = "s3://${var.name_prefix}-athena-results-${var.account_id}/results/"

      encryption_configuration {
        encryption_option = "SSE_S3"
      }
    }

    # Cost control: limit query scan to 100 MB
    bytes_scanned_cutoff_per_query = 104857600
  }

  tags = {
    Name    = "${var.name_prefix}-athena-workgroup"
    Purpose = "SQL analytics on healthcare data"
  }
}

# Outputs
output "workgroup_name" {
  value = aws_athena_workgroup.main.name
}
