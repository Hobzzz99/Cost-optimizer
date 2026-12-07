"""Web Lambda: serves the React dashboard from the private S3 bucket through API Gateway.

The site and the API share one origin (the API Gateway URL), so the browser
needs no CORS. Files are cached in the warm container to keep S3 reads low.
"""
import base64
import os
import time

import boto3
from botocore.exceptions import ClientError

CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
    ".txt": "text/plain; charset=utf-8",
}
TEXT_TYPES = (".html", ".js", ".css", ".json", ".svg", ".txt")

SECURITY_HEADERS = {
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Content-Security-Policy": (
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
        "font-src 'self'; img-src 'self' data:; "
        f"connect-src 'self' https://cognito-idp.{os.environ.get('AWS_REGION', 'eu-north-1')}.amazonaws.com; "
        "frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
    ),
}

HTML_CACHE_SECONDS = 30
_cache = {}
_s3 = None


def _client():
    global _s3
    if _s3 is None:
        _s3 = boto3.client("s3")
    return _s3


def _ext(key):
    dot = key.rfind(".")
    return key[dot:].lower() if dot > key.rfind("/") else ""


def resolve_key(path: str):
    """Map a URL path to an S3 key. Returns None for paths that must not be served."""
    key = path.lstrip("/")
    if ".." in key.split("/") or key.startswith("api/") or key == "api":
        return None
    if key == "" or not _ext(key):
        return "index.html"  # single-page app: unknown routes load the app
    return key


def cache_control(key: str) -> str:
    if key.startswith("assets/") or key.startswith("fonts/"):
        return "public, max-age=31536000, immutable"  # file names carry a content hash
    return "no-cache"


def _fetch(key):
    hit = _cache.get(key)
    mutable = cache_control(key) == "no-cache"
    if hit and (not mutable or time.time() - hit[0] < HTML_CACHE_SECONDS):
        return hit[1]
    body = _client().get_object(Bucket=os.environ["SITE_BUCKET"], Key=key)["Body"].read()
    _cache[key] = (time.time(), body)
    return body


def _respond(status, body: bytes, key, extra=None):
    ext = _ext(key)
    headers = {
        "Content-Type": CONTENT_TYPES.get(ext, "application/octet-stream"),
        "Cache-Control": cache_control(key) if status == 200 else "no-store",
        **SECURITY_HEADERS,
        **(extra or {}),
    }
    if ext in TEXT_TYPES:
        return {"statusCode": status, "headers": headers, "body": body.decode("utf-8")}
    return {"statusCode": status, "headers": headers, "isBase64Encoded": True,
            "body": base64.b64encode(body).decode("ascii")}


def handler(event, context):
    key = resolve_key(event.get("rawPath", "/"))
    if key is None:
        return _respond(404, b'{"message": "Not found"}', "x.json")
    try:
        return _respond(200, _fetch(key), key)
    except ClientError as exc:
        if exc.response["Error"]["Code"] in ("NoSuchKey", "AccessDenied", "404"):
            return _respond(404, b"Not found", "x.txt")
        raise
