variable "project" {
  description = "Prefix for every resource name. The deploy role only allows names that start with it."
  type        = string
  default     = "costopt"
}

variable "region" {
  description = "Region for the application."
  type        = string
  default     = "eu-north-1"
}

variable "alert_email" {
  description = "Receives CloudWatch alarms, budget alerts and the weekly savings report."
  type        = string
}

variable "admin_email" {
  description = "First dashboard user, placed in the admins group. Cognito emails a temporary password."
  type        = string
}

variable "scan_regions" {
  description = "Regions the scanner checks for idle resources."
  type        = list(string)
  default     = ["eu-north-1"] # the account's organization policy (SCP) denies other regions
}

variable "monthly_budget" {
  description = "AWS Budgets limit in USD. Alerts at 80% actual and 100% forecast."
  type        = number
  default     = 5
}

variable "forecast_alarm_threshold" {
  description = "CloudWatch alarm fires when the scanner's forecast for the month exceeds this (USD)."
  type        = number
  default     = 5
}

variable "demo_waste" {
  description = "Create a few cheap idle resources (stopped t3.micro, unattached 1 GB volume, unused Elastic IP) so the scanner has something to find in the demo. About $4.50 a month; turn off after grading."
  type        = bool
  default     = false
}
