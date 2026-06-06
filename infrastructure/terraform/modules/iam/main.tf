# ============================================
# IAM — Roles & Policies
# ============================================

variable "name_prefix" { type = string }
variable "account_id" { type = string }
variable "region" { type = string }
variable "s3_bucket_arn" { type = string }
variable "dynamodb_table_arn" { type = string }

# Lambda execution role
resource "aws_iam_role" "lambda_execution" {
  name = "${var.name_prefix}-lambda-execution-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = {
        Service = "lambda.amazonaws.com"
      }
    }]
  })
}

# Policy: S3 access (read raw, write silver/gold/quarantine)
resource "aws_iam_role_policy" "lambda_s3" {
  name = "${var.name_prefix}-lambda-s3-policy"
  role = aws_iam_role.lambda_execution.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "s3:GetObject",
          "s3:PutObject",
          "s3:ListBucket",
          "s3:DeleteObject"
        ]
        Resource = [
          var.s3_bucket_arn,
          "${var.s3_bucket_arn}/*"
        ]
      }
    ]
  })
}

# Policy: CloudWatch Logs
resource "aws_iam_role_policy" "lambda_cloudwatch" {
  name = "${var.name_prefix}-lambda-cloudwatch-policy"
  role = aws_iam_role.lambda_execution.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents"
        ]
        Resource = "arn:aws:logs:${var.region}:${var.account_id}:*"
      }
    ]
  })
}

# Policy: DynamoDB access (dedup lookup)
resource "aws_iam_role_policy" "lambda_dynamodb" {
  name = "${var.name_prefix}-lambda-dynamodb-policy"
  role = aws_iam_role.lambda_execution.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "dynamodb:GetItem",
          "dynamodb:PutItem",
          "dynamodb:UpdateItem",
          "dynamodb:Query",
          "dynamodb:BatchGetItem",
          "dynamodb:BatchWriteItem",
          "dynamodb:Scan"
        ]
        Resource = "arn:aws:dynamodb:*:*:table/${var.name_prefix}-*"
      }
    ]
  })
}

# ──────────────────────────────────────────────
# Human User Roles: Doctor, Analyst, Admin
# ──────────────────────────────────────────────

# 1. Admin Role
resource "aws_iam_role" "admin_role" {
  name = "${var.name_prefix}-admin-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = {
        AWS = "arn:aws:iam::${var.account_id}:root"
      }
    }]
  })
}

resource "aws_iam_role_policy" "admin_s3_policy" {
  name = "${var.name_prefix}-admin-s3-policy"
  role = aws_iam_role.admin_role.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = ["s3:*"]
      Resource = [
        var.s3_bucket_arn,
        "${var.s3_bucket_arn}/*"
      ]
    }]
  })
}

# 2. Analyst Role
resource "aws_iam_role" "analyst_role" {
  name = "${var.name_prefix}-analyst-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = {
        AWS = "arn:aws:iam::${var.account_id}:root"
      }
    }]
  })
}

resource "aws_iam_role_policy" "analyst_s3_policy" {
  name = "${var.name_prefix}-analyst-s3-policy"
  role = aws_iam_role.analyst_role.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = [
        "s3:GetObject",
        "s3:ListBucket"
      ]
      Resource = [
        var.s3_bucket_arn,
        "${var.s3_bucket_arn}/cleaned/*",
        "${var.s3_bucket_arn}/analytics/*"
      ]
    }]
  })
}

# 3. Doctor Role
resource "aws_iam_role" "doctor_role" {
  name = "${var.name_prefix}-doctor-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = {
        AWS = "arn:aws:iam::${var.account_id}:root"
      }
    }]
  })
}

resource "aws_iam_role_policy" "doctor_s3_policy" {
  name = "${var.name_prefix}-doctor-s3-policy"
  role = aws_iam_role.doctor_role.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "s3:PutObject"
        ]
        Resource = [
          "${var.s3_bucket_arn}/raw/*"
        ]
      },
      {
        Effect = "Allow"
        Action = [
          "s3:GetObject",
          "s3:ListBucket"
        ]
        Resource = [
          var.s3_bucket_arn,
          "${var.s3_bucket_arn}/cleaned/*"
        ]
      }
    ]
  })
}

# Outputs
output "lambda_role_arn" {
  value = aws_iam_role.lambda_execution.arn
}

output "lambda_role_name" {
  value = aws_iam_role.lambda_execution.name
}
