# ============================================
# S3 Event Notifications → Lambda Trigger
# ============================================

variable "s3_bucket_id" { type = string }
variable "lambda_function_arn" { type = string }
variable "lambda_function_name" { type = string }

# Allow S3 to invoke Lambda
resource "aws_lambda_permission" "s3_invoke" {
  statement_id  = "AllowS3Invoke"
  action        = "lambda:InvokeFunction"
  function_name = var.lambda_function_name
  principal     = "s3.amazonaws.com"
  source_arn    = "arn:aws:s3:::${var.s3_bucket_id}"
}

# S3 event: trigger Lambda on any file upload to raw/
resource "aws_s3_bucket_notification" "upload_trigger" {
  bucket = var.s3_bucket_id

  lambda_function {
    lambda_function_arn = var.lambda_function_arn
    events              = ["s3:ObjectCreated:*"]
    filter_prefix       = "raw/"
  }

  depends_on = [aws_lambda_permission.s3_invoke]
}
