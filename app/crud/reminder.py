from sqlalchemy.orm import Session
from app.models.reminder import Reminder
from app.schemas.reminder import ReminderCreate, ReminderUpdate
from uuid import UUID

def get_reminders(db: Session, skip: int = 0, limit: int = 100):
    return db.query(Reminder).offset(skip).limit(limit).all()

def get_reminder(db: Session, reminder_id: UUID):
    return db.query(Reminder).filter(Reminder.id == reminder_id).first()

def create_reminder(db: Session, reminder: ReminderCreate):
    db_reminder = Reminder(**reminder.model_dump())
    db.add(db_reminder)
    db.commit()
    db.refresh(db_reminder)
    return db_reminder

def update_reminder(db: Session, reminder_id: UUID, reminder_update: ReminderUpdate):
    db_reminder = get_reminder(db, reminder_id)
    if not db_reminder:
        return None
    for key, value in reminder_update.model_dump(exclude_unset=True).items():
        setattr(db_reminder, key, value)
    db.commit()
    db.refresh(db_reminder)
    return db_reminder

def delete_reminder(db: Session, reminder_id: UUID):
    db_reminder = get_reminder(db, reminder_id)
    if not db_reminder:
        return None
    db.delete(db_reminder)
    db.commit()
    return db_reminder
