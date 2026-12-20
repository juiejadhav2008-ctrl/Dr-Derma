from datetime import datetime
from sqlalchemy import Column, DateTime, LargeBinary, String
from app.database import Base


class MediaFile(Base):
    """Patient images and scan metadata, used when MEDIA_BACKEND=database."""
    __tablename__ = "media_files"

    path = Column(String(255), primary_key=True)  # e.g. scans/DRM-XXXX/scan_1/front_ab12.jpg
    content_type = Column(String(50), nullable=False)
    data = Column(LargeBinary, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
