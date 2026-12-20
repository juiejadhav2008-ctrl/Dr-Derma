"""
Verified Restore Utility for Dr.Derma AI (SQLite DB + Patient Uploads)
Validates SHA-256 checksums and SQLite PRAGMA integrity_check before restoring.
"""

import argparse
import hashlib
import json
import sqlite3
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DB = ROOT_DIR / "dermavision.db"
DEFAULT_UPLOADS = ROOT_DIR / "backend" / "uploads"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def restore_backup(bundle_dir: Path, target_db: Path, target_uploads: Path, restore_uploads: bool = True) -> None:
    manifest_path = bundle_dir / "manifest.json"
    if not manifest_path.is_file():
        raise FileNotFoundError(f"Missing manifest.json in {bundle_dir}")

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    src_db = bundle_dir / manifest["db_file"]
    if not src_db.is_file():
        raise FileNotFoundError(f"Missing database backup file: {src_db}")
    if sha256_file(src_db) != manifest["db_sha256"]:
        raise RuntimeError("Database backup SHA-256 mismatch; aborting restore.")

    chk = sqlite3.connect(str(src_db))
    try:
        res = chk.execute("PRAGMA integrity_check").fetchone()[0]
        if res != "ok":
            raise RuntimeError(f"Backup DB failed integrity_check: {res}")
    finally:
        chk.close()

    # Safety snapshot of existing DB if present
    target_db.parent.mkdir(parents=True, exist_ok=True)
    if target_db.is_file():
        stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        safety_db = target_db.with_name(f"{target_db.stem}.pre_restore_{stamp}.db")
        s_conn = sqlite3.connect(str(target_db))
        d_conn = sqlite3.connect(str(safety_db))
        try:
            s_conn.backup(d_conn)
        finally:
            d_conn.close()
            s_conn.close()

    # Atomic SQLite backup API restore
    src_conn = sqlite3.connect(str(src_db))
    dst_conn = sqlite3.connect(str(target_db))
    try:
        src_conn.backup(dst_conn)
        dst_conn.commit()
    finally:
        dst_conn.close()
        src_conn.close()

    if restore_uploads and manifest.get("uploads_archive"):
        uploads_zip = bundle_dir / manifest["uploads_archive"]
        if not uploads_zip.is_file():
            raise FileNotFoundError(f"Missing uploads archive: {uploads_zip}")
        if sha256_file(uploads_zip) != manifest["uploads_sha256"]:
            raise RuntimeError("Uploads archive SHA-256 mismatch; aborting uploads restore.")

        target_uploads.mkdir(parents=True, exist_ok=True)
        uploads_root = target_uploads.resolve()
        with zipfile.ZipFile(uploads_zip, "r") as zf:
            for member in zf.infolist():
                if member.is_dir():
                    continue
                dest = (uploads_root / member.filename).resolve()
                if not dest.is_relative_to(uploads_root):
                    raise RuntimeError(f"Unsafe zip entry path: {member.filename}")
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(zf.read(member.filename))


def main() -> None:
    parser = argparse.ArgumentParser(description="Restore dermavision.db and uploads from a verified backup bundle.")
    parser.add_argument("bundle", type=Path, help="Path to backup_<timestamp> directory")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--uploads", type=Path, default=DEFAULT_UPLOADS)
    parser.add_argument("--db-only", action="store_true")
    args = parser.parse_args()

    restore_backup(args.bundle, args.db, args.uploads, restore_uploads=not args.db_only)
    print(f"Successfully restored from {args.bundle} -> {args.db}")


if __name__ == "__main__":
    main()
