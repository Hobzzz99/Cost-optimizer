# Three Lambda functions share one code package. Each has its own IAM role
# with only the permissions that function needs (least privilege).

data "archive_file" "backend" {
  type        = "zip"
  source_dir  = "${path.module}/../backend/src"
  output_path = "${path.module}/.build/backend.zip"
  excludes    = ["__pycache__"]
}

locals {
  functions = {
    scanner = {
      handler = "scanner.handler"
      timeout = 300
      memory  = 256
      env = {
        SCAN_REGIONS = join(",", var.scan_regions)
      }
    }
    api = {
      handler = "api.handler"
      timeout = 10
      memory  = 512 # more memory = more CPU = faster cold starts
      env = {
        SCANNER_FUNCTION      = "${local.name}-scanner"
        REPORT_TOPIC_ARN      = aws_sns_topic.reports.arn
        SCAN_COOLDOWN_SECONDS = "300"
      }
    }
    weekly = {
      handler = "weekly_report.handler"
      timeout = 30
      memory  = 128
      env = {
        REPORT_TOPIC_ARN = aws_sns_topic.reports.arn
        DASHBOARD_URL    = local.site_url
      }
    }
    web = {
      handler = "web.handler"
      timeout = 10
      memory  = 512
      env = {
        SITE_BUCKET = aws_s3_bucket.site.id
      }
    }
  }
}

data "aws_iam_policy_document" "lambda_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "fn" {
  for_each           = local.functions
  name               = "${local.name}-${each.key}-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json
}

# Every function may write its own logs and X-Ray traces, nothing more.
data "aws_iam_policy_document" "base" {
  for_each = local.functions

  statement {
    sid       = "OwnLogs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.fn[each.key].arn}:*"]
  }

  statement {
    sid       = "Tracing"
    actions   = ["xray:PutTraceSegments", "xray:PutTelemetryRecords"]
    resources = ["*"]
  }
}

data "aws_iam_policy_document" "scanner" {
  source_policy_documents = [data.aws_iam_policy_document.base["scanner"].json]

  statement {
    sid       = "ReadBilling"
    actions   = ["ce:GetCostAndUsage", "ce:GetCostForecast"]
    resources = ["*"]
  }

  statement {
    sid = "ReadResourceInventory"
    actions = [
      "ec2:DescribeInstances",
      "ec2:DescribeVolumes",
      "ec2:DescribeAddresses",
      "ec2:DescribeSnapshots",
      "ec2:DescribeNatGateways",
      "elasticloadbalancing:DescribeLoadBalancers",
      "elasticloadbalancing:DescribeTargetGroups",
      "elasticloadbalancing:DescribeTargetHealth",
      "rds:DescribeDBInstances",
      "cloudwatch:GetMetricStatistics",
    ]
    resources = ["*"] # these Describe/Get APIs do not support resource-level permissions
  }

  statement {
    sid       = "PublishOwnMetrics"
    actions   = ["cloudwatch:PutMetricData"]
    resources = ["*"]
    condition {
      test     = "StringEquals"
      variable = "cloudwatch:namespace"
      values   = ["CostOptimizer"]
    }
  }

  statement {
    sid       = "WriteScans"
    actions   = ["dynamodb:PutItem"]
    resources = [aws_dynamodb_table.data.arn]
  }
}

data "aws_iam_policy_document" "api" {
  source_policy_documents = [data.aws_iam_policy_document.base["api"].json]

  statement {
    sid       = "ReadScansAndLock"
    actions   = ["dynamodb:GetItem", "dynamodb:Query", "dynamodb:PutItem"]
    resources = [aws_dynamodb_table.data.arn]
  }

  statement {
    sid     = "StartScan"
    actions = ["lambda:InvokeFunction"]
    # Built from the name to avoid a dependency cycle with the functions
    resources = ["arn:aws:lambda:${var.region}:${local.account_id}:function:${local.name}-scanner"]
  }

  statement {
    sid       = "WeeklyEmailSignUp"
    actions   = ["sns:Subscribe", "sns:ListSubscriptionsByTopic"]
    resources = [aws_sns_topic.reports.arn]
  }
}

data "aws_iam_policy_document" "weekly" {
  source_policy_documents = [data.aws_iam_policy_document.base["weekly"].json]

  statement {
    sid       = "ReadLatestScan"
    actions   = ["dynamodb:GetItem"]
    resources = [aws_dynamodb_table.data.arn]
  }

  statement {
    sid       = "SendReport"
    actions   = ["sns:Publish"]
    resources = [aws_sns_topic.reports.arn]
  }
}

data "aws_iam_policy_document" "web" {
  source_policy_documents = [data.aws_iam_policy_document.base["web"].json]

  statement {
    sid       = "ReadSiteFiles"
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.site.arn}/*"]
  }
}

locals {
  fn_policies = {
    scanner = data.aws_iam_policy_document.scanner.json
    api     = data.aws_iam_policy_document.api.json
    weekly  = data.aws_iam_policy_document.weekly.json
    web     = data.aws_iam_policy_document.web.json
  }
}

resource "aws_iam_role_policy" "fn" {
  for_each = local.functions
  name     = "${local.name}-${each.key}-least-privilege"
  role     = aws_iam_role.fn[each.key].id
  policy   = local.fn_policies[each.key]
}

resource "aws_cloudwatch_log_group" "fn" {
  for_each          = local.functions
  name              = "/aws/lambda/${local.name}-${each.key}"
  retention_in_days = 14
}

resource "aws_lambda_function" "fn" {
  for_each = local.functions

  function_name    = "${local.name}-${each.key}"
  role             = aws_iam_role.fn[each.key].arn
  handler          = each.value.handler
  runtime          = "python3.12"
  architectures    = ["arm64"] # Graviton: about 20% cheaper per GB-second
  filename         = data.archive_file.backend.output_path
  source_code_hash = data.archive_file.backend.output_base64sha256
  timeout          = each.value.timeout
  memory_size      = each.value.memory

  environment {
    variables = merge({ TABLE_NAME = aws_dynamodb_table.data.name }, each.value.env)
  }

  tracing_config {
    mode = "Active"
  }

  logging_config {
    log_format = "Text"
    log_group  = aws_cloudwatch_log_group.fn[each.key].name
  }

  depends_on = [aws_iam_role_policy.fn]
}
