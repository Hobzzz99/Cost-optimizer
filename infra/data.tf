# Single DynamoDB table for scan results (see backend/src/store.py for the key design).
resource "aws_dynamodb_table" "data" {
  name         = "${local.name}-data"
  billing_mode = "PAY_PER_REQUEST" # scales automatically, no capacity to manage
  hash_key     = "pk"
  range_key    = "sk"

  attribute {
    name = "pk"
    type = "S"
  }

  attribute {
    name = "sk"
    type = "S"
  }

  ttl {
    attribute_name = "expiresAt"
    enabled        = true
  }

  # Encryption at rest with the AWS managed KMS key (aws/dynamodb)
  server_side_encryption {
    enabled = true
  }

  point_in_time_recovery {
    enabled = true
  }

  deletion_protection_enabled = false # so the project can be deleted after grading
}
