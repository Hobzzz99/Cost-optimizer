import datetime as dt
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

import api  # noqa: E402
import costs  # noqa: E402
import findings  # noqa: E402
import pricing  # noqa: E402
import tips  # noqa: E402


# ---------- pricing ----------

def test_ebs_price_uses_volume_type():
    assert pricing.ebs_monthly("gp3", 100) == 8.0
    assert pricing.ebs_monthly("gp2", 100) == 10.0


def test_unknown_instance_type_has_no_price():
    assert pricing.ec2_monthly("x9.mega") is None
    assert pricing.ec2_monthly("t3.micro") == round(0.0104 * 730, 2)


# ---------- Cost Explorer ----------

class FakeCE:
    def __init__(self, forecast_fails=False):
        self.forecast_fails = forecast_fails

    def get_cost_and_usage(self, Granularity, **kw):
        if Granularity == "MONTHLY":
            return {"ResultsByTime": [
                {"TimePeriod": {"Start": "2026-11-01"}, "Groups": [
                    {"Keys": ["AWS Lambda"], "Metrics": {"UnblendedCost": {"Amount": "4.0"}}}]},
                {"TimePeriod": {"Start": "2026-12-01"}, "Groups": [
                    {"Keys": ["Amazon Simple Storage Service"], "Metrics": {"UnblendedCost": {"Amount": "1.5"}}},
                    {"Keys": ["AWS Lambda"], "Metrics": {"UnblendedCost": {"Amount": "0.5"}}},
                    {"Keys": ["Tax"], "Metrics": {"UnblendedCost": {"Amount": "0"}}}]},
            ]}
        return {"ResultsByTime": [
            {"TimePeriod": {"Start": "2026-12-05"}, "Total": {"UnblendedCost": {"Amount": "1.0"}}}]}

    def get_cost_forecast(self, **kw):
        if self.forecast_fails:
            raise RuntimeError("DataUnavailableException")
        return {"Total": {"Amount": "6.0"}}


def test_collect_costs_with_forecast():
    data = costs.collect(FakeCE(), dt.date(2026, 12, 7))
    assert data["monthToDate"] == 2.0
    assert data["lastMonth"] == 4.0
    assert data["forecast"] == 8.0
    assert data["forecastMethod"] == "cost-explorer"
    assert data["byService"][0]["service"] == "Amazon Simple Storage Service"
    assert all(s["amount"] > 0 for s in data["byService"])


def test_forecast_falls_back_to_linear_projection():
    data = costs.collect(FakeCE(forecast_fails=True), dt.date(2026, 12, 7))
    assert data["forecastMethod"] == "linear"
    assert data["forecast"] == round(2.0 / 6 * 31, 2)


def test_last_day_of_month_forecast_is_actual():
    data = costs.collect(FakeCE(), dt.date(2026, 12, 31))
    assert data["forecastMethod"] == "actual"


# ---------- idle resource detectors ----------

class FakeEC2:
    def describe_addresses(self):
        return {"Addresses": [
            {"PublicIp": "1.2.3.4", "AllocationId": "eipalloc-1"},
            {"PublicIp": "5.6.7.8", "AllocationId": "eipalloc-2", "AssociationId": "eipassoc-1"},
        ]}


def test_only_unassociated_elastic_ips_are_reported():
    out = findings.unused_elastic_ips(FakeEC2(), "us-east-1")
    assert [f["resourceId"] for f in out] == ["eipalloc-1"]
    assert out[0]["monthlySavings"] == 3.65


def test_severity_follows_savings():
    assert findings.finding("t", "r", "id", None, "", 25, "x")["severity"] == "high"
    assert findings.finding("t", "r", "id", None, "", 5, "x")["severity"] == "medium"
    assert findings.finding("t", "r", "id", None, "", 1, "x")["severity"] == "low"


class FakeCloudWatch:
    def __init__(self, values):
        self.values = values

    def get_metric_statistics(self, **kw):
        now = dt.datetime.now(dt.timezone.utc)
        return {"Datapoints": [
            {"Timestamp": now - dt.timedelta(days=i), "Average": v} for i, v in enumerate(self.values)]}


def _running(itype="t3.micro"):
    return {"InstanceId": "i-1", "InstanceType": itype, "State": {"Name": "running"},
            "BlockDeviceMappings": [], "Tags": [{"Key": "Name", "Value": "web"}]}


def test_low_cpu_instance_is_idle():
    out = findings._check_instance(None, FakeCloudWatch([1.0, 2.0, 0.5]), "us-east-1", _running())
    assert out[0]["type"] == "idle-instance"
    assert out[0]["name"] == "web"


def test_busy_instance_is_not_reported():
    out = findings._check_instance(None, FakeCloudWatch([1.0, 40.0, 0.5]), "us-east-1", _running())
    assert out == []


# ---------- tips ----------

SCAN = {
    "costs": {"monthToDate": 10, "forecast": 30, "lastMonth": 20,
              "byService": [{"service": "Amazon Simple Storage Service", "amount": 5}]},
    "summary": {"findingCount": 1, "potentialSavings": 3.65},
    "findings": [findings.finding("unused-elastic-ip", "us-east-1", "eipalloc-1", "1.2.3.4",
                                  "", 3.65, "Release the address if no service needs it.")],
}


def test_tips_warn_about_forecast_jump_first():
    out = tips.build(SCAN)
    assert out[0].startswith("Your forecast ($30.00) is 50% above last month")
    assert any("Release the address" in t for t in out)
    assert any("S3" in t for t in out)
    assert len(out) <= 6


def test_email_body_contains_totals_and_link():
    body = tips.email_body(SCAN, "https://example.cloudfront.net")
    assert "$30.00" in body and "https://example.cloudfront.net" in body


# ---------- API ----------

def _event(route, groups="[admins]"):
    return {"routeKey": route, "requestContext": {"authorizer": {"jwt": {"claims": {
        "email": "a@b.c", "cognito:groups": groups}}}}}


def test_groups_claim_string_is_parsed():
    assert api.groups(_event("GET /api/me", "[admins viewers]")) == ["admins", "viewers"]


def test_non_admin_cannot_scan():
    resp = api.handler(_event("POST /api/scan", "[viewers]"), None)
    assert resp["statusCode"] == 403


def test_unknown_route_is_404():
    assert api.handler({"routeKey": "GET /nope"}, None)["statusCode"] == 404


def test_health_is_ok():
    resp = api.handler({"routeKey": "GET /api/health"}, None)
    assert resp["statusCode"] == 200
    assert json.loads(resp["body"])["status"] == "ok"


def test_structured_tips_carry_savings():
    out = tips.build_structured(SCAN)
    saving = [t for t in out if t["monthlySavings"]]
    assert saving and saving[0]["monthlySavings"] == 3.65


# ---------- web Lambda ----------

import web  # noqa: E402


def test_web_routes_spa_paths_to_index():
    assert web.resolve_key("/") == "index.html"
    assert web.resolve_key("/waste") == "index.html"
    assert web.resolve_key("/assets/index-abc.js") == "assets/index-abc.js"


def test_web_refuses_traversal_and_api_paths():
    assert web.resolve_key("/../secret.txt") is None
    assert web.resolve_key("/api/unknown") is None


def test_web_cache_headers():
    assert "immutable" in web.cache_control("assets/x.js")
    assert web.cache_control("index.html") == "no-cache"


def test_web_serves_binary_base64():
    resp = web._respond(200, b"\x00\x01", "fonts/a.woff2")
    assert resp["isBase64Encoded"] is True
    assert resp["headers"]["Content-Type"] == "font/woff2"
    assert "Content-Security-Policy" in resp["headers"]
