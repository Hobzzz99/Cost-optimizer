"""API Lambda behind API Gateway (HTTP API, payload v2, Cognito JWT authorizer).

Routes
  GET  /api/health      public, used by uptime checks
  GET  /api/summary     costs, forecast and savings from the latest scan
  GET  /api/findings    idle resources from the latest scan
  GET  /api/history     summaries of past scans
  GET  /api/tips        savings tips built from the latest scan
  GET  /api/me          who is signed in and whether they get the weekly email
  POST /api/scan        admins only: start a new scan (5-minute cool-down)
  POST /api/subscribe   email the signed-in user the weekly report
"""
import json
import logging
import os
import time

import boto3

import store
import tips

log = logging.getLogger()
log.setLevel(logging.INFO)

ADMIN_GROUP = "admins"
CACHE_SECONDS = 30
SCAN_COOLDOWN_SECONDS = int(os.environ.get("SCAN_COOLDOWN_SECONDS", "300"))

_cache = {"at": 0.0, "scan": None}
_clients = {}


def _client(name):
    if name not in _clients:
        _clients[name] = boto3.client(name)
    return _clients[name]


def _table():
    if "table" not in _clients:
        _clients["table"] = store.table()
    return _clients["table"]


def response(status, body):
    return {
        "statusCode": status,
        "headers": {"Content-Type": "application/json", "Cache-Control": "no-store"},
        "body": json.dumps(body, default=str),
    }


def claims(event) -> dict:
    return (event.get("requestContext", {}).get("authorizer", {})
            .get("jwt", {}).get("claims", {})) or {}


def groups(event) -> list:
    raw = claims(event).get("cognito:groups", [])
    if isinstance(raw, list):
        return raw
    # HTTP API flattens array claims to a string such as "[admins viewers]"
    return [g for g in raw.strip("[]").replace(",", " ").split() if g]


def latest_scan():
    """Latest scan, cached in the warm Lambda container for CACHE_SECONDS."""
    if _cache["scan"] is None or time.time() - _cache["at"] > CACHE_SECONDS:
        _cache["scan"] = store.latest_scan(_table())
        _cache["at"] = time.time()
    return _cache["scan"]


def _no_scan():
    return response(404, {"message": "No scan yet. An admin can start one with POST /api/scan."})


def get_health(event):
    return response(200, {"status": "ok", "time": int(time.time())})


def get_summary(event):
    scan = latest_scan()
    if not scan:
        return _no_scan()
    return response(200, {
        "scannedAt": scan["scannedAt"],
        "regions": scan["regions"],
        "costs": scan["costs"],
        "summary": scan["summary"],
        "errors": scan.get("errors", []),
    })


def get_findings(event):
    scan = latest_scan()
    if not scan:
        return _no_scan()
    return response(200, {"scannedAt": scan["scannedAt"], "findings": scan["findings"]})


def get_history(event):
    return response(200, {"history": store.history(_table())})


def get_tips(event):
    scan = latest_scan()
    if not scan:
        return _no_scan()
    return response(200, {"tips": tips.build_structured(scan)})


def _subscription(email):
    topic = os.environ["REPORT_TOPIC_ARN"]
    paginator = _client("sns").get_paginator("list_subscriptions_by_topic")
    for page in paginator.paginate(TopicArn=topic):
        for sub in page["Subscriptions"]:
            if sub["Protocol"] == "email" and sub["Endpoint"].lower() == email.lower():
                return "pending" if sub["SubscriptionArn"] == "PendingConfirmation" else "subscribed"
    return "none"


def get_me(event):
    c = claims(event)
    email = c.get("email", "")
    return response(200, {
        "email": email,
        "groups": groups(event),
        "isAdmin": ADMIN_GROUP in groups(event),
        "weeklyEmail": _subscription(email) if email else "none",
    })


def post_scan(event):
    if ADMIN_GROUP not in groups(event):
        return response(403, {"message": "Only members of the admins group can start a scan."})
    if not store.acquire_scan_lock(_table(), SCAN_COOLDOWN_SECONDS):
        return response(429, {"message": "A scan ran recently. Try again in a few minutes."})
    _client("lambda").invoke(
        FunctionName=os.environ["SCANNER_FUNCTION"],
        InvocationType="Event",
        Payload=json.dumps({"source": "api", "by": claims(event).get("email", "")}).encode(),
    )
    _cache["scan"] = None
    return response(202, {"message": "Scan started. Results appear in about a minute."})


def post_subscribe(event):
    email = claims(event).get("email")
    if not email:
        return response(400, {"message": "Your token has no email address."})
    status = _subscription(email)
    if status == "none":
        _client("sns").subscribe(
            TopicArn=os.environ["REPORT_TOPIC_ARN"], Protocol="email", Endpoint=email
        )
        status = "pending"
    return response(200, {"weeklyEmail": status,
                          "message": "Check your inbox and confirm the AWS email."
                          if status == "pending" else "You already get the weekly email."})


ROUTES = {
    "GET /api/health": get_health,
    "GET /api/summary": get_summary,
    "GET /api/findings": get_findings,
    "GET /api/history": get_history,
    "GET /api/tips": get_tips,
    "GET /api/me": get_me,
    "POST /api/scan": post_scan,
    "POST /api/subscribe": post_subscribe,
}


def handler(event, context):
    route = event.get("routeKey", "")
    fn = ROUTES.get(route)
    if fn is None:
        return response(404, {"message": f"Unknown route {route}"})
    try:
        return fn(event)
    except Exception:
        log.exception("route %s failed", route)
        return response(500, {"message": "Internal error"})
