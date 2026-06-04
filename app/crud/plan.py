from sqlalchemy.orm import Session
from app.models.plan import Plan, Task
from app.schemas.plan import PlanCreate, PlanUpdate, TaskCreate, TaskUpdate
from uuid import UUID

def get_plans(db: Session, user_id: UUID, skip: int = 0, limit: int = 100):
    return db.query(Plan).filter(Plan.user_id == user_id).offset(skip).limit(limit).all()

def get_plan(db: Session, plan_id: UUID, user_id: UUID):
    return db.query(Plan).filter(Plan.id == plan_id, Plan.user_id == user_id).first()

def create_plan(db: Session, plan: PlanCreate, user_id: UUID):
    db_plan = Plan(**plan.model_dump(), user_id=user_id)
    db.add(db_plan)
    db.commit()
    db.refresh(db_plan)
    return db_plan

def update_plan(db: Session, plan_id: UUID, plan_update: PlanUpdate, user_id: UUID):
    db_plan = get_plan(db, plan_id, user_id)
    if not db_plan:
        return None
    for key, value in plan_update.model_dump(exclude_unset=True).items():
        setattr(db_plan, key, value)
    db.commit()
    db.refresh(db_plan)
    return db_plan

def delete_plan(db: Session, plan_id: UUID, user_id: UUID):
    db_plan = get_plan(db, plan_id, user_id)
    if not db_plan:
        return None
    db.delete(db_plan)
    db.commit()
    return db_plan

# Tasks — scoped via plan ownership (plan already filtered by user_id)
def get_task(db: Session, task_id: UUID):
    return db.query(Task).filter(Task.id == task_id).first()

def get_task_for_user(db: Session, task_id: UUID, user_id: UUID):
    """Return task only if it belongs to a plan owned by user."""
    return (
        db.query(Task)
        .join(Plan, Task.plan_id == Plan.id)
        .filter(Task.id == task_id, Plan.user_id == user_id)
        .first()
    )

def create_plan_task(db: Session, task: TaskCreate, plan_id: UUID):
    db_task = Task(**task.model_dump(), plan_id=plan_id)
    db.add(db_task)
    db.commit()
    db.refresh(db_task)
    return db_task

def update_task(db: Session, task_id: UUID, task_update: TaskUpdate, user_id: UUID):
    db_task = get_task_for_user(db, task_id, user_id)
    if not db_task:
        return None
    for key, value in task_update.model_dump(exclude_unset=True).items():
        setattr(db_task, key, value)
    db.commit()
    db.refresh(db_task)
    return db_task

def delete_task(db: Session, task_id: UUID, user_id: UUID):
    db_task = get_task_for_user(db, task_id, user_id)
    if not db_task:
        return None
    db.delete(db_task)
    db.commit()
    return db_task
