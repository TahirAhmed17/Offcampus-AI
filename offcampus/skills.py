"""Deterministic skill extraction and fit scoring (explainable, no LLM guessing)."""
from __future__ import annotations
import re
from rapidfuzz import fuzz

SKILLS = {
    "python": ["python", "py"], "javascript": ["javascript", "js", "es6"], "typescript": ["typescript", "ts"],
    "react": ["react", "react.js", "reactjs"], "next.js": ["next.js", "nextjs"], "node.js": ["node", "node.js", "nodejs", "express"],
    "java": ["java", "spring"], "c++": ["c++", "cpp"], "go": ["golang", "go"], "rust": ["rust"], "c#": ["c#", ".net"],
    "sql": ["sql", "postgres", "postgresql", "mysql", "sqlite"], "nosql": ["mongodb", "redis", "dynamodb", "firebase"],
    "aws": ["aws", "lambda", "s3", "ec2"], "gcp": ["gcp", "google cloud", "bigquery"], "docker": ["docker", "container"],
    "kubernetes": ["kubernetes", "k8s"], "git": ["git", "github"], "linux": ["linux", "bash", "shell"],
    "machine learning": ["machine learning", "ml", "scikit", "sklearn", "xgboost"], "deep learning": ["deep learning", "pytorch", "tensorflow", "keras", "neural"],
    "llms": ["llm", "llms", "gpt", "langchain", "langgraph", "rag", "openai", "prompt", "agents", "agentic"],
    "nlp": ["nlp", "natural language", "transformers", "hugging face"], "computer vision": ["computer vision", "opencv", "cv", "image"],
    "data analysis": ["pandas", "numpy", "data analysis", "analytics", "excel", "tableau", "power bi"],
    "apis": ["api", "rest", "graphql", "fastapi", "flask", "django"], "frontend": ["html", "css", "tailwind", "frontend", "ui"],
    "mobile": ["android", "ios", "swift", "kotlin", "flutter", "react native"], "product": ["product", "user research", "roadmap"],
    "design": ["figma", "ux", "ui design", "design"], "distributed systems": ["distributed", "microservices", "kafka", "scalab"],
    "security": ["security", "cryptograph", "auth"], "testing": ["testing", "pytest", "jest", "ci/cd", "ci"],
    "embedded": ["embedded", "firmware", "fpga", "verilog", "hardware"], "finance": ["finance", "fintech", "trading", "quant"],
}

CATEGORY_NEEDS = {
    "software": ["python", "javascript", "git", "apis", "sql", "data structures"],
    "ai/ml/data": ["python", "machine learning", "deep learning", "sql", "data analysis", "llms"],
    "quant": ["python", "c++", "finance", "data analysis"], "hardware": ["embedded", "c++", "linux"],
    "product": ["product", "data analysis", "design"], "data": ["python", "sql", "data analysis"],
}


def extract(text: str) -> list[str]:
    t = " " + re.sub(r"[^a-z0-9+#./ ]", " ", text.lower()) + " "
    found = []
    for canon, aliases in SKILLS.items():
        if any(re.search(rf"(?<![a-z0-9]){re.escape(a)}(?![a-z0-9])", t) for a in aliases):
            found.append(canon)
    return found


def required_for(role: dict, extra_text: str = "") -> list[str]:
    title = (role.get("title", "") + " " + role.get("category", "") + " " + extra_text).lower()
    req = extract(title)
    cat = (role.get("category") or "software").lower()
    base = next((v for k, v in CATEGORY_NEEDS.items() if k in cat), CATEGORY_NEEDS["software"])
    if any(w in title for w in ["ml", "machine learning", "ai ", "data scien"]): base = CATEGORY_NEEDS["ai/ml/data"]
    if any(w in title for w in ["frontend", "front-end", "full stack", "fullstack", "web"]): base = ["javascript", "react", "typescript", "frontend", "apis"]
    if "product" in title and "engineer" not in title: base = CATEGORY_NEEDS["product"]
    out = []
    for s in req + base:
        if s not in out and s != "data structures": out.append(s)
    return out[:8]


def fit(profile_skills: list[str], required: list[str]) -> dict:
    matched, missing = [], []
    for r in required:
        best = max((fuzz.ratio(r, s) for s in profile_skills), default=0)
        (matched if best >= 85 else missing).append(r)
    score = round(100 * len(matched) / max(1, len(required)))
    return {"score": score, "matched": matched, "missing": missing}
