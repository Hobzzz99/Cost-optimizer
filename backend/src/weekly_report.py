"""Weekly report Lambda: emails savings tips to SNS subscribers every Sunday."""
import json
import logging
import os

import boto3

import store
import tips

log = logging.getLogger()
log.setLevel(logging.INFO)


def handler(event, context):
    scan = store.latest_scan(store.table())
    if scan is None:
        log.warning("no scan stored yet, skipping weekly report")
        return {"sent": False}

    body = tips.email_body(scan, os.environ.get("DASHBOARD_URL", ""))
    savings = scan["summary"]["potentialSavings"]
    boto3.client("sns").publish(
        TopicArn=os.environ["REPORT_TOPIC_ARN"],
        Subject=f"Weekly AWS savings report: ${savings:,.2f}/month possible",
        Message=body,
    )
    log.info("weekly report sent: %s", json.dumps(scan["summary"]))
    return {"sent": True}
