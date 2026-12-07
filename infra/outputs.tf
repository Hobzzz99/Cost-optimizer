output "dashboard_url" {
  description = "Public URL of the app (dashboard and API on one API Gateway URL)"
  value       = local.site_url
}

output "site_bucket" {
  value = aws_s3_bucket.site.id
}

output "api_endpoint" {
  value = aws_apigatewayv2_api.http.api_endpoint
}

output "user_pool_id" {
  value = aws_cognito_user_pool.users.id
}

output "user_pool_client_id" {
  value = aws_cognito_user_pool_client.web.id
}

output "cloudwatch_dashboard_url" {
  value = "https://${var.region}.console.aws.amazon.com/cloudwatch/home?region=${var.region}#dashboards/dashboard/${aws_cloudwatch_dashboard.main.dashboard_name}"
}

output "scanner_function" {
  value = aws_lambda_function.fn["scanner"].function_name
}
