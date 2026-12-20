"""
Gives an existing Dr.Derma account admin access (or removes it with --revoke).
Sign up in the app first, then run from the project root:

    python scripts/create_admin.py someone@example.com

It uses DATABASE_URL from .env or the environment, and the local SQLite file if that is not set.
"""

import argparse
import os
import secrets
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
# app.config insists on a JWT secret; this script never signs anything, so a throwaway one is fine.
if not os.getenv("JWT_SECRET_KEY"):
    os.environ["JWT_SECRET_KEY"] = secrets.token_urlsafe(48)

from sqlalchemy import func  # noqa: E402
from app.database import SessionLocal, engine, init_db  # noqa: E402
from app.models import User  # noqa: E402


def set_admin(identifier: str, is_admin: bool = True) -> bool:
    ident = identifier.strip().lower()
    with SessionLocal.begin() as db:
        user = db.query(User).filter((func.lower(User.email) == ident) | (func.lower(User.username) == ident)).first()
        if user is None:
            return False
        user.is_admin = is_admin
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Grant or revoke admin access for an existing account.")
    parser.add_argument("account", help="Email or username of an account that already exists")
    parser.add_argument("--revoke", action="store_true", help="Remove admin access instead")
    args = parser.parse_args()
    print(f"Database: {engine.url.render_as_string(hide_password=True)}")
    init_db()
    if not set_admin(args.account, not args.revoke):
        sys.exit(f"No account found for '{args.account}'. Sign up in the app first.")
    print(f"{args.account} {'is no longer' if args.revoke else 'is now'} an admin. Reload the app to see the change.")
