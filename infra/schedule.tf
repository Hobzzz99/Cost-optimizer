# EventBridge Scheduler: daily scan and weekly email (Cairo time).
data "aws_iam_policy_document" "scheduler_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["scheduler.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [local.account_id]
    }
  }
}

resource "aws_iam_role" "scheduler" {
  name               = "${local.name}-scheduler-role"
  assume_role_policy = data.aws_iam_policy_document.scheduler_assume.json
}

resource "aws_iam_role_policy" "scheduler" {
  name = "${local.name}-invoke-two-functions"
  role = aws_iam_role.scheduler.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "lambda:InvokeFunction"
      Resource = [aws_lambda_function.fn["scanner"].arn, aws_lambda_function.fn["weekly"].arn]
    }]
  })
}

resource "aws_scheduler_schedule" "daily_scan" {
  name                         = "${local.name}-daily-scan"
  schedule_expression          = "cron(0 8 * * ? *)"
  schedule_expression_timezone = "Africa/Cairo"

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = aws_lambda_function.fn["scanner"].arn
    role_arn = aws_iam_role.scheduler.arn
    input    = jsonencode({ source = "schedule" })
  }
}

resource "aws_scheduler_schedule" "weekly_report" {
  name                         = "${local.name}-weekly-report"
  schedule_expression          = "cron(0 9 ? * SUN *)"
  schedule_expression_timezone = "Africa/Cairo"

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = aws_lambda_function.fn["weekly"].arn
    role_arn = aws_iam_role.scheduler.arn
    input    = jsonencode({ source = "schedule" })
  }
}
