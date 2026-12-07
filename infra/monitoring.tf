# SNS topics, CloudWatch alarms, the CloudWatch dashboard and an AWS Budget.

resource "aws_sns_topic" "alerts" {
  name = "${local.name}-alerts"
}

resource "aws_sns_topic" "reports" {
  name = "${local.name}-weekly-reports"
}

data "aws_iam_policy_document" "alerts_topic" {
  statement {
    sid       = "AlarmsAndBudgetsMayPublish"
    actions   = ["sns:Publish"]
    resources = [aws_sns_topic.alerts.arn]
    principals {
      type        = "Service"
      identifiers = ["cloudwatch.amazonaws.com", "budgets.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [local.account_id]
    }
  }
}

resource "aws_sns_topic_policy" "alerts" {
  arn    = aws_sns_topic.alerts.arn
  policy = data.aws_iam_policy_document.alerts_topic.json
}

resource "aws_sns_topic_subscription" "alerts_email" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

resource "aws_sns_topic_subscription" "reports_email" {
  topic_arn = aws_sns_topic.reports.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

# ---------- Alarms ----------

locals {
  api_id = aws_apigatewayv2_api.http.id

  alarms = {
    scanner-errors = {
      description = "The scanner Lambda failed. Billing data may be stale."
      namespace   = "AWS/Lambda"
      metric      = "Errors"
      dimensions  = { FunctionName = aws_lambda_function.fn["scanner"].function_name }
      statistic   = "Sum"
      extended    = null
      periods     = 1
      period      = 300
      threshold   = 1
    }
    api-errors = {
      description = "The API Lambda raised errors."
      namespace   = "AWS/Lambda"
      metric      = "Errors"
      dimensions  = { FunctionName = aws_lambda_function.fn["api"].function_name }
      statistic   = "Sum"
      extended    = null
      periods     = 1
      period      = 60
      threshold   = 5
    }
    lambda-throttles = {
      description = "Lambda is throttling requests: the account concurrency limit was reached."
      namespace   = "AWS/Lambda"
      metric      = "Throttles"
      dimensions  = { FunctionName = aws_lambda_function.fn["api"].function_name }
      statistic   = "Sum"
      extended    = null
      periods     = 1
      period      = 60
      threshold   = 1
    }
    api-5xx = {
      description = "API Gateway returned server errors."
      namespace   = "AWS/ApiGateway"
      metric      = "5xx"
      dimensions  = { ApiId = local.api_id }
      statistic   = "Sum"
      extended    = null
      periods     = 1
      period      = 60
      threshold   = 5
    }
    api-unauthorized-burst = {
      description = "Many rejected (4xx) API calls in one minute: possible scanning or brute force."
      namespace   = "AWS/ApiGateway"
      metric      = "4xx"
      dimensions  = { ApiId = local.api_id }
      statistic   = "Sum"
      extended    = null
      periods     = 1
      period      = 60
      threshold   = 30
    }
    api-latency = {
      description = "API p95 latency stayed above 2.5 seconds for 15 minutes (single cold starts are ignored)."
      namespace   = "AWS/ApiGateway"
      metric      = "Latency"
      dimensions  = { ApiId = local.api_id }
      statistic   = null
      extended    = "p95"
      period      = 300
      periods     = 3
      threshold   = 2500
    }
    forecast-over-budget = {
      description = "The forecast bill for this month is above the threshold."
      namespace   = "CostOptimizer"
      metric      = "ForecastedMonthlyCost"
      dimensions  = {}
      statistic   = "Maximum"
      extended    = null
      periods     = 1
      period      = 86400
      threshold   = var.forecast_alarm_threshold
    }
  }
}

resource "aws_cloudwatch_metric_alarm" "this" {
  for_each = local.alarms

  alarm_name          = "${local.name}-${each.key}"
  alarm_description   = each.value.description
  namespace           = each.value.namespace
  metric_name         = each.value.metric
  dimensions          = each.value.dimensions
  statistic           = each.value.statistic
  extended_statistic  = each.value.extended
  period              = each.value.period
  evaluation_periods  = each.value.periods
  datapoints_to_alarm = each.value.periods
  threshold           = each.value.threshold
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alerts.arn]
  ok_actions          = [aws_sns_topic.alerts.arn]
}

# ---------- Budget ----------

resource "aws_budgets_budget" "monthly" {
  name         = "${local.name}-monthly"
  budget_type  = "COST"
  limit_amount = tostring(var.monthly_budget)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 80
    threshold_type             = "PERCENTAGE"
    notification_type          = "ACTUAL"
    subscriber_email_addresses = [var.alert_email]
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "FORECASTED"
    subscriber_email_addresses = [var.alert_email]
  }
}

# ---------- Dashboard ----------

locals {
  fn_names = { for k, f in aws_lambda_function.fn : k => f.function_name }

  dashboard_widgets = [
    {
      type = "metric", x = 0, y = 0, width = 6, height = 6
      properties = {
        title = "Forecast vs month to date (USD)", region = var.region, view = "singleValue", period = 86400, stat = "Maximum"
        metrics = [
          ["CostOptimizer", "ForecastedMonthlyCost"],
          ["CostOptimizer", "MonthToDateCost"],
          ["CostOptimizer", "PotentialMonthlySavings"],
          ["CostOptimizer", "IdleResourceCount"],
        ]
      }
    },
    {
      type = "metric", x = 6, y = 0, width = 9, height = 6
      properties = {
        title = "API requests and errors", region = var.region, view = "timeSeries", stat = "Sum", period = 60
        metrics = [
          ["AWS/ApiGateway", "Count", "ApiId", local.api_id],
          ["AWS/ApiGateway", "4xx", "ApiId", local.api_id],
          ["AWS/ApiGateway", "5xx", "ApiId", local.api_id],
        ]
      }
    },
    {
      type = "metric", x = 15, y = 0, width = 9, height = 6
      properties = {
        title = "API latency (ms)", region = var.region, view = "timeSeries", period = 60
        metrics = [
          ["AWS/ApiGateway", "Latency", "ApiId", local.api_id, { stat = "p50" }],
          ["AWS/ApiGateway", "Latency", "ApiId", local.api_id, { stat = "p95" }],
          ["AWS/ApiGateway", "IntegrationLatency", "ApiId", local.api_id, { stat = "p95" }],
        ]
      }
    },
    {
      type = "metric", x = 0, y = 6, width = 8, height = 6
      properties = {
        title   = "Lambda concurrent executions (auto-scaling)", region = var.region, view = "timeSeries", stat = "Maximum", period = 60
        metrics = [for k, n in local.fn_names : ["AWS/Lambda", "ConcurrentExecutions", "FunctionName", n]]
      }
    },
    {
      type = "metric", x = 8, y = 6, width = 8, height = 6
      properties = {
        title = "Lambda invocations, errors, throttles", region = var.region, view = "timeSeries", stat = "Sum", period = 60
        metrics = concat(
          [for k, n in local.fn_names : ["AWS/Lambda", "Invocations", "FunctionName", n]],
          [["AWS/Lambda", "Errors", "FunctionName", local.fn_names["api"]]],
          [["AWS/Lambda", "Throttles", "FunctionName", local.fn_names["api"]]],
        )
      }
    },
    {
      type = "metric", x = 16, y = 6, width = 8, height = 6
      properties = {
        title = "DynamoDB reads and writes", region = var.region, view = "timeSeries", stat = "Sum", period = 60
        metrics = [
          ["AWS/DynamoDB", "ConsumedReadCapacityUnits", "TableName", aws_dynamodb_table.data.name],
          ["AWS/DynamoDB", "ConsumedWriteCapacityUnits", "TableName", aws_dynamodb_table.data.name],
        ]
      }
    },
    {
      type = "alarm", x = 0, y = 12, width = 24, height = 4
      properties = {
        title  = "Alarms"
        alarms = [for a in aws_cloudwatch_metric_alarm.this : a.arn]
      }
    },
  ]
}

resource "aws_cloudwatch_dashboard" "main" {
  dashboard_name = "${local.name}-dashboard"
  dashboard_body = jsonencode({ widgets = local.dashboard_widgets })
}
