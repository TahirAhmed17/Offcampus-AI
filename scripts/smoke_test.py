"""End-to-end smoke test: profile -> roles -> agent run -> proof page. Run with the server up on :8000."""
import json, sys, httpx
B = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
c = httpx.Client(timeout=120)
print("health", c.get(f"{B}/api/health").json())
p = c.post(f"{B}/api/profile", data={"name": "Test Student", "resume_text": "Python, React, SQL, FastAPI, LangGraph, Docker"}).json()
r = c.get(f"{B}/api/roles", params={"profile_id": p["id"], "limit": 1}).json()["items"][0]
print("top role", r["company"], r["title"], r["fit"])
events = []
with c.stream("GET", f"{B}/api/case", params={"profile_id": p["id"], "role_id": r["id"]}) as s:
    for line in s.iter_lines():
        if line.startswith("event:"): events.append(line[7:])
        if line.startswith("data:") and events[-1] == "result": case = json.loads(line[5:])
print("events", {e: events.count(e) for e in set(events)})
assert "result" in events
assert c.get(case["url"].replace(case["url"].split("/p/")[0], B)).status_code == 200
print("OK proof page", case["url"])
