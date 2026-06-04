from sqlalchemy.orm import Session
from app.models.reminder import Reminder
from app.schemas.reminder import ReminderCreate, ReminderUpdate
from uuid import UUID

def get_reminders(db: Session, user_id: UUID, skip: int = 0, limit: int = 100):
    return db.query(Reminder).filter(Reminder.user_id == user_id).offset(skip).limit(limit).all()

def get_reminder(db: Session, reminder_id: UUID, user_id: UUID):
    return db.query(Reminder).filter(Reminder.id == reminder_id, Reminder.user_id == user_id).first()

def create_reminder(db: Session, reminder: ReminderCreate, user_id: UUID):
    db_reminder = Reminder(**reminder.model_dump(), user_id=user_id)
    db.add(db_reminder)
    db.commit()
    db.refresh(db_reminder)
    return db_reminder

def update_reminder(db: Session, reminder_id: UUID, reminder_update: ReminderUpdate, user_id: UUID):
    db_reminder = get_reminder(db, reminder_id, user_id)
    if not db_reminder:
        return None
    for key, value in reminder_update.model_dump(exclude_unset=True).items():
        setattr(db_reminder, key, value)
    db.commit()
    db.refresh(db_reminder)
    return db_reminder

def delete_reminder(db: Session, reminder_id: UUID, user_id: UUID):
    db_reminder = get_reminder(db, reminder_id, user_id)
    if not db_reminder:
        return None
    db.delete(db_reminder)
    db.commit()
    return db_reminder
