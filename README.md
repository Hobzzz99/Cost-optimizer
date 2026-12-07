# Cloud Cost Optimizer

**SET 472 Cloud Computing, Egyptian Chinese University, team project #17**

A serverless AWS application that reads the account's billing data, finds idle and wasted
resources, forecasts the monthly bill, and emails weekly savings tips.

| Feature | How |
|---|---|
| Read billing data | Cost Explorer `GetCostAndUsage`: month to date by service, 6 months, 30 days |
| Find idle resources | Stopped and low-CPU EC2, unattached EBS volumes, unused Elastic IPs, snapshots over 90 days old, load balancers with no healthy targets, idle NAT gateways, RDS with no connections |
| Forecast the bill | Cost Explorer `GetCostForecast` (linear projection on new accounts without enough history) |
| Weekly savings tips | EventBridge Scheduler → Lambda → SNS email every Sunday 09:00 Cairo time |

## Architecture

```
 Browser ──HTTPS──► API Gateway (HTTP API, https://<id>.execute-api.eu-north-1.amazonaws.com)
    │                 ├── GET /, /assets/* ─► Lambda "web" ──► S3 (React build, private)
    │                 └── /api/* (JWT authorizer, throttling)
    │                         └─► Lambda "api" ──► DynamoDB (cached scans)
    └──► Cognito hosted login (PKCE)        └─► Lambda "scanner" (async)
 EventBridge Scheduler ─ daily ─► Lambda "scanner" ─► Cost Explorer, EC2, ELB, RDS, CloudWatch
                       ─ weekly ► Lambda "weekly"  ─► SNS ─► email
 CloudWatch: dashboard, 7 alarms ─► SNS alerts ─► email      AWS Budgets ─► email
 GitHub Actions (OIDC, no keys) ─► Terraform ─► everything above
```

| Service | Role | Model |
|---|---|---|
| AWS Lambda (Python 3.12, arm64) | scanner, API, web, weekly report | FaaS |
| Amazon API Gateway (HTTP API) | public URL for the dashboard and REST API, JWT auth, rate limiting | PaaS |
| Amazon DynamoDB (on-demand) | scan results, history, scan lock | PaaS (managed DB) |
| Amazon S3 | stores the dashboard build (private, encrypted) | storage (PaaS) |
| Amazon Cognito | sign-in, admins and viewers groups | PaaS (identity) |
| EventBridge Scheduler | daily scan, weekly email | serverless |
| Amazon SNS | alarm and weekly-report email | serverless messaging |
| CloudWatch, X-Ray, AWS Budgets | dashboard, alarms, tracing, budget alert | monitoring |
| Cost Explorer API | billing data and forecast | SaaS API |

Deployment model: **public cloud**, region `eu-north-1` (Stockholm). The scanner checks `eu-north-1` (the account's organization policy denies other regions; add more in `scan_regions` if your account allows them). Cost Explorer and Budgets are global.

## Repository layout

```
backend/     Python Lambda code and unit tests
infra/       Terraform for the whole application
bootstrap/   one-time CloudFormation: Terraform state bucket + GitHub OIDC deploy role
frontend/    React + Vite dashboard
loadtest/    k6 load test
.github/     CI/CD pipeline
```

## How to deploy

You need an AWS account (Free plan is enough) and this repository on GitHub.

### 1. One-time bootstrap (about 3 minutes)

1. In the AWS console, switch to **eu-north-1 (Stockholm)**, open **CloudFormation → Create stack → Upload a template file**,
   choose `bootstrap/bootstrap.yaml`.
2. Stack name `costopt-bootstrap`. Parameters `GitHubOwner` (e.g. `Hobzzz99`) and `GitHubRepoName` (e.g. `Cost-optimizer`).
   Leave `CreateOidcProvider = true` unless the account already has a GitHub OIDC provider.
3. Tick "I acknowledge that AWS CloudFormation might create IAM resources" and create.
4. From the stack's **Outputs** copy `StateBucketName` and `DeployRoleArn`.
5. **Billing → Cost Explorer**: open it once so it is enabled (data appears within 24 hours).

### 2. GitHub settings

Repository → Settings → Secrets and variables → Actions → **Variables**:

| Variable | Value |
|---|---|
| `AWS_DEPLOY_ROLE_ARN` | `DeployRoleArn` from step 1 |
| `TF_STATE_BUCKET` | `StateBucketName` from step 1 |
| `ALERT_EMAIL` | email that receives alarms, budget alerts and weekly reports |
| `ADMIN_EMAIL` | first dashboard user (gets a temporary password by email) |
| `DEMO_WASTE` | `true` to create three cheap idle resources for the demo (about $4.50/month), else `false` |

Also create an environment named `production` (Settings → Environments). No secrets are needed: GitHub
signs in to AWS with OIDC.

### 3. Deploy

Push to `main`. The pipeline runs the tests, `terraform apply`, builds the dashboard, uploads it to S3,
and smoke-tests `/api/health`. The URL is printed in the run summary.

Afterwards:
- confirm the two "AWS Notification - Subscription Confirmation" emails;
- sign in with `ADMIN_EMAIL` and the temporary password, choose a new password;
- press **Run scan** (or wait for the daily scan at 08:00 Cairo time).

### Run locally

```bash
cd backend && pip install -r requirements-dev.txt && pytest -q
cd frontend && npm ci && DEV_SITE=https://<id>.execute-api.eu-north-1.amazonaws.com npm run dev
```

## Load test

```bash
docker run --rm -i -v "$PWD/loadtest:/scripts" \
  -e SITE_URL=https://<id>.execute-api.eu-north-1.amazonaws.com -e CLIENT_ID=<user_pool_client_id> \
  -e USERNAME=<email> -e PASSWORD=<password> \
  grafana/k6 run --summary-export=/scripts/results/summary.json /scripts/results-day.js
```

Ramps to 30 virtual users (about 90 requests/second; this account allows 10 concurrent Lambda executions) for 4 minutes. Watch the
**costopt-dashboard** CloudWatch dashboard: Lambda concurrent executions rise with the load
and fall back to zero afterwards, which is the auto-scaling evidence for the report.

## Security

- Sign-in with Cognito (hosted login, PKCE, optional TOTP MFA, admin-created accounts only).
- Role-based access: only the `admins` group can start a scan; `viewers` read only.
- In transit: HTTPS only (API Gateway serves HTTPS only, TLS 1.2+, HSTS and a strict Content-Security-Policy from the web Lambda); S3 bucket policy denies non-TLS.
- At rest: DynamoDB encrypted with KMS (AWS managed key), S3 with SSE-S3, Terraform state encrypted.
- Least privilege: each Lambda has its own role with only the actions it uses, scoped to its table,
  topic or function. The deploy role can only touch resources whose names start with `costopt-`.
- No keys or passwords in Git: GitHub uses OIDC; configuration lives in GitHub variables.
- API rate limiting (300 req/s, burst 600) and a 5-minute cool-down on scans.

## Cost

Within the Free plan almost everything is free. The main paid items are Cost Explorer API calls
($0.01 each, about 3 per scan ≈ $1/month) and, only with `DEMO_WASTE=true`, about $4.50/month.

## Clean up after grading

Set `DEMO_WASTE=false`, then in `infra/` run `terraform destroy`
(or delete the resources from the console), then delete the `costopt-bootstrap` stack and empty and
delete the state bucket.
