"""Billing data from AWS Cost Explorer: month-to-date spend, history and forecast.

Every Cost Explorer API call costs $0.01, so the scanner calls it a fixed
number of times per scan (3) and the dashboard reads the cached result.
"""
import calendar
import datetime as dt
import logging

log = logging.getLogger(__name__)

METRIC = "UnblendedCost"


def _amount(block) -> float:
    return round(float(block[METRIC]["Amount"]), 4)


def month_bounds(today: dt.date):
    first = today.replace(day=1)
    days_in_month = calendar.monthrange(today.year, today.month)[1]
    next_first = first + dt.timedelta(days=days_in_month)
    return first, next_first


def linear_forecast(mtd: float, today: dt.date) -> float:
    """Fallback forecast: spread month-to-date spend over the whole month."""
    days_in_month = calendar.monthrange(today.year, today.month)[1]
    days_elapsed = max(today.day - 1, 1)  # Cost Explorer data ends yesterday
    return round(mtd / days_elapsed * days_in_month, 2)


def collect(ce, today: dt.date) -> dict:
    first, next_first = month_bounds(today)
    six_months_ago = (first - dt.timedelta(days=150)).replace(day=1)
    end = today if today > first else today + dt.timedelta(days=1)

    monthly = ce.get_cost_and_usage(
        TimePeriod={"Start": six_months_ago.isoformat(), "End": end.isoformat()},
        Granularity="MONTHLY",
        Metrics=[METRIC],
        GroupBy=[{"Type": "DIMENSION", "Key": "SERVICE"}],
    )["ResultsByTime"]

    months, by_service = [], {}
    for period in monthly:
        total = sum(_amount(g["Metrics"]) for g in period.get("Groups", []))
        months.append({"month": period["TimePeriod"]["Start"][:7], "amount": round(total, 2)})
    if monthly:
        for g in monthly[-1].get("Groups", []):
            amount = _amount(g["Metrics"])
            if amount > 0:
                by_service[g["Keys"][0]] = round(amount, 4)

    daily_start = today - dt.timedelta(days=30)
    daily = ce.get_cost_and_usage(
        TimePeriod={"Start": daily_start.isoformat(), "End": end.isoformat()},
        Granularity="DAILY",
        Metrics=[METRIC],
    )["ResultsByTime"]
    days = [{"date": d["TimePeriod"]["Start"], "amount": round(_amount(d["Total"]), 4)} for d in daily]

    mtd = round(sum(by_service.values()), 2)
    forecast, method = _forecast(ce, today, next_first, mtd)

    top = sorted(by_service.items(), key=lambda kv: kv[1], reverse=True)
    return {
        "currency": "USD",
        "monthToDate": mtd,
        "forecast": forecast,
        "forecastMethod": method,
        "lastMonth": months[-2]["amount"] if len(months) >= 2 else 0.0,
        "months": months,
        "daily": days,
        "byService": [{"service": s, "amount": a} for s, a in top],
    }


def _forecast(ce, today, next_first, mtd):
    tomorrow = today + dt.timedelta(days=1)
    if tomorrow >= next_first:
        return mtd, "actual"
    try:
        resp = ce.get_cost_forecast(
            TimePeriod={"Start": tomorrow.isoformat(), "End": next_first.isoformat()},
            Metric="UNBLENDED_COST",
            Granularity="MONTHLY",
        )
        remaining = float(resp["Total"]["Amount"])
        return round(mtd + remaining, 2), "cost-explorer"
    except Exception as exc:  # new accounts lack enough history to forecast
        log.warning("Cost Explorer forecast unavailable, using linear projection: %s", exc)
        return linear_forecast(mtd, today), "linear"
