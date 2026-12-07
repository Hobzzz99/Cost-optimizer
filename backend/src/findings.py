"""Idle and wasted resource detectors.

Each detector takes boto3 clients for one region and returns a list of
findings. A finding is a plain dict so it can be stored in DynamoDB and
returned by the API unchanged.
"""
import datetime as dt
import logging

import pricing

log = logging.getLogger(__name__)

IDLE_CPU_PERCENT = 5.0
LOOKBACK_DAYS = 7
OLD_SNAPSHOT_DAYS = 90
STOPPED_DAYS = 7


def finding(kind, region, resource_id, name, detail, savings, recommendation, severity=None):
    savings = round(savings, 2) if savings is not None else None
    if severity is None:
        severity = "high" if (savings or 0) >= 20 else "medium" if (savings or 0) >= 3 else "low"
    return {
        "id": f"{kind}:{region}:{resource_id}",
        "type": kind,
        "region": region,
        "resourceId": resource_id,
        "name": name or resource_id,
        "detail": detail,
        "monthlySavings": savings,
        "recommendation": recommendation,
        "severity": severity,
    }


def _name_tag(tags):
    for tag in tags or []:
        if tag.get("Key") == "Name":
            return tag.get("Value")
    return None


def _now():
    return dt.datetime.now(dt.timezone.utc)


def _daily_average(cloudwatch, namespace, metric, dims, stat="Average"):
    """Daily datapoints for the last LOOKBACK_DAYS, oldest first."""
    end = _now()
    resp = cloudwatch.get_metric_statistics(
        Namespace=namespace,
        MetricName=metric,
        Dimensions=dims,
        StartTime=end - dt.timedelta(days=LOOKBACK_DAYS),
        EndTime=end,
        Period=86400,
        Statistics=[stat],
    )
    points = sorted(resp.get("Datapoints", []), key=lambda p: p["Timestamp"])
    return [p[stat] for p in points]


def _volume_cost(ec2, volume_ids):
    if not volume_ids:
        return 0.0
    vols = ec2.describe_volumes(VolumeIds=volume_ids)["Volumes"]
    return sum(pricing.ebs_monthly(v["VolumeType"], v["Size"]) for v in vols)


def ec2_instances(ec2, cloudwatch, region):
    out = []
    paginator = ec2.get_paginator("describe_instances")
    for page in paginator.paginate(
        Filters=[{"Name": "instance-state-name", "Values": ["running", "stopped"]}]
    ):
        for res in page["Reservations"]:
            for inst in res["Instances"]:
                out.extend(_check_instance(ec2, cloudwatch, region, inst))
    return out


def _check_instance(ec2, cloudwatch, region, inst):
    iid, itype = inst["InstanceId"], inst["InstanceType"]
    name = _name_tag(inst.get("Tags"))
    vol_ids = [m["Ebs"]["VolumeId"] for m in inst.get("BlockDeviceMappings", []) if "Ebs" in m]

    if inst["State"]["Name"] == "stopped":
        storage = _volume_cost(ec2, vol_ids)
        return [finding(
            "stopped-instance", region, iid, name,
            f"{itype} is stopped but its {len(vol_ids)} EBS volume(s) are still billed.",
            storage,
            "If it is no longer needed, create an AMI or snapshot and terminate the instance.",
        )]

    cpu = _daily_average(cloudwatch, "AWS/EC2", "CPUUtilization",
                         [{"Name": "InstanceId", "Value": iid}])
    if len(cpu) >= 2 and max(cpu) < IDLE_CPU_PERCENT:
        cost = pricing.ec2_monthly(itype)
        return [finding(
            "idle-instance", region, iid, name,
            f"{itype} averaged {max(cpu):.1f}% CPU or less every day for {len(cpu)} days.",
            cost,
            "Stop it outside working hours, downsize it (for example to a t4g type) or terminate it.",
        )]
    return []


def unattached_volumes(ec2, region):
    out = []
    paginator = ec2.get_paginator("describe_volumes")
    for page in paginator.paginate(Filters=[{"Name": "status", "Values": ["available"]}]):
        for v in page["Volumes"]:
            out.append(finding(
                "unattached-volume", region, v["VolumeId"], _name_tag(v.get("Tags")),
                f"{v['Size']} GB {v['VolumeType']} volume is not attached to any instance.",
                pricing.ebs_monthly(v["VolumeType"], v["Size"]),
                "Snapshot it if the data matters, then delete the volume.",
            ))
    return out


def unused_elastic_ips(ec2, region):
    out = []
    for addr in ec2.describe_addresses()["Addresses"]:
        if "AssociationId" in addr:
            continue
        out.append(finding(
            "unused-elastic-ip", region, addr.get("AllocationId", addr["PublicIp"]),
            _name_tag(addr.get("Tags")) or addr["PublicIp"],
            f"Elastic IP {addr['PublicIp']} is not associated with anything.",
            pricing.PUBLIC_IPV4_MONTH,
            "Release the address if no service needs it.",
        ))
    return out


def old_snapshots(ec2, region):
    out = []
    cutoff = _now() - dt.timedelta(days=OLD_SNAPSHOT_DAYS)
    paginator = ec2.get_paginator("describe_snapshots")
    for page in paginator.paginate(OwnerIds=["self"]):
        for s in page["Snapshots"]:
            if s["StartTime"] >= cutoff:
                continue
            age = (_now() - s["StartTime"]).days
            out.append(finding(
                "old-snapshot", region, s["SnapshotId"], _name_tag(s.get("Tags")),
                f"{s['VolumeSize']} GB snapshot is {age} days old.",
                s["VolumeSize"] * pricing.SNAPSHOT_GB_MONTH,
                "Delete it, or move it to the EBS Snapshots Archive tier if it must be kept.",
                severity="low",
            ))
    return out


def idle_load_balancers(elbv2, region):
    out = []
    paginator = elbv2.get_paginator("describe_load_balancers")
    for page in paginator.paginate():
        for lb in page["LoadBalancers"]:
            arn = lb["LoadBalancerArn"]
            groups = elbv2.describe_target_groups(LoadBalancerArn=arn)["TargetGroups"]
            healthy = 0
            for tg in groups:
                health = elbv2.describe_target_health(TargetGroupArn=tg["TargetGroupArn"])
                healthy += sum(
                    1 for t in health["TargetHealthDescriptions"]
                    if t["TargetHealth"]["State"] == "healthy"
                )
            if healthy == 0:
                out.append(finding(
                    "idle-load-balancer", region, lb["LoadBalancerName"], lb["LoadBalancerName"],
                    f"{lb['Type']} load balancer has no healthy targets.",
                    pricing.LOAD_BALANCER_MONTH.get(lb["Type"], 16.43),
                    "Delete the load balancer if the application behind it is gone.",
                ))
    return out


def idle_nat_gateways(ec2, cloudwatch, region):
    out = []
    resp = ec2.describe_nat_gateways(Filters=[{"Name": "state", "Values": ["available"]}])
    for nat in resp["NatGateways"]:
        nid = nat["NatGatewayId"]
        sent = _daily_average(cloudwatch, "AWS/NATGateway", "BytesOutToDestination",
                              [{"Name": "NatGatewayId", "Value": nid}], stat="Sum")
        if sum(sent) < 1_000_000:
            out.append(finding(
                "idle-nat-gateway", region, nid, _name_tag(nat.get("Tags")),
                f"NAT gateway sent under 1 MB in the last {LOOKBACK_DAYS} days.",
                pricing.NAT_GATEWAY_MONTH,
                "Delete it, or use VPC endpoints for AWS service traffic instead.",
            ))
    return out


def idle_databases(rds, cloudwatch, region):
    out = []
    for db in rds.describe_db_instances()["DBInstances"]:
        dbid = db["DBInstanceIdentifier"]
        if db["DBInstanceStatus"] != "available":
            continue
        conns = _daily_average(cloudwatch, "AWS/RDS", "DatabaseConnections",
                               [{"Name": "DBInstanceIdentifier", "Value": dbid}], stat="Maximum")
        if len(conns) >= 2 and max(conns) == 0:
            out.append(finding(
                "idle-database", region, dbid, dbid,
                f"{db['DBInstanceClass']} had no connections in {len(conns)} days.",
                pricing.rds_monthly(db["DBInstanceClass"]),
                "Take a final snapshot and delete it, or stop it (RDS restarts it after 7 days).",
            ))
    return out


def scan_region(session, region):
    """Run every detector in one region. A failing detector is logged and skipped."""
    ec2 = session.client("ec2", region_name=region)
    cw = session.client("cloudwatch", region_name=region)
    elbv2 = session.client("elbv2", region_name=region)
    rds = session.client("rds", region_name=region)

    detectors = [
        lambda: ec2_instances(ec2, cw, region),
        lambda: unattached_volumes(ec2, region),
        lambda: unused_elastic_ips(ec2, region),
        lambda: old_snapshots(ec2, region),
        lambda: idle_load_balancers(elbv2, region),
        lambda: idle_nat_gateways(ec2, cw, region),
        lambda: idle_databases(rds, cw, region),
    ]
    results, errors = [], []
    for detect in detectors:
        try:
            results.extend(detect())
        except Exception as exc:
            log.exception("detector failed in %s", region)
            errors.append(f"{region}: {type(exc).__name__}: {exc}"[:300])
    return results, errors
