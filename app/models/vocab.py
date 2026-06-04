import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Text, Integer, JSON
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base

class Vocabulary(Base):
    __tablename__ = "vocabularies"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    word = Column(String(100), nullable=False, unique=True)
    part_of_speech = Column(String(50), nullable=True)
    meaning = Column(String(255), nullable=False)
    context_sentence = Column(Text, nullable=True)
    context_meaning = Column(Text, nullable=True)
    illustration_url = Column(Text, nullable=True)
    word_family = Column(JSON, nullable=True)  # e.g., [{"word": "apply", "pos": "v", "meaning": "nộp đơn"}]
    notes = Column(Text, nullable=True)
    srs_level = Column(Integer, default=1)  # Level 1 to 5
    next_review_at = Column(DateTime, default=datetime.utcnow)
    status = Column(String(50), default="learning")  # learning, mastered
    created_at = Column(DateTime, default=datetime.utcnow)
