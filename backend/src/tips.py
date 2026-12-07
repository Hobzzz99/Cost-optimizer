"""Turns a scan result into plain-language savings tips."""

SERVICE_TIPS = {
    "Amazon Elastic Compute Cloud - Compute":
        "EC2 is your biggest cost: a 1-year Compute Savings Plan cuts steady usage by up to 66%, "
        "and Graviton (t4g, m7g) instances cost about 20% less than x86.",
    "EC2 - Other":
        "'EC2 - Other' is usually EBS volumes, snapshots, NAT gateways and public IPs: "
        "switch gp2 volumes to gp3 (20% cheaper) and delete what is unattached.",
    "Amazon Simple Storage Service":
        "S3 is a top cost: add lifecycle rules or S3 Intelligent-Tiering so cold data "
        "moves to cheaper storage classes automatically.",
    "Amazon Relational Database Service":
        "RDS is a top cost: stop development databases at night and right-size instances "
        "using their CPU and connection metrics.",
    "Amazon Virtual Private Cloud":
        "VPC charges are often public IPv4 addresses and NAT gateways: release unused IPs "
        "and use gateway endpoints for S3 and DynamoDB traffic.",
    "AWS Lambda":
        "Lambda is a top cost: lower the memory of over-provisioned functions and move "
        "them to arm64, which is about 20% cheaper per GB-second.",
    "Amazon CloudWatch":
        "CloudWatch is a top cost: set log retention (for example 14 days) instead of "
        "keeping logs forever, and remove unused custom metrics.",
    "Amazon DynamoDB":
        "DynamoDB is a top cost: use on-demand capacity for spiky tables and add TTL "
        "so old items are deleted for free.",
}

GENERAL_TIPS = [
    "Tag every resource with an owner and project so costs can be traced in Cost Explorer.",
    "Keep an AWS Budget with an email alert so surprises are caught within a day.",
    "Delete lab and test resources as soon as they are graded or no longer needed.",
]


def build(scan: dict, limit: int = 6) -> list:
    return [t["text"] for t in build_structured(scan, limit)]


def build_structured(scan: dict, limit: int = 6) -> list:
    """Tips as {text, monthlySavings}; savings is None for advice without a dollar value."""
    tips = []
    findings = sorted(
        scan.get("findings", []), key=lambda f: f.get("monthlySavings") or 0, reverse=True
    )
    for f in findings[:3]:
        saving = f.get("monthlySavings")
        amount = f" to save about ${saving:,.2f}/month" if saving else ""
        tips.append({"text": f"{f['recommendation'].rstrip('.')}{amount} ({f['name']}, {f['region']}).",
                     "monthlySavings": saving})

    for svc in scan.get("costs", {}).get("byService", [])[:3]:
        tip = SERVICE_TIPS.get(svc["service"])
        if tip and all(t["text"] != tip for t in tips):
            tips.append({"text": tip, "monthlySavings": None})

    costs = scan.get("costs", {})
    last, forecast = costs.get("lastMonth") or 0, costs.get("forecast") or 0
    if last > 0 and forecast > last * 1.2:
        tips.insert(0, {"text": f"Your forecast (${forecast:,.2f}) is {forecast / last - 1:.0%} above last "
                                f"month (${last:,.2f}): check the daily chart for the day the spend jumped.",
                        "monthlySavings": None})

    for tip in GENERAL_TIPS:
        if len(tips) >= limit:
            break
        tips.append({"text": tip, "monthlySavings": None})
    return tips[:limit]


def email_body(scan: dict, dashboard_url: str) -> str:
    costs = scan.get("costs", {})
    summary = scan.get("summary", {})
    lines = [
        "Cloud Cost Optimizer - weekly savings report",
        "=" * 44,
        "",
        f"Month to date:      ${costs.get('monthToDate', 0):,.2f}",
        f"Forecast for month: ${costs.get('forecast', 0):,.2f}",
        f"Last month:         ${costs.get('lastMonth', 0):,.2f}",
        f"Idle resources:     {summary.get('findingCount', 0)}",
        f"Possible savings:   ${summary.get('potentialSavings', 0):,.2f}/month",
        "",
        "This week's tips:",
    ]
    lines += [f"  {i}. {tip}" for i, tip in enumerate(build(scan), 1)]
    lines += ["", f"Open the dashboard: {dashboard_url}", ""]
    return "\n".join(lines)
