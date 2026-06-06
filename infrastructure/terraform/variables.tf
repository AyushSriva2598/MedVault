# ============================================
# MedVault — Root Variables
# ============================================
# Note: AWS credentials are loaded from environment
# variables (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)
# set by sourcing .env in deploy_infrastructure.sh
# ============================================


variable "aws_region" {
  description = "AWS region for all resources"
  type        = string
  default     = "ap-south-1"
}

variable "project_name" {
  description = "Project name prefix for all resources"
  type        = string
  default     = "medvault"
}

variable "hash_salt" {
  description = "Salt for PII hashing (SHA-256)"
  type        = string
  sensitive   = true
}

variable "environment" {
  description = "Deployment environment"
  type        = string
  default     = "dev"
}
