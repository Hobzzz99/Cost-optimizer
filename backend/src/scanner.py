"""Scanner Lambda: collects billing data and idle resources, then caches the result.

Triggered daily by EventBridge Scheduler and on demand by the API (POST /api/scan).
"""
import datetime as dt
import logging
import os
import time

import boto3

import costs
import findings
import store

log = logging.getLogger()
log.setLevel(logging.INFO)

METRIC_NAMESPACE = "CostOptimizer"


def _regions():
    return [r.strip() for r in os.environ.get("SCAN_REGIONS", "us-east-1").split(",") if r.strip()]


def run_scan(session=None, today=None) -> dict:
    session = session or boto3.session.Session()
    today = today or dt.date.today()
    started = time.time()
    errors = []

    try:
        cost_data = costs.collect(session.client("ce", region_name="us-east-1"), today)
    except Exception as exc:
        log.exception("Cost Explorer failed")
        errors.append(f"cost-explorer: {type(exc).__name__}: {exc}"[:300])
        cost_data = {"currency": "USD", "monthToDate": 0.0, "forecast": 0.0,
                     "forecastMethod": "unavailable", "lastMonth": 0.0,
                     "months": [], "daily": [], "byService": []}

    all_findings = []
    for region in _regions():
        found, errs = findings.scan_region(session, region)
        all_findings.extend(found)
        errors.extend(errs)

    all_findings.sort(key=lambda f: f.get("monthlySavings") or 0, reverse=True)
    savings = round(sum(f.get("monthlySavings") or 0 for f in all_findings), 2)
    by_type = {}
    for f in all_findings:
        by_type[f["type"]] = by_type.get(f["type"], 0) + 1

    return {
        "scannedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "regions": _regions(),
        "costs": cost_data,
        "findings": all_findings,
        "summary": {
            "findingCount": len(all_findings),
            "potentialSavings": savings,
            "byType": by_type,
        },
        "errors": errors,
        "durationSeconds": round(time.time() - started, 2),
    }


def publish_metrics(cloudwatch, scan: dict) -> None:
    c, s = scan["costs"], scan["summary"]
    cloudwatch.put_metric_data(
        Namespace=METRIC_NAMESPACE,
        MetricData=[
            {"MetricName": "MonthToDateCost", "Value": c["monthToDate"], "Unit": "None"},
            {"MetricName": "ForecastedMonthlyCost", "Value": c["forecast"], "Unit": "None"},
            {"MetricName": "PotentialMonthlySavings", "Value": s["potentialSavings"], "Unit": "None"},
            {"MetricName": "IdleResourceCount", "Value": s["findingCount"], "Unit": "Count"},
        ],
    )


def handler(event, context):
    scan = run_scan()
    store.save_scan(store.table(), scan)
    publish_metrics(boto3.client("cloudwatch"), scan)
    log.info("scan done: %s findings, $%s possible savings, %s errors",
             scan["summary"]["findingCount"], scan["summary"]["potentialSavings"], len(scan["errors"]))
    return {"scannedAt": scan["scannedAt"], "summary": scan["summary"], "errors": scan["errors"]}
