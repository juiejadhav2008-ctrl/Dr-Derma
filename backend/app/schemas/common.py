from datetime import datetime, timezone
from typing import Annotated
from pydantic import PlainSerializer


def _as_utc_iso(value: datetime) -> str:
    """The database holds UTC without an offset; adding it lets browsers show local time."""
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.isoformat()


UTCDatetime = Annotated[datetime, PlainSerializer(_as_utc_iso, return_type=str, when_used="json")]
