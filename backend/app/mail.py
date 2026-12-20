import urllib.error
import json
import logging
import smtplib
import urllib.request
from email.message import EmailMessage

from . import config

log = logging.getLogger("portfolio.mail")


def one_line(text: str) -> str:
    """Header values may never contain line breaks (that is how header injection works)."""
    return " ".join(str(text).replace("\r", " ").replace("\n", " ").split())


def _recipients() -> list[str]:
    return [a.strip() for a in (config.MAIL_TO or "").split(",") if a.strip()]


def _send_resend(subject: str, text: str, reply_to: str) -> bool:
    """HTTPS email API. Works on hosts that block SMTP (Render free plan)."""
    to = _recipients()
    if not to:
        return False
    payload = {
        "from": config.MAIL_FROM,
        "to": to,
        "subject": subject,
        "text": text,
        "reply_to": reply_to,
    }
    req = urllib.request.Request(
        "https://api.resend.com/emails",
        data=json.dumps(payload).encode(),
        headers={
            "Authorization": f"Bearer {config.RESEND_API_KEY}",
            "Content-Type": "application/json",
            "User-Agent": "portfolio-api/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as r:
        return 200 <= r.status < 300


def _send_smtp(subject: str, text: str, reply_to: str) -> bool:
    if not (config.SMTP_USER and config.SMTP_PASS and config.MAIL_TO):
        return False
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = config.SMTP_USER
    msg["To"] = config.MAIL_TO
    msg["Reply-To"] = reply_to
    msg.set_content(text)
    with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=15) as s:
        s.starttls()
        s.login(config.SMTP_USER, config.SMTP_PASS)
        s.send_message(msg)
    return True


def send_contact(name: str, email: str, subject: str, body: str) -> bool:
    """Returns True if the email went out. Never raises: the message is already saved."""
    subj = "[Portfolio] " + one_line(subject)[:150]
    text = f"From: {one_line(name)} <{one_line(email)}>\n\n{body}"
    reply_to = one_line(email)
    try:
        if config.RESEND_API_KEY:
            return _send_resend(subj, text, reply_to)
        return _send_smtp(subj, text, reply_to)
    except urllib.error.HTTPError as e:
        log.error("Email API refused the message: %s %s", e.code, e.read()[:300])
        return False
    except Exception:
        log.exception("Could not send contact email")
        return False