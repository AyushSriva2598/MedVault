# ============================================
# EventBridge — FHIR API Scheduled Pull
# ============================================

variable "name_prefix" { type = string }
variable "fhir_lambda_arn" { type = string }
variable "fhir_lambda_name" { type = string }

# Schedule: every 6 hours
resource "aws_cloudwatch_event_rule" "fhir_schedule" {
  name                = "${var.name_prefix}-fhir-schedule"
  description         = "Trigger FHIR API pull every 6 hours"
  schedule_expression = "rate(6 hours)"

  tags = {
    Name    = "${var.name_prefix}-fhir-schedule"
    Purpose = "Automated FHIR data ingestion"
  }
}

# Target: FHIR Lambda function
resource "aws_cloudwatch_event_target" "fhir_lambda" {
  rule      = aws_cloudwatch_event_rule.fhir_schedule.name
  target_id = "fhir-ingestion"
  arn       = var.fhir_lambda_arn
}

# Allow EventBridge to invoke Lambda
resource "aws_lambda_permission" "eventbridge_invoke" {
  statement_id  = "AllowEventBridgeInvoke"
  action        = "lambda:InvokeFunction"
  function_name = var.fhir_lambda_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.fhir_schedule.arn
}
