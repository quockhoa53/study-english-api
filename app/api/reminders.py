from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID
from app.database import get_db
from app import schemas, crud

router = APIRouter(prefix="/reminders", tags=["reminders"])

@router.get("/", response_model=List[schemas.ReminderResponse])
def read_reminders(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_reminders(db, skip=skip, limit=limit)

@router.post("/", response_model=schemas.ReminderResponse)
def create_reminder(reminder: schemas.ReminderCreate, db: Session = Depends(get_db)):
    return crud.create_reminder(db, reminder)

@router.put("/{reminder_id}", response_model=schemas.ReminderResponse)
def update_reminder(reminder_id: UUID, reminder_update: schemas.ReminderUpdate, db: Session = Depends(get_db)):
    db_reminder = crud.update_reminder(db, reminder_id, reminder_update)
    if not db_reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    return db_reminder

@router.delete("/{reminder_id}")
def delete_reminder(reminder_id: UUID, db: Session = Depends(get_db)):
    db_reminder = crud.delete_reminder(db, reminder_id)
    if not db_reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    return {"status": "success", "message": "Reminder deleted"}
