"""Passwords, one-time codes, rate limits and client addresses."""
import base64
import ipaddress
import hashlib
import hmac
import struct
import time
from collections import defaultdict, deque

from fastapi import Request

from . import config

# ------------------------------------------------------------------ passwords


def hash_password(password: str, n: int = 2**15, r: int = 8, p: int = 1) -> str:
    import os
    salt = os.urandom(16)
    h = hashlib.scrypt(password.encode(), salt=salt, n=n, r=r, p=p, dklen=32, maxmem=128 * 1024 * 1024)
    b = lambda x: base64.b64encode(x).decode()  # noqa: E731
    return f"scrypt${n}${r}${p}${b(salt)}${b(h)}"


def verify_password(password: str) -> bool:
    """Constant-time check against ADMIN_PASSWORD_HASH, or ADMIN_PASSWORD when no hash is set."""
    if config.ADMIN_PASSWORD_HASH:
        try:
            _, n, r, p, salt, want = config.ADMIN_PASSWORD_HASH.split("$")
            got = hashlib.scrypt(password.encode(), salt=base64.b64decode(salt), n=int(n), r=int(r), p=int(p), dklen=32, maxmem=128 * 1024 * 1024)
            return hmac.compare_digest(got, base64.b64decode(want))
        except Exception:
            return False
    a = hashlib.sha256(password.encode()).digest()
    b = hashlib.sha256(config.ADMIN_PASSWORD.encode()).digest()
    return hmac.compare_digest(a, b)


# ------------------------------------------------------------------ TOTP (RFC 6238, Google Authenticator style)

_last_counter = 0


def _code(key: bytes, counter: int) -> str:
    h = hmac.new(key, struct.pack(">Q", counter), "sha1").digest()
    o = h[-1] & 15
    return f"{(struct.unpack('>I', h[o:o + 4])[0] & 0x7FFFFFFF) % 1_000_000:06d}"


def verify_totp(code: str) -> bool:
    """Accepts the current and neighbouring 30 second codes. A code can be used only once."""
    global _last_counter
    secret = config.ADMIN_TOTP_SECRET
    if not secret:
        return True
    code = "".join(ch for ch in code if ch.isdigit())
    if len(code) != 6:
        return False
    key = base64.b32decode(secret.upper() + "=" * (-len(secret) % 8))
    now = int(time.time()) // 30
    for c in (now - 1, now, now + 1):
        if hmac.compare_digest(_code(key, c), code) and c > _last_counter:
            _last_counter = c
            return True
    return False


# ------------------------------------------------------------------ rate limits

_hits: dict[str, deque] = defaultdict(deque)


def limited(key: str, limit: int, window: int) -> bool:
    """True when `key` has already used `limit` hits within `window` seconds (otherwise records one)."""
    q, t = _hits[key], time.monotonic()
    while q and t - q[0] > window:
        q.popleft()
    if len(q) >= limit:
        return True
    q.append(t)
    if len(_hits) > 5000:  # forget idle keys so memory cannot grow without bound
        for k in [k for k, v in _hits.items() if not v or t - v[-1] > window]:
            _hits.pop(k, None)
    return False


def count_recent(key: str, window: int) -> int:
    q, t = _hits[key], time.monotonic()
    while q and t - q[0] > window:
        q.popleft()
    return len(q)


def _internal(addr: str) -> bool:
    try:
        ip = ipaddress.ip_address(addr)
    except ValueError:
        return False
    return ip.is_private or ip.is_loopback or ip.is_link_local


def client_ip(request: Request) -> str:
    fwd = [p.strip() for p in request.headers.get("x-forwarded-for", "").split(",") if p.strip()]
    # The host's own internal hops (10.x, 172.16.x ...) are never the visitor: drop them from the right.
    while fwd and _internal(fwd[-1]):
        fwd.pop()
    hops = config.TRUSTED_PROXY_HOPS
    if hops > 0 and len(fwd) >= hops:
        return fwd[-hops]
    return request.client.host if request.client else "unknown"
