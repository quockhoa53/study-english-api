import uuid
from datetime import datetime
from sqlalchemy import Column, String, Date, Integer, ForeignKey, DateTime, Text, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.database import Base

class Plan(Base):
    __tablename__ = "plans"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    target = Column(String(255), nullable=True)
    start_date = Column(Date, nullable=True)
    status = Column(String(50), default="active")  # pending, active, completed
    created_at = Column(DateTime, default=datetime.utcnow)

    tasks = relationship("Task", back_populates="plan", cascade="all, delete-orphan")

class Task(Base):
    __tablename__ = "tasks"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    plan_id = Column(UUID(as_uuid=True), ForeignKey("plans.id"), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    time_slot = Column(String(100), nullable=True)  # e.g., "21:00-22:00"
    day_number = Column(Integer, nullable=True)     # e.g., 1 to 30
    week_number = Column(Integer, nullable=True)    # e.g., 1 to 5
    scheduled_date = Column(Date, nullable=True)
    status = Column(String(50), default="pending")  # pending, in_progress, completed
    order_index = Column(Integer, default=0)
    is_additional = Column(Boolean, default=False, server_default="false")
    created_at = Column(DateTime, default=datetime.utcnow)

    plan = relationship("Plan", back_populates="tasks")
