from pydantic import BaseModel
from datetime import date, datetime
from typing import List, Optional
from uuid import UUID

class TaskBase(BaseModel):
    title: str
    description: Optional[str] = None
    time_slot: Optional[str] = None
    day_number: Optional[int] = None
    week_number: Optional[int] = None
    scheduled_date: Optional[date] = None
    status: Optional[str] = "pending"
    order_index: Optional[int] = 0
    is_additional: Optional[bool] = False

class TaskCreate(TaskBase):
    pass

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    time_slot: Optional[str] = None
    day_number: Optional[int] = None
    week_number: Optional[int] = None
    scheduled_date: Optional[date] = None
    status: Optional[str] = None
    order_index: Optional[int] = None
    is_additional: Optional[bool] = None

class TaskResponse(TaskBase):
    id: UUID
    plan_id: UUID
    created_at: datetime

    class Config:
        from_attributes = True

class PlanBase(BaseModel):
    title: str
    description: Optional[str] = None
    target: Optional[str] = None
    start_date: Optional[date] = None
    status: Optional[str] = "active"

class PlanCreate(PlanBase):
    pass

class PlanUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    target: Optional[str] = None
    start_date: Optional[date] = None
    status: Optional[str] = None

class PlanResponse(PlanBase):
    id: UUID
    created_at: datetime
    tasks: List[TaskResponse] = []

    class Config:
        from_attributes = True
