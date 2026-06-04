from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID
from app.database import get_db
from app import schemas, crud

router = APIRouter(prefix="/plans", tags=["plans"])

@router.get("/", response_model=List[schemas.PlanResponse])
def read_plans(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_plans(db, skip=skip, limit=limit)

@router.get("/{plan_id}", response_model=schemas.PlanResponse)
def read_plan(plan_id: UUID, db: Session = Depends(get_db)):
    db_plan = crud.get_plan(db, plan_id)
    if not db_plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    # Sort tasks by order_index / day_number
    db_plan.tasks.sort(key=lambda x: (x.week_number or 0, x.day_number or 0, x.order_index or 0))
    return db_plan

@router.post("/", response_model=schemas.PlanResponse)
def create_plan(plan: schemas.PlanCreate, db: Session = Depends(get_db)):
    return crud.create_plan(db, plan)

@router.put("/{plan_id}", response_model=schemas.PlanResponse)
def update_plan(plan_id: UUID, plan_update: schemas.PlanUpdate, db: Session = Depends(get_db)):
    db_plan = crud.update_plan(db, plan_id, plan_update)
    if not db_plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    return db_plan

@router.delete("/{plan_id}")
def delete_plan(plan_id: UUID, db: Session = Depends(get_db)):
    db_plan = crud.delete_plan(db, plan_id)
    if not db_plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    return {"status": "success", "message": "Plan deleted"}

# Task endpoints
@router.post("/{plan_id}/tasks", response_model=schemas.TaskResponse)
def create_task_for_plan(plan_id: UUID, task: schemas.TaskCreate, db: Session = Depends(get_db)):
    db_plan = crud.get_plan(db, plan_id)
    if not db_plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    return crud.create_plan_task(db, task, plan_id)

@router.put("/tasks/{task_id}", response_model=schemas.TaskResponse)
def update_task(task_id: UUID, task_update: schemas.TaskUpdate, db: Session = Depends(get_db)):
    db_task = crud.update_task(db, task_id, task_update)
    if not db_task:
        raise HTTPException(status_code=404, detail="Task not found")
    return db_task

@router.delete("/tasks/{task_id}")
def delete_task(task_id: UUID, db: Session = Depends(get_db)):
    db_task = crud.delete_task(db, task_id)
    if not db_task:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"status": "success", "message": "Task deleted"}
