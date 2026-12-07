---
title: "Cloud Cost Optimizer"
subtitle: "A serverless AWS application that reads billing data, finds idle resources, forecasts the monthly bill and emails weekly savings tips"
type: "Final Project Report"
short_title: "Cloud Cost Optimizer: Final Report"
course: "Cloud Computing (SET 472), Team Project #17"
supervisors: ["Dr. Cherry Aly"]
date: "December 2026"
version: "1.0"
members:
  - name: "Mohab Ahmed"
    id: "192200017"
    role: "Team Leader"
  - name: "Seif Waleed"
    id: "192200015"
  - name: "Faris Elsayed"
    id: "192200059"
  - name: "Shahd Gihad"
    id: "192200055"
toc: true
---

# Introduction

## Problem statement

Pay-as-you-go pricing is the main promise of cloud computing, but it also means that anything left running is billed
whether or not it is used. Common examples are a virtual machine left on after a lab, a disk that survived the deletion
of its server, and a reserved public IPv4 address: since February 2024 AWS charges USD 0.005 per hour for every public
IPv4 address, attached or not [1]. None of these show up anywhere obvious until the monthly invoice arrives, and by then
the money is spent. The AWS Well-Architected Framework names this directly: cost optimisation depends on measuring
usage, finding idle resources and removing them continuously, not once a year [2].

The problem this project solves is therefore: **an account owner has no single place that says, every day, what the
account is spending, what the month will cost, and which specific resources are wasting money.**

## Target users

The primary user is the owner of one AWS account (a student, a lab team or a small start-up) who checks the account a
few times a week. Two roles exist: **admins**, who may start a scan, and **viewers**, who can only read the dashboard.
Accounts are created by an admin only, because the dashboard shows billing data.

## Objectives

The system must (1) read billing data daily and show month-to-date, last-month and six-month spend; (2) forecast the
month's bill; (3) detect seven kinds of idle resources and estimate each one's monthly saving; (4) email weekly savings
tips and alerts; and (5) meet the seven course requirements: live URL, three or more services, security, scalability
with a load test, monitoring with a working alert, automation, and this report.

# System architecture

## Overview

Figure 1 shows the deployed system. Everything runs inside one AWS account in the eu-north-1 region. The browser talks
only to Amazon API Gateway, which serves both the dashboard and the REST API from one HTTPS address:
`https://qgq5konl4l.execute-api.eu-north-1.amazonaws.com/`.

![Architecture of the Cloud Cost Optimizer as deployed. Red-bordered boxes are the core of the system; grey boxes are AWS services the scanner reads from; GitHub Actions deploys every resource through Terraform.](figures/architecture.png){width=100%}

The system has three paths. **Read:** a `web` Lambda function serves the React build from a private S3 bucket; calls
to `/api/*` carry a Cognito token that API Gateway verifies before the `api` function reads the latest scan from
DynamoDB. **Scan:** EventBridge Scheduler starts the `scanner` daily at 08:00 Cairo time (admins can also start one, at
most every five minutes); it queries Cost Explorer, inspects resources and their CloudWatch metrics, and stores the
result. **Report:** every Sunday the `weekly` function emails the tips through Amazon SNS. Caching scans in DynamoDB is a
cost decision: each Cost Explorer request costs USD 0.01 [3], so a scan makes exactly three, however many people open
the dashboard.

## Cloud services used

Table 1 lists the services and why each was chosen. The course requires at least three; the system uses eleven, each
with a specific job.

| Service | Role in the system | Why this service |
|:--|:--|:--|
| AWS Lambda (4 functions, arm64) | scanner, api, web, weekly report | Pay per request, scales automatically, no server to patch |
| Amazon API Gateway (HTTP API) | Public HTTPS URL, JWT check, rate limiting | Managed TLS and authorisation in front of Lambda |
| Amazon S3 | Stores the dashboard build (private, encrypted) | Cheap, durable object storage |
| Amazon DynamoDB | Cached scans, scan history, scan lock | Serverless database, on-demand billing, TTL cleanup |
| Amazon Cognito | Sign-in, admin and viewer groups, optional MFA | Managed identity, free under 10,000 monthly users |
| Amazon EventBridge Scheduler | Daily scan, weekly report | Cron in the cloud with time-zone support |
| Amazon SNS | Alarm and weekly-report emails | Fan-out email without running a mail server |
| Amazon CloudWatch and AWS X-Ray | Dashboard, seven alarms, logs, traces | Native metrics for every service used |
| AWS Budgets | USD 5 monthly budget with email alerts | Catches a cost surprise even if the app fails |
| AWS Cost Explorer API | Spend, history and forecast | The authoritative source of billing data |
| EC2, ELB and RDS APIs | Inventory of resources to check | Read-only describe calls |

: AWS services used and the reason for each.

## Service and deployment models

Using the NIST definitions [4], the project combines several **service models**:

- **FaaS** for all application logic (the four Lambda functions): the workload is short and bursty, and a virtual
  machine (IaaS) would be billed 24 hours a day while idle, which is exactly the waste this project detects.
- **PaaS** for managed building blocks that AWS runs, patches and scales: API Gateway, DynamoDB, Cognito and S3.
- **SaaS** for finished services we consume: the Cost Explorer API, AWS Budgets and GitHub Actions.
- **IaaS** appears only as the *subject* of the scan (EC2, EBS, Elastic IPs), never as part of the app.

The **deployment model is a public cloud**: the data the app reads already lives in the public cloud, and a private or
hybrid cloud would add hardware and operations cost for no benefit. The region, eu-north-1, is close to Egypt and is the
only region the team's AWS organisation allows.

# Implementation

## How the scanner finds waste

The scanner is written in Python 3.12 with boto3. Table 2 lists its seven checks; each is isolated, so one failing check
is reported without stopping the others.

| Finding | Rule | Estimated saving |
|:--|:--|:--|
| Idle EC2 instance | Running, daily average CPU below 5% on every day of the last 7 days | Instance price x 730 h |
| Stopped instance | Stopped, but its EBS volumes are still billed | Size of attached volumes |
| Unattached EBS volume | Volume in state `available` | Size x price per GB-month |
| Unused Elastic IP | Address with no association | USD 0.005 x 730 h = 3.65 |
| Old snapshot | Snapshot older than 90 days | Size x 0.05 per GB-month |
| Idle load balancer | No healthy targets in any target group | About USD 16.43 |
| Idle NAT gateway / RDS | Under 1 MB sent, or zero connections, for 7 days | Hourly price x 730 h |

: The seven waste checks run on every scan.

Savings are estimates from AWS on-demand list prices kept in the code (`backend/src/pricing.py`); Cost Explorer remains
the source of truth for the real bill. Findings are ranked by saving and given a severity: high at USD 20 per month or
more, medium at USD 3 to 20, low below USD 3. The forecast uses Cost Explorer's `GetCostForecast`; if the account has too
little history, the app falls back to a straight-line projection of month-to-date spend and labels it as an estimate.

## Dashboard

The dashboard (Figure 2) is a React single-page app styled like a televised league table: the month is a match clock
with spend, forecast and last month beside it, the biggest saving leads in a red band, and the waste table ranks every
finding with its next action and a bar proportional to its dollar value. Further views show spend history and weekly
tips.

![The live dashboard on 7 December 2026 after the first scan. The top finding is the team's real lab server, idle at 0.4% CPU; findings 2 to 4 are the demonstration resources described in Section 6.](figures/dashboard-overview.png){width=100%}

## Automation: Infrastructure as Code and CI/CD

Every AWS resource, about 60 in total, is defined in Terraform (`infra/`), and nothing was created by hand in the
console except a one-time CloudFormation bootstrap stack that holds the Terraform state bucket and the deploy role. The
GitHub Actions pipeline (`.github/workflows/pipeline.yml`) runs on every push:

1. **Test and validate:** 20 Python unit tests, a production build of the dashboard, and `terraform fmt` and
   `terraform validate`.
2. **Deploy (main branch only):** sign in to AWS with OpenID Connect (OIDC), run `terraform apply`, upload the dashboard
   to S3, then smoke-test `/api/health` and the home page.

The pipeline holds no AWS keys. GitHub proves its identity with a short-lived OIDC token, and AWS accepts it only for
the `production` environment of this one repository [5]. A deployment takes about 2 minutes from push to live.

# Security design

Table 3 maps each security requirement of the brief to what was built.

| Requirement | Implementation |
|:--|:--|
| Authentication | Amazon Cognito user pool; accounts created by an admin only; passwords of at least 10 characters with mixed case and a number; optional TOTP multi-factor authentication; forgot-password flow |
| Authorisation | API Gateway rejects any `/api/*` call without a valid Cognito token (HTTP 401); only the `admins` group may start a scan (HTTP 403 otherwise) |
| Encryption in transit | HTTPS only (TLS 1.2+); HSTS, Content-Security-Policy and frame-blocking headers on every page; the S3 bucket policy denies non-TLS requests |
| Encryption at rest | DynamoDB with the AWS managed KMS key; S3 site and state buckets with SSE-S3; encrypted EBS on the demo server |
| Least privilege | One IAM role per Lambda with only the actions it uses (for example, `api` may read the table and invoke only the scanner); the deploy role may only touch resources whose names start with `costopt-` |
| No secrets in code | OIDC instead of keys; configuration in GitHub variables; `.gitignore` blocks state and key files |
| Abuse protection | API rate limit of 300 requests per second (burst 600), a five-minute scan cool-down, and an alarm on bursts of rejected requests |

: Security controls and where they are implemented.

# Scalability, load test and monitoring

## Scaling design

All compute is AWS Lambda, which starts a new copy of a function for each request that arrives while the others are
busy and scales back to zero when traffic stops. DynamoDB runs in on-demand mode, so its capacity follows traffic too.
The `api` function also keeps the latest scan in memory for 30 seconds, so most dashboard requests finish in about 3 ms.

## Load test

A Node.js script (`loadtest/load.mjs`) signed in as a read-only test user and simulated people opening the dashboard
(summary, findings and history together, then a one-second pause), ramping to 30 users, holding for two minutes and
ramping down. Table 4 gives the client-side results.

| Measure | Result |
|:--|--:|
| Requests sent in 4 minutes | 14,688 |
| Average throughput | 61.2 requests/s (peak about 81 requests/s) |
| Median (p50) / p95 / p99 response time | 91 / 116 / 191 ms |
| Successful responses (HTTP 200) | 14,206 (96.7%) |
| Failed responses (HTTP 503) | 482 (3.3%) |

: Load test results, 7 December 2026, 30 concurrent users.

Figure 3 shows the same test from CloudWatch. Lambda scaled from 3 to 10 concurrent executions as the load grew, and
the server-side median latency stayed around 13 ms. At 10 concurrent executions, however, Lambda began to throttle:
**ten is the concurrency quota AWS gives new accounts**, against 1,000 for established ones [6]. Each throttled call
reached the user as HTTP 503.

![Load test seen in CloudWatch: requests and 5xx errors per minute (left); Lambda concurrent executions against the account limit, with throttled invocations (right).](figures/loadtest-before.png){width=100%}

The test therefore found the real bottleneck, the account quota rather than the code, and the `api-5xx` and
`lambda-throttles` alarms fired as designed. We requested a quota increase to 1,000 through AWS Service Quotas, and the
dashboard now retries a throttled request once after a short random pause.

::: {.note title="Re-test after the quota increase"}
[TO CONFIRM: once AWS approves the increase, the same test is repeated and its results are added here.]
:::

## Monitoring

A CloudWatch dashboard (`costopt-dashboard`) shows, on one page: the forecast, month-to-date spend, possible savings and
number of idle resources (the four custom metrics); API requests with 4xx and 5xx errors; API latency at p50 and p95;
Lambda concurrent executions, invocations, errors and throttles; DynamoDB reads and writes; and the state of all seven
alarms. Lambda functions also send traces to AWS X-Ray, and logs are kept for 14 days.

| Alarm | Fires when |
|:--|:--|
| `scanner-errors` | The scanner fails once in 5 minutes |
| `api-errors` | The API function errors 5 times in a minute |
| `lambda-throttles` | Any API invocation is throttled |
| `api-5xx` | API Gateway returns 5 or more server errors in a minute |
| `api-unauthorized-burst` | 30 or more rejected (4xx) requests in a minute, a sign of scanning or brute force |
| `api-latency` | p95 latency stays above 2.5 s for 15 minutes |
| `forecast-over-budget` | The scanner's forecast for the month exceeds USD 5 |

: CloudWatch alarms. All of them email the team through SNS, both when they fire and when they recover.

## Working alerts

Every alarm was shown to work, as Figure 4 shows. A manual test set `scanner-errors` to ALARM and the email arrived
within a minute, followed by the OK email when it cleared. During the load test, `api-5xx` and `lambda-throttles` fired
on their own, and `forecast-over-budget` fired after the first real scan because the forecast (USD 5.78) is above USD 5.
AWS Budgets provides an independent second alert at 80% of actual spend and 100% of forecast spend.

![Alarm and recovery emails received by the team (inbox excerpt, 7 December 2026).](figures/alarm-emails.png){width=100%}

# Results

The first scan of the team's account on 7 December 2026 found four idle resources worth about USD 11.96 per month
(Table 6). One of them was a genuine find: `Student-Web-Server`, the EC2 instance from an earlier lab, still running at
an average of 0.4% CPU. The other three were created on purpose by the Terraform option `demo_waste` so the scanner has
something to find in the demo; they cost about USD 4.40 per month and are removed after grading.

| Rank | Resource | Finding | Saving (USD/month) |
|--:|:--|:--|--:|
| 1 | Student-Web-Server | Idle t3.micro, 0.4% CPU | 7.59 |
| 2 | costopt-demo-unused-ip | Unused Elastic IP | 3.65 |
| 3 | costopt-demo-forgotten-server | Stopped t3.micro, 8 GB disk billed | 0.64 |
| 4 | costopt-demo-orphan-volume | Unattached 1 GB gp3 volume | 0.08 |
| | **Total** | | **11.96** |

: Findings of the first production scan, 7 December 2026.

# Cost estimate

Table 7 estimates the monthly cost of running the application for a small team (about 5 users, 35 scans a month and
up to 50,000 API requests), using AWS list prices for eu-north-1 retrieved from the AWS Price List API on
7 December 2026. Most items fall inside the AWS Free Tier.

| Item | Usage per month | Unit price (eu-north-1) | USD/month |
|:--|:--|:--|--:|
| Cost Explorer API | 3 requests x 35 scans = 105 | 0.01 per request | 1.05 |
| API Gateway HTTP API | 50,000 requests | 1.06 per million | 0.05 |
| Lambda (arm64) | about 60,000 requests, under 2,000 GB-s | 0.20 per million; 0.0000133 per GB-s | 0.00 (free tier) |
| DynamoDB and S3 | under 1 GB, under 100,000 reads | per request / per GB | under 0.01 |
| Cognito, Scheduler, SNS, X-Ray, Budgets | small volumes | per use | 0.00 (free tier) |
| CloudWatch | 7 alarms, 1 dashboard, 4 metrics | 0.10 per alarm; 3.00 per dashboard | 0.00 (free tier) |
| **Application total** | | | **about 1.10** |
| Demo waste (only while `demo_waste = true`) | 1 Elastic IP, 9 GB gp3 | 0.005 per IP-hour; 0.0836 per GB-month | 4.40 |

: Estimated monthly cost in eu-north-1.

[TO CONFIRM: enter the same items in the AWS Pricing Calculator (calculator.aws), add the saved estimate's share link
here and attach its PDF export.]

**Keeping the cost low:** serverless compute costs nothing when idle; arm64 Lambda is about 20% cheaper; one cached scan
replaces a Cost Explorer call per page view; logs expire after 14 days and old scans after 90; and `demo_waste` is
switched off after grading.

# Challenges and lessons learned

Each challenge below happened during deployment and is now handled in the code.

- **GitHub's new OIDC subject.** AWS refused the first deployment; CloudTrail showed GitHub now sends
  `repo:owner@<id>/name@<id>:environment:production`. The trust policy now accepts both forms, for this repository only.
- **A hidden line break.** A pasted variable carried a trailing carriage return that broke `terraform init`; the
  pipeline now strips whitespace from every variable.
- **A region lock.** The account's AWS Organization denies every region except eu-north-1, so the scanner checks only it.
- **The concurrency quota.** The load test showed the new-account limit of ten, not the code, capped scaling (Section 5.2).
- **Cold-start false alarms.** One slow first request pushed p95 latency over 1 s at low traffic; the alarm now needs
  15 minutes above 2.5 s, and the API functions have 512 MB, which shortens cold starts.

The lesson: every problem was found through CloudTrail, CloudWatch or an alarm email, not by guessing.

# Team contributions

| Member | Student ID | Main contribution |
|:--|:--|:--|
| Mohab Ahmed (team leader) | 192200017 | [TO CONFIRM] |
| Seif Waleed | 192200015 | [TO CONFIRM] |
| Faris Elsayed | 192200059 | [TO CONFIRM] |
| Shahd Gihad | 192200055 | [TO CONFIRM] |

: Contribution of each team member.

# Conclusion

The Cloud Cost Optimizer meets all seven requirements of the brief: a public URL, eleven integrated AWS services,
authentication with encryption and least privilege, serverless scaling measured by a load test of almost 15,000
requests, a monitoring dashboard with seven alarms that demonstrably email the team, and fully automated deployment
through Terraform and a key-less pipeline. Its first scan found a real idle server in the team's own account. Natural
extensions are one-click clean-up actions, Savings Plan recommendations and scanning several accounts.

The source code, with a README explaining how to deploy, is at <https://github.com/Hobzzz99/Cost-optimizer>.

# References

1. AWS News Blog, "New - AWS Public IPv4 Address Charge + Public IP Insights," Amazon Web Services.
   <https://aws.amazon.com/blogs/aws/new-aws-public-ipv4-address-charge-public-ip-insights/> (accessed Dec. 7, 2026).
2. Amazon Web Services, "Cost Optimization Pillar - AWS Well-Architected Framework."
   <https://docs.aws.amazon.com/wellarchitected/latest/cost-optimization-pillar/welcome.html> (accessed Dec. 7, 2026).
3. Amazon Web Services, "AWS Cost Explorer Pricing."
   <https://aws.amazon.com/aws-cost-management/aws-cost-explorer/pricing/> (accessed Dec. 7, 2026).
4. P. Mell and T. Grance, *The NIST Definition of Cloud Computing*, NIST Special Publication 800-145, 2011.
   <https://doi.org/10.6028/NIST.SP.800-145>
5. GitHub Docs, "Configuring OpenID Connect in Amazon Web Services."
   <https://docs.github.com/en/actions/security-for-github-actions/security-hardening-your-deployments/configuring-openid-connect-in-amazon-web-services>
   (accessed Dec. 7, 2026).
6. Amazon Web Services, "Lambda quotas," AWS Lambda Developer Guide.
   <https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html> (accessed Dec. 7, 2026).
