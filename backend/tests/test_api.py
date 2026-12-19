import io
import os
import tempfile
import time

tmp = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = f"sqlite:///{tmp}/t.db"
os.environ["ADMIN_PASSWORD"] = "a-long-test-password"
os.environ["SECRET_KEY"] = "k" * 40
os.environ["ADMIN_TOTP_SECRET"] = "JBSWY3DPEHPK3PXP"
os.environ["CORS_ORIGINS"] = "https://site.example"

import jwt  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

from app import security  # noqa: E402
from app.main import app  # noqa: E402

PW = "a-long-test-password"


class Clock:
    """Each login needs a fresh one-time code, so tests move a fake clock on by one 30 second window."""
    t = time.time()

    @classmethod
    def tick(cls):
        cls.t += 31
        return cls.t


security.time = type("T", (), {"time": staticmethod(lambda: Clock.t), "monotonic": staticmethod(time.monotonic)})


def totp_now():
    import base64
    return security._code(base64.b32decode("JBSWY3DPEHPK3PXP"), int(Clock.tick()) // 30)


def login(c, code=None):
    return c.post("/api/admin/login", json={"password": PW, "code": code or totp_now()})


def hdr(c):
    r = login(c)
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def fast(monkeypatch=None):
    import asyncio
    async def nap(_):
        return None
    asyncio.sleep = nap  # skip the deliberate login delay in tests


def reset_limits():
    security._hits.clear()


def test_public_and_admin_flow():
    fast(); reset_limits()
    with TestClient(app) as c:
        pub = c.get("/api/content").json()
        assert pub["profile"]["name"] == "Nimish Bagwale"
        assert c.get("/api/content", headers={"if-none-match": c.get("/api/content").headers["etag"]}).status_code == 304
        assert c.get("/docs").status_code == 404 and c.get("/openapi.json").status_code == 404
        r = c.get("/api/health")
        assert r.headers["x-content-type-options"] == "nosniff" and "max-age" in r.headers["strict-transport-security"]
        assert r.headers["x-frame-options"] == "DENY"

        # no token, junk token, wrong-algorithm token: all refused
        for h in ({}, {"Authorization": "Bearer abc"}, {"Authorization": "Bearer " + jwt.encode({"sub": "admin", "jti": "x", "exp": time.time() + 99}, "wrong", algorithm="HS256")},
                  {"Authorization": "Bearer " + jwt.encode({"sub": "admin", "jti": "x"}, "", algorithm="none")}):
            assert c.put("/api/admin/content", json=pub, headers=h).status_code == 401
        # a correctly signed token for a session that does not exist is refused too
        forged = jwt.encode({"sub": "admin", "jti": "f" * 32, "exp": time.time() + 99}, "k" * 40, algorithm="HS256")
        assert c.get("/api/admin/check", headers={"Authorization": f"Bearer {forged}"}).status_code == 401

        h = hdr(c)
        pub["about"]["statement"] = "Edited by test"
        assert c.put("/api/admin/content", json=pub, headers=h).status_code == 200
        assert c.get("/api/content").json()["about"]["statement"] == "Edited by test"
        revs = c.get("/api/admin/revisions", headers=h).json()
        assert c.post(f"/api/admin/revisions/{revs[0]['id']}/restore", headers=h).status_code == 200
        assert c.get("/api/content").json()["about"]["statement"] != "Edited by test"

        # logout really revokes the token
        assert c.post("/api/admin/logout", headers=h).status_code == 200
        assert c.get("/api/admin/check", headers=h).status_code == 401


def test_login_protection():
    fast(); reset_limits()
    with TestClient(app) as c:
        assert c.get("/api/admin/login-info").json() == {"enabled": True, "totp": True}
        assert c.post("/api/admin/login", json={"password": PW, "code": "000000"}).status_code == 401  # right password, wrong code
        assert c.post("/api/admin/login", json={"password": "nope", "code": totp_now()}).status_code == 401  # right code, wrong password
        # replaying a one-time code fails
        code = totp_now()
        assert c.post("/api/admin/login", json={"password": PW, "code": code}).status_code == 200
        assert c.post("/api/admin/login", json={"password": PW, "code": code}).status_code == 401
        # spoofed X-Forwarded-For does not buy extra attempts: the address is read from the right
        reset_limits()
        codes = []
        for i in range(8):
            r = c.post("/api/admin/login", json={"password": "bad", "code": "111111"}, headers={"X-Forwarded-For": f"1.2.3.{i}, 9.9.9.9"})
            codes.append(r.status_code)
        assert codes[:6] == [401] * 6 and codes[6:] == [429, 429]


def test_content_rules():
    fast(); reset_limits()
    with TestClient(app) as c:
        h = hdr(c)
        pub = c.get("/api/content").json()
        assert c.put("/api/admin/content", json={"profile": {}}, headers=h).status_code == 422
        for evil in ("javascript:alert(1)", " JaVa\tScRiPt:alert(1)", "data:text/html;base64,AAAA", "vbscript:x"):
            bad = {**pub, "profile": {**pub["profile"], "links": [{"label": "x", "href": evil}]}}
            assert c.put("/api/admin/content", json=bad, headers=h).status_code == 422, evil
        deep = pub
        for _ in range(15):
            deep = {"a": deep}
        assert c.put("/api/admin/content", json={**pub, "x": deep}, headers=h).status_code == 422
        assert c.put("/api/admin/content", content=b"{" + b"1" * 2_000_000, headers={**h, "content-type": "application/json"}).status_code == 413


def test_uploads():
    fast(); reset_limits()
    with TestClient(app) as c:
        h = hdr(c)
        buf = io.BytesIO(); Image.new("RGBA", (3000, 1500), (255, 0, 0, 100)).save(buf, "PNG")
        info = c.post("/api/admin/media", files={"file": ("../../etc/big.png", buf.getvalue(), "image/png")}, headers=h).json()
        assert info["w"] == 2000 and info["mime"] == "image/webp"
        got = c.get(info["url"])
        assert got.headers["content-type"] == "image/webp" and "sandbox" in got.headers["content-security-policy"]
        assert c.get("/api/media/../../etc/passwd").status_code in (404, 405)
        assert c.get("/api/media/" + "z" * 32).status_code == 404
        # not images: text, svg with script, html renamed to .png
        svg = b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
        for name, data in (("a.txt", b"hello"), ("a.svg", svg), ("a.png", b"<html><script>alert(1)</script></html>")):
            assert c.post("/api/admin/media", files={"file": (name, data, "image/png")}, headers=h).status_code == 415, name
        # upload needs login
        assert c.post("/api/admin/media", files={"file": ("a.png", buf.getvalue(), "image/png")}).status_code == 401
        # too large
        assert c.post("/api/admin/media", files={"file": ("a.png", b"0" * (13 * 1024 * 1024), "image/png")}, headers=h).status_code == 413
        # decompression bomb: a huge, tiny-on-disk image
        bomb = io.BytesIO(); Image.new("1", (30000, 30000)).save(bomb, "PNG")
        assert c.post("/api/admin/media", files={"file": ("bomb.png", bomb.getvalue(), "image/png")}, headers=h).status_code in (413, 415)


def test_contact_safety():
    fast(); reset_limits()
    with TestClient(app) as c:
        ok = {"name": "A", "email": "a@b.co", "subject": "Hi", "message": "Hello there"}
        assert c.post("/api/contact", json=ok).json() == {"status": "success"}
        for email in ("bad", "a@b.co\nBcc: x@y.z", "a@b.co?bcc=x@y.z", "a b@c.de", "a@b"):
            assert c.post("/send_mail", json={**ok, "email": email}).status_code == 400, email
        assert c.post("/api/contact", json={**ok, "subject": "line1\r\nBcc: evil@x.y"}).status_code == 200
        assert c.post("/api/contact", json={**ok, "website": "spam"}).json() == {"status": "success"}
        h = hdr(c)
        msgs = c.get("/api/admin/messages", headers=h).json()
        assert len(msgs) == 2 and "\n" not in msgs[0]["subject"] and msgs[0]["subject"].startswith("line1")
        reset_limits()
        codes = [c.post("/api/contact", json=ok).status_code for _ in range(7)]
        assert 429 in codes


def test_cors_is_closed():
    with TestClient(app) as c:
        good = c.options("/api/content", headers={"Origin": "https://site.example", "Access-Control-Request-Method": "GET"})
        evil = c.options("/api/content", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"})
        assert good.headers.get("access-control-allow-origin") == "https://site.example"
        assert "access-control-allow-origin" not in evil.headers
