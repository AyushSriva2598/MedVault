# ============================================
# Glue — Data Catalog (Schema Registry)
# ============================================

variable "name_prefix" { type = string }
variable "s3_bucket_id" { type = string }

# Glue database
resource "aws_glue_catalog_database" "medvault" {
  name = "${replace(var.name_prefix, "-", "_")}_db"

  description = "MedVault healthcare data catalog — Silver and Gold layers"
}

# Silver table — cleaned patient records
resource "aws_glue_catalog_table" "silver_patients" {
  name          = "patient_records"
  database_name = aws_glue_catalog_database.medvault.name

  table_type = "EXTERNAL_TABLE"

  parameters = {
    "classification"  = "csv"
    "skip.header.line.count" = "1"
  }

  storage_descriptor {
    location      = "s3://${var.s3_bucket_id}/cleaned/"
    input_format  = "org.apache.hadoop.mapred.TextInputFormat"
    output_format = "org.apache.hadoop.hive.ql.io.HiveIgnoreKeyTextOutputFormat"

    ser_de_info {
      serialization_library = "org.apache.hadoop.hive.serde2.OpenCSVSerde"
      parameters = {
        "separatorChar" = ","
        "quoteChar"     = "\""
      }
    }

    columns {
      name = "patient_id"
      type = "string"
    }
    columns {
      name = "patient_name"
      type = "string"
    }
    columns {
      name = "name_hash"
      type = "string"
    }
    columns {
      name = "dob"
      type = "string"
    }
    columns {
      name = "diagnosis"
      type = "string"
    }
    columns {
      name = "visit_date"
      type = "string"
    }
    columns {
      name = "ssn_masked"
      type = "string"
    }
    columns {
      name = "mrn_masked"
      type = "string"
    }
    columns {
      name = "ssn"
      type = "string"
    }
    columns {
      name = "mrn"
      type = "string"
    }
    columns {
      name = "age"
      type = "int"
    }
    columns {
      name = "_source_file"
      type = "string"
    }
    columns {
      name = "_processed_at"
      type = "string"
    }
    columns {
      name = "_pipeline_run_id"
      type = "string"
    }
    columns {
      name = "_transforms_applied"
      type = "string"
    }
    columns {
      name = "_auto_fixes"
      type = "string"
    }
    columns {
      name = "_version"
      type = "int"
    }
    columns {
      name = "_source"
      type = "string"
    }
  }
}

# Gold table — monthly diagnosis summary
resource "aws_glue_catalog_table" "gold_diagnosis" {
  name          = "monthly_diagnosis_summary"
  database_name = aws_glue_catalog_database.medvault.name

  table_type = "EXTERNAL_TABLE"

  parameters = {
    "classification"  = "csv"
    "skip.header.line.count" = "1"
  }

  storage_descriptor {
    location      = "s3://${var.s3_bucket_id}/analytics/monthly_diagnosis_summary/"
    input_format  = "org.apache.hadoop.mapred.TextInputFormat"
    output_format = "org.apache.hadoop.hive.ql.io.HiveIgnoreKeyTextOutputFormat"

    ser_de_info {
      serialization_library = "org.apache.hadoop.hive.serde2.OpenCSVSerde"
      parameters = {
        "separatorChar" = ","
        "quoteChar"     = "\""
      }
    }

    columns {
      name = "diagnosis_code"
      type = "string"
    }
    columns {
      name = "total_cases"
      type = "int"
    }
    columns {
      name = "avg_age"
      type = "double"
    }
    columns {
      name = "month"
      type = "string"
    }
  }
}

# Gold table — data quality scores
resource "aws_glue_catalog_table" "gold_quality" {
  name          = "data_quality_scores"
  database_name = aws_glue_catalog_database.medvault.name

  table_type = "EXTERNAL_TABLE"

  parameters = {
    "classification"  = "csv"
    "skip.header.line.count" = "1"
  }

  storage_descriptor {
    location      = "s3://${var.s3_bucket_id}/analytics/data_quality_scores/"
    input_format  = "org.apache.hadoop.mapred.TextInputFormat"
    output_format = "org.apache.hadoop.hive.ql.io.HiveIgnoreKeyTextOutputFormat"

    ser_de_info {
      serialization_library = "org.apache.hadoop.hive.serde2.OpenCSVSerde"
      parameters = {
        "separatorChar" = ","
        "quoteChar"     = "\""
      }
    }

    columns {
      name = "date"
      type = "string"
    }
    columns {
      name = "files_processed"
      type = "int"
    }
    columns {
      name = "total_records"
      type = "int"
    }
    columns {
      name = "valid_records"
      type = "int"
    }
    columns {
      name = "auto_fixed"
      type = "int"
    }
    columns {
      name = "quarantined"
      type = "int"
    }
    columns {
      name = "duplicates_found"
      type = "int"
    }
    columns {
      name = "completeness_pct"
      type = "double"
    }
    columns {
      name = "validity_pct"
      type = "double"
    }
  }
}

# Outputs
output "database_name" {
  value = aws_glue_catalog_database.medvault.name
}
