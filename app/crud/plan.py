from sqlalchemy.orm import Session
from app.models.plan import Plan, Task
from app.schemas.plan import PlanCreate, PlanUpdate, TaskCreate, TaskUpdate
from uuid import UUID

def get_plans(db: Session, skip: int = 0, limit: int = 100):
    return db.query(Plan).order_index if hasattr(Plan, 'order_index') else db.query(Plan).offset(skip).limit(limit).all()

def get_plan(db: Session, plan_id: UUID):
    return db.query(Plan).filter(Plan.id == plan_id).first()

def create_plan(db: Session, plan: PlanCreate):
    db_plan = Plan(**plan.model_dump())
    db.add(db_plan)
    db.commit()
    db.refresh(db_plan)
    return db_plan

def update_plan(db: Session, plan_id: UUID, plan_update: PlanUpdate):
    db_plan = get_plan(db, plan_id)
    if not db_plan:
        return None
    for key, value in plan_update.model_dump(exclude_unset=True).items():
        setattr(db_plan, key, value)
    db.commit()
    db.refresh(db_plan)
    return db_plan

def delete_plan(db: Session, plan_id: UUID):
    db_plan = get_plan(db, plan_id)
    if not db_plan:
        return None
    db.delete(db_plan)
    db.commit()
    return db_plan

# Tasks operations
def get_task(db: Session, task_id: UUID):
    return db.query(Task).filter(Task.id == task_id).first()

def create_plan_task(db: Session, task: TaskCreate, plan_id: UUID):
    db_task = Task(**task.model_dump(), plan_id=plan_id)
    db.add(db_task)
    db.commit()
    db.refresh(db_task)
    return db_task

def update_task(db: Session, task_id: UUID, task_update: TaskUpdate):
    db_task = get_task(db, task_id)
    if not db_task:
        return None
    for key, value in task_update.model_dump(exclude_unset=True).items():
        setattr(db_task, key, value)
    db.commit()
    db.refresh(db_task)
    return db_task

def delete_task(db: Session, task_id: UUID):
    db_task = get_task(db, task_id)
    if not db_task:
        return None
    db.delete(db_task)
    db.commit()
    return db_task
