from pydantic import BaseModel
from datetime import datetime
from typing import Optional
from uuid import UUID

class ReminderBase(BaseModel):
    title: str
    reminder_time: str  # "HH:MM"
    days_of_week: Optional[str] = "1,2,3,4,5,6,7"
    is_active: Optional[bool] = True

class ReminderCreate(ReminderBase):
    pass

class ReminderUpdate(BaseModel):
    title: Optional[str] = None
    reminder_time: Optional[str] = None
    days_of_week: Optional[str] = None
    is_active: Optional[bool] = None

class ReminderResponse(ReminderBase):
    id: UUID
    created_at: datetime

    class Config:
        from_attributes = True
