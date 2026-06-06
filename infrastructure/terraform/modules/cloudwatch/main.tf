# ============================================
# CloudWatch — Monitoring & Alarms
# ============================================

variable "name_prefix" { type = string }
variable "pipeline_function_name" { type = string }
variable "fhir_function_name" { type = string }

# SNS topic for alarm notifications
resource "aws_sns_topic" "alerts" {
  name = "${var.name_prefix}-pipeline-alerts"

  tags = {
    Name    = "${var.name_prefix}-pipeline-alerts"
    Purpose = "Pipeline error notifications"
  }
}

# Alarm: Pipeline Lambda errors
resource "aws_cloudwatch_metric_alarm" "pipeline_errors" {
  alarm_name          = "${var.name_prefix}-pipeline-errors"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "Errors"
  namespace           = "AWS/Lambda"
  period              = 300    # 5 minutes
  statistic           = "Sum"
  threshold           = 0
  alarm_description   = "Pipeline Lambda function errors detected"
  alarm_actions       = [aws_sns_topic.alerts.arn]

  dimensions = {
    FunctionName = var.pipeline_function_name
  }

  tags = {
    Name = "${var.name_prefix}-pipeline-error-alarm"
  }
}

# Alarm: Pipeline duration > 4 min (approaching 5 min timeout)
resource "aws_cloudwatch_metric_alarm" "pipeline_duration" {
  alarm_name          = "${var.name_prefix}-pipeline-duration"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "Duration"
  namespace           = "AWS/Lambda"
  period              = 300
  statistic           = "Maximum"
  threshold           = 240000   # 4 minutes in ms
  alarm_description   = "Pipeline approaching timeout — consider optimizing"
  alarm_actions       = [aws_sns_topic.alerts.arn]

  dimensions = {
    FunctionName = var.pipeline_function_name
  }

  tags = {
    Name = "${var.name_prefix}-pipeline-duration-alarm"
  }
}

# Alarm: FHIR ingestion errors
resource "aws_cloudwatch_metric_alarm" "fhir_errors" {
  alarm_name          = "${var.name_prefix}-fhir-errors"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "Errors"
  namespace           = "AWS/Lambda"
  period              = 300
  statistic           = "Sum"
  threshold           = 0
  alarm_description   = "FHIR ingestion Lambda errors detected"
  alarm_actions       = [aws_sns_topic.alerts.arn]

  dimensions = {
    FunctionName = var.fhir_function_name
  }

  tags = {
    Name = "${var.name_prefix}-fhir-error-alarm"
  }
}

# Dashboard
resource "aws_cloudwatch_dashboard" "main" {
  dashboard_name = "${var.name_prefix}-pipeline-health"

  dashboard_body = jsonencode({
    widgets = [
      {
        type   = "metric"
        x      = 0
        y      = 0
        width  = 12
        height = 6
        properties = {
          title   = "Pipeline Invocations & Errors"
          metrics = [
            ["AWS/Lambda", "Invocations", "FunctionName", var.pipeline_function_name, { stat = "Sum", color = "#4fdbc8" }],
            ["AWS/Lambda", "Errors", "FunctionName", var.pipeline_function_name, { stat = "Sum", color = "#ff6b6b" }]
          ]
          period = 300
          view   = "timeSeries"
          region = "ap-south-1"
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 0
        width  = 12
        height = 6
        properties = {
          title   = "Pipeline Duration (ms)"
          metrics = [
            ["AWS/Lambda", "Duration", "FunctionName", var.pipeline_function_name, { stat = "Average", color = "#748ffc" }],
            ["AWS/Lambda", "Duration", "FunctionName", var.pipeline_function_name, { stat = "Maximum", color = "#ffd43b" }]
          ]
          period = 300
          view   = "timeSeries"
          region = "ap-south-1"
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 6
        width  = 12
        height = 6
        properties = {
          title   = "FHIR Ingestion"
          metrics = [
            ["AWS/Lambda", "Invocations", "FunctionName", var.fhir_function_name, { stat = "Sum", color = "#4fdbc8" }],
            ["AWS/Lambda", "Errors", "FunctionName", var.fhir_function_name, { stat = "Sum", color = "#ff6b6b" }]
          ]
          period = 3600
          view   = "timeSeries"
          region = "ap-south-1"
        }
      }
    ]
  })
}
