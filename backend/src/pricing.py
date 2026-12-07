"""Approximate on-demand prices (USD, us-east-1) used to estimate monthly savings.

Values come from the public AWS price pages. They are estimates for ranking
findings, not a bill: Cost Explorer stays the source of truth for real spend.
"""

HOURS_PER_MONTH = 730

# EBS storage, per GB-month
EBS_GB_MONTH = {
    "gp2": 0.10,
    "gp3": 0.08,
    "io1": 0.125,
    "io2": 0.125,
    "st1": 0.045,
    "sc1": 0.015,
    "standard": 0.05,
}
SNAPSHOT_GB_MONTH = 0.05

# A public IPv4 address costs $0.005 per hour whether or not it is attached.
PUBLIC_IPV4_MONTH = 0.005 * HOURS_PER_MONTH

LOAD_BALANCER_MONTH = {
    "application": 0.0225 * HOURS_PER_MONTH,
    "network": 0.0225 * HOURS_PER_MONTH,
    "gateway": 0.0125 * HOURS_PER_MONTH,
}

NAT_GATEWAY_MONTH = 0.045 * HOURS_PER_MONTH

# Linux on-demand, per hour
EC2_HOURLY = {
    "t2.nano": 0.0058, "t2.micro": 0.0116, "t2.small": 0.023, "t2.medium": 0.0464,
    "t2.large": 0.0928,
    "t3.nano": 0.0052, "t3.micro": 0.0104, "t3.small": 0.0208, "t3.medium": 0.0416,
    "t3.large": 0.0832, "t3.xlarge": 0.1664,
    "t3a.micro": 0.0094, "t3a.small": 0.0188, "t3a.medium": 0.0376,
    "t4g.nano": 0.0042, "t4g.micro": 0.0084, "t4g.small": 0.0168, "t4g.medium": 0.0336,
    "m5.large": 0.096, "m5.xlarge": 0.192, "m6i.large": 0.096, "m7i.large": 0.1008,
    "m6g.large": 0.077, "m7g.large": 0.0816,
    "c5.large": 0.085, "c6i.large": 0.085, "c7g.large": 0.0725,
    "r5.large": 0.126, "r6i.large": 0.126,
}

# Single-AZ, per hour
RDS_HOURLY = {
    "db.t3.micro": 0.017, "db.t3.small": 0.034, "db.t3.medium": 0.068,
    "db.t4g.micro": 0.016, "db.t4g.small": 0.032, "db.t4g.medium": 0.065,
    "db.m5.large": 0.171, "db.m6g.large": 0.152,
}


def ebs_monthly(volume_type: str, size_gb: int) -> float:
    return round(EBS_GB_MONTH.get(volume_type, 0.10) * size_gb, 2)


def ec2_monthly(instance_type: str):
    hourly = EC2_HOURLY.get(instance_type)
    return round(hourly * HOURS_PER_MONTH, 2) if hourly is not None else None


def rds_monthly(instance_class: str):
    hourly = RDS_HOURLY.get(instance_class)
    return round(hourly * HOURS_PER_MONTH, 2) if hourly is not None else None
