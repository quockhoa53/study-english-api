from pydantic import BaseModel
from datetime import datetime
from typing import List, Optional, Dict, Any
from uuid import UUID

class VocabularyBase(BaseModel):
    word: str
    part_of_speech: Optional[str] = None
    meaning: str
    context_sentence: Optional[str] = None
    context_meaning: Optional[str] = None
    illustration_url: Optional[str] = None
    word_family: Optional[List[Dict[str, Any]]] = None
    notes: Optional[str] = None
    srs_level: Optional[int] = 1
    next_review_at: Optional[datetime] = None
    status: Optional[str] = "learning"
    topic: Optional[str] = None


class VocabularyCreate(VocabularyBase):
    pass

class VocabularyUpdate(BaseModel):
    word: Optional[str] = None
    part_of_speech: Optional[str] = None
    meaning: Optional[str] = None
    context_sentence: Optional[str] = None
    context_meaning: Optional[str] = None
    illustration_url: Optional[str] = None
    word_family: Optional[List[Dict[str, Any]]] = None
    notes: Optional[str] = None
    srs_level: Optional[int] = None
    next_review_at: Optional[datetime] = None
    status: Optional[str] = None
    topic: Optional[str] = None


class VocabularyResponse(VocabularyBase):
    id: UUID
    created_at: datetime

    class Config:
        from_attributes = True

class VocabularyReviewRequest(BaseModel):
    remembered: bool

class VocabularyBulkStatusRequest(BaseModel):
    ids: List[UUID]
    status: str
