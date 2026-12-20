"""
Atomic Backup Utility for Dr.Derma AI (SQLite DB + Patient Uploads)
Uses SQLite's online backup API (sqlite3.Connection.backup) and writes a SHA-256 manifest.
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
DEFAULT_OUT = ROOT_DIR / "backups"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def create_backup(db_path: Path, uploads_dir: Path, out_dir: Path, include_uploads: bool = True) -> Path:
    if not db_path.is_file():
        raise FileNotFoundError(f"Database not found: {db_path}")

    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    bundle_dir = out_dir / f"backup_{stamp}"
    bundle_dir.mkdir(parents=True, exist_ok=True)

    dest_db = bundle_dir / "dermavision.db"
    src_conn = sqlite3.connect(str(db_path))
    dst_conn = sqlite3.connect(str(dest_db))
    try:
        src_conn.backup(dst_conn)
        dst_conn.commit()
    finally:
        dst_conn.close()
        src_conn.close()

    # Verify backup integrity
    chk_conn = sqlite3.connect(str(dest_db))
    try:
        integrity = chk_conn.execute("PRAGMA integrity_check").fetchone()[0]
        if integrity != "ok":
            raise RuntimeError(f"Backed-up database failed integrity_check: {integrity}")
    finally:
        chk_conn.close()

    manifest = {
        "created_at_utc": stamp,
        "db_file": dest_db.name,
        "db_size_bytes": dest_db.stat().st_size,
        "db_sha256": sha256_file(dest_db),
        "integrity_check": "ok",
        "uploads_archive": None,
        "uploads_file_count": 0,
    }

    if include_uploads and uploads_dir.is_dir():
        uploads_zip = bundle_dir / "uploads.zip"
        count = 0
        with zipfile.ZipFile(uploads_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for item in sorted(uploads_dir.rglob("*")):
                if item.is_file():
                    zf.write(item, arcname=item.relative_to(uploads_dir).as_posix())
                    count += 1
        manifest["uploads_archive"] = uploads_zip.name
        manifest["uploads_sha256"] = sha256_file(uploads_zip)
        manifest["uploads_file_count"] = count

    (bundle_dir / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return bundle_dir


def main() -> None:
    parser = argparse.ArgumentParser(description="Create an atomic backup of dermavision.db and uploads.")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--uploads", type=Path, default=DEFAULT_UPLOADS)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--db-only", action="store_true")
    args = parser.parse_args()

    bundle = create_backup(args.db, args.uploads, args.out, include_uploads=not args.db_only)
    print(f"Backup created and verified: {bundle}")


if __name__ == "__main__":
    main()
