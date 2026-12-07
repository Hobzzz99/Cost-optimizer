"""DynamoDB access. One table, single-table design.

  pk="SCAN"     sk="LATEST" | <ISO time>   full scan result (JSON in `data`)
  pk="SUMMARY"  sk=<ISO time>              small summary row for the history chart
  pk="LOCK"     sk="scan"                  cool-down so scans cannot be spammed

Scan rows carry `expiresAt`, so DynamoDB TTL deletes them after 90 days.
"""
import json
import os
import time

from boto3.dynamodb.conditions import Key

RETENTION_SECONDS = 90 * 24 * 3600


def table(resource=None):
    import boto3
    return (resource or boto3.resource("dynamodb")).Table(os.environ["TABLE_NAME"])


def save_scan(tbl, scan: dict) -> None:
    expires = int(time.time()) + RETENTION_SECONDS
    body = json.dumps(scan, default=str)
    tbl.put_item(Item={"pk": "SCAN", "sk": scan["scannedAt"], "data": body, "expiresAt": expires})
    tbl.put_item(Item={"pk": "SCAN", "sk": "LATEST", "data": body})
    costs, summary = scan["costs"], scan["summary"]
    tbl.put_item(Item={
        "pk": "SUMMARY",
        "sk": scan["scannedAt"],
        "data": json.dumps({
            "scannedAt": scan["scannedAt"],
            "monthToDate": costs.get("monthToDate"),
            "forecast": costs.get("forecast"),
            "findingCount": summary["findingCount"],
            "potentialSavings": summary["potentialSavings"],
        }),
        "expiresAt": expires,
    })


def latest_scan(tbl):
    item = tbl.get_item(Key={"pk": "SCAN", "sk": "LATEST"}).get("Item")
    return json.loads(item["data"]) if item else None


def history(tbl, limit: int = 30) -> list:
    resp = tbl.query(
        KeyConditionExpression=Key("pk").eq("SUMMARY"),
        ScanIndexForward=False,
        Limit=limit,
    )
    return [json.loads(i["data"]) for i in reversed(resp.get("Items", []))]


def acquire_scan_lock(tbl, cooldown_seconds: int) -> bool:
    """Return True if a new scan may start; False while the cool-down is active."""
    from botocore.exceptions import ClientError

    now = int(time.time())
    try:
        tbl.put_item(
            Item={"pk": "LOCK", "sk": "scan", "until": now + cooldown_seconds,
                  "expiresAt": now + cooldown_seconds + 60},
            ConditionExpression="attribute_not_exists(pk) OR #u < :now",
            ExpressionAttributeNames={"#u": "until"},
            ExpressionAttributeValues={":now": now},
        )
        return True
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return False
        raise
