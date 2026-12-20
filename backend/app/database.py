from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config import DATABASE_URL, IS_SQLITE as _is_sqlite

_engine_kwargs = (
    {"connect_args": {"check_same_thread": False, "timeout": 30.0}}
    if _is_sqlite
    else {
        # Small pool per serverless instance; recycle before the host drops idle connections.
        "pool_pre_ping": True,
        "pool_size": 3,
        "max_overflow": 5,
        "pool_recycle": 240,
        # Prepared statements break behind transaction-mode poolers (Neon "-pooler" hosts).
        "connect_args": {"prepare_threshold": None, "connect_timeout": 10},
    }
)

engine = create_engine(DATABASE_URL, **_engine_kwargs)


if _is_sqlite:
    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.execute("PRAGMA busy_timeout=30000")
        cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def init_db() -> None:
    """Creates missing tables. A Postgres lock stops parallel cold starts from colliding."""
    with engine.begin() as conn:
        if not _is_sqlite:
            conn.execute(text("SELECT pg_advisory_xact_lock(727201)"))
        Base.metadata.create_all(bind=conn)


def get_db():
    """FastAPI dependency to yield database sessions with safe teardown."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
