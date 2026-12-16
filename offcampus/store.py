"""Tiny JSON-file store (swap for Supabase/Postgres in production)."""
from __future__ import annotations
import json, os, time, uuid
from pathlib import Path

ROOT = Path(os.getenv("STORE_DIR", Path(__file__).parent / "data" / "store"))
PLANS = {"free": {"cases_per_month": 3}, "pro": {"cases_per_month": 10_000}, "sprint": {"cases_per_month": 10_000}}


def _p(kind: str, id_: str) -> Path:
    d = ROOT / kind
    d.mkdir(parents=True, exist_ok=True)
    return d / f"{id_}.json"


def get(kind: str, id_: str) -> dict | None:
    f = _p(kind, "".join(c for c in id_ if c.isalnum() or c in "-_"))
    return json.loads(f.read_text()) if f.exists() else None


def put(kind: str, id_: str, obj: dict) -> dict:
    _p(kind, id_).write_text(json.dumps(obj))
    return obj


def new_id() -> str:
    return uuid.uuid4().hex[:12]


def usage_ok(profile: dict) -> tuple[bool, int, int]:
    month = time.strftime("%Y-%m")
    used = sum(1 for c in profile.get("cases", []) if c.get("month") == month)
    limit = PLANS.get(profile.get("plan", "free"), PLANS["free"])["cases_per_month"]
    return used < limit, used, limit
