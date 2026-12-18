from decimal import Decimal
import re


def clean_for_dynamo(obj):
    """Strip None / empty GSI traps cleanly and convert numbers for Boto3."""
    if isinstance(obj, dict):
        out = {}
        for k, v in obj.items():
            if v is None:
                continue
            cleaned = clean_for_dynamo(v)
            if cleaned is None:
                continue
            out[k] = cleaned
        return out
    if isinstance(obj, list):
        return [clean_for_dynamo(x) for x in obj]
    if isinstance(obj, float):
        return Decimal(str(obj))
    return obj


def from_dynamo(obj):
    """Convert DynamoDB Decimal objects back into standard JSON-friendly ints/floats."""
    if isinstance(obj, list):
        return [from_dynamo(x) for x in obj]
    if isinstance(obj, dict):
        return {k: from_dynamo(v) for k, v in obj.items()}
    if isinstance(obj, Decimal):
        return int(obj) if obj % 1 == 0 else float(obj)
    return obj


def sanitize_filename(name: str) -> str:
    base = re.sub(r"[^A-Za-z0-9._-]", "-", (name or "upload.png").strip())
    return base.lstrip(".") or "upload.png"
