# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + Vite single-page app. Files live in a private S3 bucket and are served by a Lambda behind API Gateway, so the dashboard and `/api/*` share one URL (`https://<id>.execute-api.eu-north-1.amazonaws.com/`). Region eu-north-1. Signs in through the Cognito hosted login. Chosen by the user.

## Users

The owner of one AWS account (a student or a small team) who opens the dashboard a few times a week to check what the account is spending, avoid a surprise bill, and clean up forgotten resources. Secondary audience: the course lecturer watching a 10-minute live demo.

Two roles: **admins** (can start a scan) and **viewers** (read only).

## Product Purpose

Cloud Cost Optimizer reads the account's billing data, finds idle and wasted resources, forecasts this month's bill, and emails weekly savings tips. Success: the owner knows at a glance whether this month is on track and what to delete or change to save money.

## Positioning

It turns raw billing data into a short, ranked list of concrete actions with a dollar value each, instead of charts alone.

## Operating Context

- A daily scan (EventBridge) caches results in DynamoDB; the dashboard reads the cache, so it shows the time of the last scan.
- Admins can start a new scan on demand (5-minute cool-down; results arrive in about a minute).
- Weekly report email on Sundays via SNS; users opt in from the dashboard and must confirm the AWS email.
- Shown live in a university demo (SET 472, Egyptian Chinese University).

## Capabilities and Constraints

- Data per scan: month-to-date cost, forecast (Cost Explorer, or a linear projection on new accounts: label which), last month, 6 monthly totals, 30 daily totals, cost by service, findings, errors.
- Finding types: stopped-instance, idle-instance, unattached-volume, unused-elastic-ip, old-snapshot, idle-load-balancer, idle-nat-gateway, idle-database. Each has severity (high/medium/low), estimated monthly savings (may be null when the price is unknown), region, resource ID, detail and recommendation.
- Savings are estimates from list prices; Cost Explorer is the source of truth for spend.
- New Free plan accounts may show near-zero costs and no findings: empty states must be real and helpful, not fake data.
- Currency is USD.

## Brand Commitments

Name on screen: **Cloud Cost Optimizer**. Use the ECU red and grey (from the university logo) as the brand colours. No logo required in the app.

## Evidence on Hand

No testimonials, customers or benchmarks exist. Never invent numbers; all figures come from the API.

## Product Principles

1. Lead with the answer: is this month on track, and how much can be saved.
2. Every finding is an action with a dollar value.
3. Be honest about uncertainty: show the forecast method and when data was last scanned.
4. Fast and calm to read in a live demo.

## Accessibility & Inclusion

WCAG 2.1 AA contrast; keyboard reachable; do not rely on colour alone for severity.
