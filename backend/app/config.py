import logging
import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()
log = logging.getLogger("portfolio.config")

BASE_DIR = Path(__file__).resolve().parent.parent
SEED_FILE = BASE_DIR / "seed" / "site.json"

# --- admin credentials -------------------------------------------------------
# Preferred: ADMIN_PASSWORD_HASH from `python -m app.tools hash` (the password itself is never stored).
# Also accepted: ADMIN_PASSWORD (at least 12 characters). Optional but strongly advised: ADMIN_TOTP_SECRET.
ADMIN_PASSWORD_HASH = os.getenv("ADMIN_PASSWORD_HASH", "").strip()
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "")
ADMIN_TOTP_SECRET = os.getenv("ADMIN_TOTP_SECRET", "").strip().replace(" ", "")
SECRET_KEY = os.getenv("SECRET_KEY", "")
TOKEN_MINUTES = int(os.getenv("TOKEN_MINUTES", "120"))

# The admin stays switched off (the public site keeps working) unless the setup is strong enough.
ADMIN_ERROR = ""
if not (ADMIN_PASSWORD_HASH or ADMIN_PASSWORD):
    ADMIN_ERROR = "Admin is disabled: set ADMIN_PASSWORD_HASH (or ADMIN_PASSWORD) on the server."
elif not ADMIN_PASSWORD_HASH and len(ADMIN_PASSWORD) < 12:
    ADMIN_ERROR = "Admin is disabled: ADMIN_PASSWORD must be at least 12 characters."
elif len(SECRET_KEY) < 32:
    ADMIN_ERROR = "Admin is disabled: SECRET_KEY must be at least 32 characters."
if ADMIN_ERROR:
    log.warning(ADMIN_ERROR)

_dev = ["http://localhost:5173", "http://localhost:4173", "http://127.0.0.1:5173"]
CORS_ORIGINS = [o.strip().rstrip("/") for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()] or _dev
ALLOWED_HOSTS = [h.strip() for h in os.getenv("ALLOWED_HOSTS", "").split(",") if h.strip()]
# How many reverse proxies sit in front of the app. The client address is read from the right of
# X-Forwarded-For, where only our own proxies can write, so a visitor cannot fake it.
TRUSTED_PROXY_HOPS = int(os.getenv("TRUSTED_PROXY_HOPS", "1"))
ENABLE_DOCS = os.getenv("ENABLE_DOCS") == "1"

SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASS = os.getenv("SMTP_PASS", "")
MAIL_TO = os.getenv("MAIL_TO") or SMTP_USER
RESEND_API_KEY = os.getenv("RESEND_API_KEY", "")
MAIL_FROM = os.getenv("MAIL_FROM", "Portfolio <onboarding@resend.dev>")

MAX_BODY_BYTES = 12 * 1024 * 1024
MAX_JSON_BODY_BYTES = 1_200_000
MAX_IMAGE_BYTES = 10 * 1024 * 1024
MAX_PDF_BYTES = 6 * 1024 * 1024
MAX_IMAGE_SIDE = 2000
MAX_IMAGE_PIXELS = 40_000_000
MAX_CONTENT_BYTES = 1_000_000
KEEP_REVISIONS = 40
KEEP_MESSAGES = 2000
MAX_MEDIA_FILES = 300
