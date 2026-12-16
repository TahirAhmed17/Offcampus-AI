"""Provider-agnostic chat client (OpenAI-compatible chat/completions).

Picks the provider from whichever key is set (first match wins):
  GROQ_API_KEY -> Groq free tier (openai/gpt-oss-120b)
  GEMINI_API_KEY -> Google Gemini (OpenAI-compatible endpoint, free tier)
  XAI_API_KEY  -> xAI Grok   (https://api.x.ai/v1)
  GROQ_API_KEY -> Groq free tier (https://api.groq.com/openai/v1)
  LLM_API_KEY + LLM_BASE_URL -> any OpenAI-compatible endpoint
Override the model with LLM_MODEL. With no key (or after an error) agents fall back to
deterministic generation, so the app always works."""
from __future__ import annotations
import json, os, re, time
import httpx

_down_until = 0.0


def config() -> tuple[str | None, str, str]:
    if os.getenv("LLM_API_KEY"):
        return os.getenv("LLM_API_KEY"), os.getenv("LLM_BASE_URL", "https://api.groq.com/openai/v1"), os.getenv("LLM_MODEL", "openai/gpt-oss-120b")
    if os.getenv("GROQ_API_KEY"):
        return os.getenv("GROQ_API_KEY"), "https://api.groq.com/openai/v1", os.getenv("LLM_MODEL", "openai/gpt-oss-120b")
    if os.getenv("GEMINI_API_KEY"):
        return os.getenv("GEMINI_API_KEY"), "https://generativelanguage.googleapis.com/v1beta/openai", os.getenv("LLM_MODEL", "gemini-flash-latest")
    if os.getenv("XAI_API_KEY"):
        return os.getenv("XAI_API_KEY"), "https://api.x.ai/v1", os.getenv("LLM_MODEL", "grok-3-mini")
    return None, "", ""


def __getattr__(name):
    if name == "MODEL": return config()[2]
    raise AttributeError(name)


def enabled() -> bool:
    return bool(config()[0]) and time.time() > _down_until


def chat(system: str, user: str, temperature: float = 0.4, max_tokens: int = 1400) -> str:
    global _down_until
    key, base, model = config()
    body = {"model": model, "temperature": temperature, "max_tokens": max_tokens,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
    if "groq" in base:
        body["max_tokens"] = max_tokens + 700  # room for brief reasoning, small enough for free-tier TPM
    if "generativelanguage" in base:
        body["reasoning_effort"] = os.getenv("LLM_REASONING", "low")  # keep Gemini thinking short so agents stay fast
        body["max_tokens"] = max_tokens + 1500
    models = [model]
    if "groq" in base:  # each Groq free-tier model has its own daily quota: spread load across them
        models += [m for m in ("openai/gpt-oss-20b", "qwen/qwen3.8-27b") if m != model]
    if "generativelanguage" in base:  # fall back across Gemini models when one is overloaded (503/429)
        models += [m for m in ("gemini-2.5-flash", "gemini-flash-lite-latest") if m != model]
    err = None
    for m in models:
        try:
            b = {**body, "model": m}
            if "groq" in base and "gpt-oss" in m: b["reasoning_effort"] = os.getenv("LLM_REASONING", "low")
            r = httpx.post(f"{base}/chat/completions", headers={"Authorization": f"Bearer {key}"}, timeout=45, json=b)
            r.raise_for_status()
            content = r.json()["choices"][0]["message"].get("content")
            if content: return content
        except Exception as e:
            err = e
    _down_until = time.time() + 120  # circuit breaker: use offline mode for 2 minutes
    raise err or RuntimeError("empty LLM response")


def chat_json(system: str, user: str, **kw) -> dict:
    txt = chat(system + "\nRespond with ONLY a valid JSON object, no prose, no code fences.", user, **kw)
    m = re.search(r"\{.*\}", txt, re.S)
    return json.loads(m.group(0) if m else txt)
