"""Setup helpers.

    python -m app.tools hash     make ADMIN_PASSWORD_HASH from a password you type
    python -m app.tools totp     make an ADMIN_TOTP_SECRET for an authenticator app
    python -m app.tools key      make a SECRET_KEY
"""
import base64
import getpass
import os
import secrets
import sys
from urllib.parse import quote

from .security import hash_password


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "hash":
        pw = getpass.getpass("New admin password (12+ characters): ")
        if len(pw) < 12:
            sys.exit("Too short. Use at least 12 characters, a few random words is fine.")
        if getpass.getpass("Again: ") != pw:
            sys.exit("The two passwords differ.")
        print("\nADMIN_PASSWORD_HASH=" + hash_password(pw))
    elif cmd == "totp":
        secret = base64.b32encode(os.urandom(20)).decode().rstrip("=")
        print("ADMIN_TOTP_SECRET=" + secret)
        print("\nIn Google Authenticator / Authy / 1Password: Add account > Enter a setup key")
        print("  Account: portfolio admin    Key: " + secret + "    Type: time based")
        print("Or open this link on a phone with the app: otpauth://totp/" + quote("Portfolio:admin") + "?secret=" + secret + "&issuer=Portfolio")
    elif cmd == "key":
        print("SECRET_KEY=" + secrets.token_urlsafe(48))
    else:
        print(__doc__)


main()
