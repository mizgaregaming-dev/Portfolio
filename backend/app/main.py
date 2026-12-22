import asyncio
import hashlib
import io
import json
import logging
import re
import threading
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from fastapi import BackgroundTasks, Depends, FastAPI, File, Header, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from . import config
from .db import Base, SessionLocal, engine, get_db
from .mail import one_line, send_contact
from .models import AdminSession, Content, Media, Message, Revision, now
from .security import client_ip, count_recent, limited, verify_password, verify_totp

log = logging.getLogger("portfolio")
Image.MAX_IMAGE_PIXELS = config.MAX_IMAGE_PIXELS
REQUIRED_KEYS = {"profile", "hero", "about", "experience", "projects", "skills", "education", "certificates", "contact"}
ALLOWED_FORMATS = {"JPEG", "MPO", "PNG", "WEBP", "GIF"}  # no SVG: it can carry scripts


def load_seed() -> dict:
    return json.loads(config.SEED_FILE.read_text(encoding="utf-8"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        if db.get(Content, 1) is None:
            db.add(Content(id=1, data=json.dumps(load_seed(), ensure_ascii=False)))
            db.commit()
        db.execute(delete(AdminSession).where(AdminSession.expires_at < now()))
        db.commit()
    yield


app = FastAPI(
    title="Portfolio API", version="1.1", lifespan=lifespan,
    docs_url="/docs" if config.ENABLE_DOCS else None, redoc_url=None, openapi_url="/openapi.json" if config.ENABLE_DOCS else None,
)

# ---------------------------------------------------------------- middleware (last added runs first)


class TooLarge(Exception):
    pass


class BodyLimit:
    """Rejects oversized requests before they are read into memory, with or without a Content-Length."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        limit = config.MAX_BODY_BYTES if scope.get("path") == "/api/admin/media" else config.MAX_JSON_BODY_BYTES
        length = dict(scope["headers"]).get(b"content-length")
        reply = Response("Request body too large.", 413)
        if length and length.isdigit() and int(length) > limit:
            return await reply(scope, receive, send)
        seen = 0

        async def guarded():
            nonlocal seen
            msg = await receive()
            if msg["type"] == "http.request":
                seen += len(msg.get("body", b""))
                if seen > limit:
                    raise TooLarge
            return msg

        started = False

        async def tracked(m):
            nonlocal started
            started = True
            await send(m)

        try:
            await self.app(scope, guarded, tracked)
        except TooLarge:
            if not started:
                await reply(scope, receive, send)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    if request.headers.get("x-forwarded-proto") == "http" and request.url.hostname not in ("localhost", "127.0.0.1"):
        return Response(status_code=308, headers={"Location": str(request.url.replace(scheme="https"))})
    resp = await call_next(request)
    h = resp.headers
    h["X-Content-Type-Options"] = "nosniff"
    h["Referrer-Policy"] = "no-referrer"
    h["Cross-Origin-Resource-Policy"] = "cross-origin" if request.url.path.startswith("/api/media/") or request.url.path == "/api/content" else "same-site"
    h["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
    h["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=()"
    h.setdefault("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; sandbox")
    h["X-Frame-Options"] = "DENY"
    if request.url.path.startswith(("/api/admin", "/api/contact", "/send_mail")):
        h["Cache-Control"] = "no-store"
    return resp


app.add_middleware(BodyLimit)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "If-None-Match"],
    expose_headers=["ETag"],
    max_age=3600,
)
if config.ALLOWED_HOSTS:
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=config.ALLOWED_HOSTS)

# ---------------------------------------------------------------- auth


class Login(BaseModel):
    password: str = Field(max_length=300)
    code: str = Field(default="", max_length=12)


def issue_token(db: Session, ip: str) -> str:
    exp = datetime.now(timezone.utc) + timedelta(minutes=config.TOKEN_MINUTES)
    jti = uuid.uuid4().hex
    db.execute(delete(AdminSession).where(AdminSession.expires_at < now()))
    db.add(AdminSession(jti=jti, expires_at=exp, ip=ip[:64]))
    db.commit()
    return jwt.encode({"sub": "admin", "jti": jti, "iat": datetime.now(timezone.utc), "exp": exp}, config.SECRET_KEY, algorithm="HS256")


def aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)  # SQLite hands back naive datetimes


def token_of(authorization: str) -> str:
    return authorization[7:].strip() if authorization[:7].lower() == "bearer " else ""


def require_admin(authorization: str = Header(default=""), db: Session = Depends(get_db)) -> str:
    if config.ADMIN_ERROR:
        raise HTTPException(503, config.ADMIN_ERROR)
    try:
        claims = jwt.decode(token_of(authorization), config.SECRET_KEY, algorithms=["HS256"], options={"require": ["exp", "sub", "jti"]})
    except jwt.PyJWTError:
        raise HTTPException(401, "Please sign in again.")
    s = db.get(AdminSession, claims["jti"])
    if claims.get("sub") != "admin" or s is None or aware(s.expires_at) < now():
        raise HTTPException(401, "Please sign in again.")
    return claims["jti"]


@app.get("/api/admin/login-info")
def login_info():
    return {"enabled": not config.ADMIN_ERROR, "totp": bool(config.ADMIN_TOTP_SECRET)}


@app.post("/api/admin/login")
async def login(body: Login, request: Request, db: Session = Depends(get_db)):
    if config.ADMIN_ERROR:
        raise HTTPException(503, config.ADMIN_ERROR)
    ip = client_ip(request)
    # Three layers, so that neither a faked address nor many addresses lets anyone guess freely:
    # per address, per minute across everyone, and a growing delay while failures keep coming.
    if limited(f"login-ip:{ip}", 6, 600) or count_recent("login-fail", 600) >= 30:
        raise HTTPException(429, "Too many attempts. Wait ten minutes.")
    failures = count_recent("login-fail", 900)
    await asyncio.sleep(min(0.4 + failures * 0.5, 6))
    ok = verify_password(body.password)
    ok = verify_totp(body.code) and ok  # always evaluate both so timing does not reveal which was wrong
    if not ok:
        limited("login-fail", 10**9, 900)
        log.warning("failed admin login from %s (forwarded chain: %s)", ip, request.headers.get("x-forwarded-for", "-"))
        raise HTTPException(401, "Wrong password or code." if config.ADMIN_TOTP_SECRET else "Wrong password.")
    return {"token": issue_token(db, ip), "minutes": config.TOKEN_MINUTES}


@app.post("/api/admin/logout")
def logout(jti: str = Depends(require_admin), db: Session = Depends(get_db)):
    db.execute(delete(AdminSession).where(AdminSession.jti == jti))
    db.commit()
    return {"ok": True}


@app.post("/api/admin/logout-everywhere")
def logout_all(_: str = Depends(require_admin), db: Session = Depends(get_db)):
    db.execute(delete(AdminSession))
    db.commit()
    return {"ok": True}


@app.get("/api/admin/check")
def check(_: str = Depends(require_admin)):
    return {"ok": True}


admin = [Depends(require_admin)]

# ---------------------------------------------------------------- content

URLISH = re.compile(r"^[\s\x00-\x20]*(javascript|vbscript|data|file|blob)\s*:", re.I)


def scan(value: Any, path: str = "", depth: int = 0):
    """Walks submitted content: bounded size and depth, and no scripting URLs anywhere."""
    if depth > 12:
        raise HTTPException(422, f"Too deeply nested at {path or 'root'}.")
    if isinstance(value, str):
        if len(value) > 20000:
            raise HTTPException(422, f"Text too long at {path}.")
        if URLISH.match(re.sub(r"[\x00-\x20]", "", value[:40])):
            raise HTTPException(422, f"Links of that kind are not allowed ({path}).")
    elif isinstance(value, list):
        if len(value) > 500:
            raise HTTPException(422, f"Too many items at {path}.")
        for i, v in enumerate(value):
            scan(v, f"{path}[{i}]", depth + 1)
    elif isinstance(value, dict):
        if len(value) > 100:
            raise HTTPException(422, f"Too many fields at {path}.")
        for k, v in value.items():
            if not isinstance(k, str) or len(k) > 100:
                raise HTTPException(422, "Invalid field name.")
            scan(v, f"{path}.{k}" if path else k, depth + 1)
    elif value is not None and not isinstance(value, (int, float, bool)):
        raise HTTPException(422, f"Unsupported value at {path}.")


def validate_content(data: Any) -> dict:
    if not isinstance(data, dict):
        raise HTTPException(422, "Content must be a JSON object.")
    missing = sorted(REQUIRED_KEYS - data.keys())
    if missing:
        raise HTTPException(422, f"Missing sections: {', '.join(missing)}")
    data = {k: v for k, v in data.items() if not k.startswith("_")}
    scan(data)
    if len(json.dumps(data, ensure_ascii=False).encode()) > config.MAX_CONTENT_BYTES:
        raise HTTPException(413, "Content is too large.")
    return data


@app.api_route("/api/health", methods=["GET", "HEAD"])  # HEAD lets uptime pingers skip the body
def health():
    return {"ok": True}


@app.get("/api/content")
def get_content(request: Request, response: Response, db: Session = Depends(get_db)):
    row = db.get(Content, 1)
    body = {**json.loads(row.data), "_updatedAt": row.updated_at.isoformat()}
    etag = '"' + hashlib.md5(json.dumps(body, sort_keys=True).encode()).hexdigest() + '"'
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers={"ETag": etag})
    response.headers["ETag"] = etag
    response.headers["Cache-Control"] = "public, max-age=20, stale-while-revalidate=300"
    return body


def save_content(db: Session, data: dict, note: str):
    row = db.get(Content, 1)
    db.add(Revision(data=row.data, note=note[:200]))
    row.data = json.dumps(data, ensure_ascii=False)
    row.updated_at = now()
    db.flush()
    old = db.scalars(select(Revision.id).order_by(Revision.id.desc()).offset(config.KEEP_REVISIONS)).all()
    if old:
        db.execute(delete(Revision).where(Revision.id.in_(old)))
    db.commit()
    return row.updated_at


@app.put("/api/admin/content", dependencies=admin)
def put_content(payload: dict, db: Session = Depends(get_db)):
    return {"ok": True, "updatedAt": save_content(db, validate_content(payload), "Edited in admin").isoformat()}


@app.get("/api/admin/revisions", dependencies=admin)
def revisions(db: Session = Depends(get_db)):
    rows = db.scalars(select(Revision).order_by(Revision.id.desc()).limit(config.KEEP_REVISIONS)).all()
    return [{"id": r.id, "note": r.note, "createdAt": r.created_at.isoformat(), "bytes": len(r.data)} for r in rows]


@app.post("/api/admin/revisions/{rid}/restore", dependencies=admin)
def restore(rid: int, db: Session = Depends(get_db)):
    r = db.get(Revision, rid)
    if not r:
        raise HTTPException(404, "Revision not found.")
    save_content(db, validate_content(json.loads(r.data)), f"Restored revision {rid}")
    return {"ok": True}


@app.post("/api/admin/reset", dependencies=admin)
def reset(db: Session = Depends(get_db)):
    save_content(db, load_seed(), "Reset to the built-in default")
    return {"ok": True}


# ---------------------------------------------------------------- media


def media_url(mid: str) -> str:
    return f"/api/media/{mid}"


@app.post("/api/admin/media", dependencies=admin)
async def upload(file: UploadFile = File(...), db: Session = Depends(get_db)):
    raw = await file.read(config.MAX_IMAGE_BYTES + 1)
    name = re.sub(r"[^\w.\- ]", "_", (file.filename or "upload").replace("\\", "/").rsplit("/", 1)[-1])[:120] or "upload"
    if db.scalar(select(func.count()).select_from(Media)) >= config.MAX_MEDIA_FILES:
        raise HTTPException(409, "The media library is full. Delete files you no longer use.")
    mid = uuid.uuid4().hex
    if raw[:5] == b"%PDF-":
        if len(raw) > config.MAX_PDF_BYTES:
            raise HTTPException(413, "PDF is larger than 6 MB.")
        db.add(Media(id=mid, filename=name, mime="application/pdf", size=len(raw), data=raw))
        db.commit()
        return {"id": mid, "url": media_url(mid), "mime": "application/pdf", "w": 0, "h": 0}
    if len(raw) > config.MAX_IMAGE_BYTES:
        raise HTTPException(413, "Image is larger than 10 MB.")
    try:
        img = Image.open(io.BytesIO(raw))
        if img.format not in ALLOWED_FORMATS:
            raise HTTPException(415, "Use a JPG, PNG, WebP or GIF image, or a PDF.")
        img = ImageOps.exif_transpose(img)
        img.load()
    except HTTPException:
        raise
    except Image.DecompressionBombError:
        raise HTTPException(413, "That image has too many pixels.")
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(415, "That file is not an image or a PDF.")
    img.thumbnail((config.MAX_IMAGE_SIDE, config.MAX_IMAGE_SIDE), Image.LANCZOS)
    has_alpha = img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info)
    img = img.convert("RGBA" if has_alpha else "RGB")  # re-encoding also drops any hidden metadata or payload
    out = io.BytesIO()
    img.save(out, "WEBP", quality=90, method=6)
    data = out.getvalue()
    db.add(Media(id=mid, filename=name.rsplit(".", 1)[0] + ".webp", mime="image/webp", width=img.width, height=img.height, size=len(data), data=data))
    db.commit()
    return {"id": mid, "url": media_url(mid), "mime": "image/webp", "w": img.width, "h": img.height}


@app.get("/api/admin/media", dependencies=admin)
def list_media(db: Session = Depends(get_db)):
    rows = db.execute(select(Media.id, Media.filename, Media.mime, Media.width, Media.height, Media.size, Media.created_at).order_by(Media.created_at.desc())).all()
    return [{"id": r.id, "url": media_url(r.id), "filename": r.filename, "mime": r.mime, "w": r.width, "h": r.height, "size": r.size, "createdAt": r.created_at.isoformat()} for r in rows]


@app.delete("/api/admin/media/{mid}", dependencies=admin)
def delete_media(mid: str, db: Session = Depends(get_db)):
    db.execute(delete(Media).where(Media.id == mid))
    db.commit()
    return {"ok": True}


@app.get("/api/media/{mid}")
def get_media(mid: str, request: Request, db: Session = Depends(get_db)):
    m = db.get(Media, mid) if re.fullmatch(r"[0-9a-f]{32}", mid) else None
    if not m:
        raise HTTPException(404, "Not found.")
    etag = f'"{mid}"'
    headers = {
        "ETag": etag, "Cache-Control": "public, max-age=31536000, immutable",
        "Content-Disposition": f'inline; filename="{m.filename}"',
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    }
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers=headers)
    return Response(m.data, media_type=m.mime, headers=headers)


# ---------------------------------------------------------------- contact form

EMAIL = re.compile(r"^[A-Za-z0-9._%+\-]{1,64}@[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}$")


class Contact(BaseModel):
    name: str = Field(max_length=100)
    email: str = Field(max_length=254)
    subject: str = Field(max_length=150)
    message: str = Field(max_length=5000)
    website: str = Field(default="", max_length=200)  # honeypot: real visitors never fill this in


@app.post("/api/contact")
@app.post("/send_mail")
def contact(body: Contact, request: Request, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    if body.website:
        return {"status": "success"}  # bots get a fake success and nothing is stored
    f = {"name": one_line(body.name), "email": body.email.strip(), "subject": one_line(body.subject), "message": body.message.strip()}
    if not all(f.values()):
        raise HTTPException(400, "Please fill in every field.")
    if not EMAIL.match(f["email"]):
        raise HTTPException(400, "Please enter a valid email address.")
    if limited(f"contact:{client_ip(request)}", 5, 3600) or limited("contact-all", 60, 3600):
        raise HTTPException(429, "Too many messages. Please try again later.")
    row = Message(**f)
    db.add(row)
    db.commit()
    old = db.scalars(select(Message.id).order_by(Message.id.desc()).offset(config.KEEP_MESSAGES)).all()
    if old:
        db.execute(delete(Message).where(Message.id.in_(old)))
        db.commit()
    # Own thread: the reply must not wait for the mail provider (BackgroundTasks can hold the response open behind middleware).
    threading.Thread(target=deliver, args=(row.id,), kwargs=f, daemon=True).start()
    return {"status": "success"}


def deliver(mid: int, name: str, email: str, subject: str, message: str):
    if send_contact(name, email, subject, message):
        with SessionLocal() as db:
            m = db.get(Message, mid)
            if m:
                m.emailed = True
                db.commit()


@app.get("/api/admin/messages", dependencies=admin)
def messages(db: Session = Depends(get_db)):
    rows = db.scalars(select(Message).order_by(Message.id.desc()).limit(200)).all()
    return [{"id": m.id, "name": m.name, "email": m.email, "subject": m.subject, "message": m.message, "emailed": m.emailed, "read": m.read, "createdAt": m.created_at.isoformat()} for m in rows]


@app.post("/api/admin/messages/{mid}/read", dependencies=admin)
def mark_read(mid: int, db: Session = Depends(get_db)):
    m = db.get(Message, mid)
    if m:
        m.read = True
        db.commit()
    return {"ok": True}


@app.delete("/api/admin/messages/{mid}", dependencies=admin)
def delete_message(mid: int, db: Session = Depends(get_db)):
    db.execute(delete(Message).where(Message.id == mid))
    db.commit()
    return {"ok": True}
