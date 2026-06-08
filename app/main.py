import os
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base, SessionLocal
from app.models import Plan, Task, Vocabulary, Reminder, User, PasswordResetToken, RefreshToken
from app.utils.parser import parse_doc_md
from app.api import plans_router, vocab_router, reminders_router, auth_router

app = FastAPI(title="Study English & Vocabulary Manager", version="1.0.0")

# CORS middleware to allow cross-origin requests from frontend during development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Startup event to initialize DB tables and seed data
@app.on_event("startup")
def on_startup():
    # 1. Create tables
    try:
        from sqlalchemy import text
        Base.metadata.create_all(bind=engine)
        with engine.connect() as conn:
            conn.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS is_additional BOOLEAN DEFAULT FALSE;"))
            conn.execute(text("ALTER TABLE vocabularies ADD COLUMN IF NOT EXISTS topic VARCHAR(255);"))
            conn.commit()
        print("Database tables created/updated successfully.")
    except Exception as e:
        print(f"Error creating database tables: {e}")
        print("Please check your PostgreSQL credentials in the .env file.")
        # Do not block app startup if tables are already created or schema exists
    
    # 2. Seed data if empty
    db = SessionLocal()
    try:
        # Ensure default user exists for seeded data
        from app.utils.security import hash_password
        default_user = db.query(User).filter(User.email == "test@example.com").first()
        if not default_user:
            default_user = User(
                email="test@example.com",
                username="testuser",
                hashed_password=hash_password("12345678"),
                is_active=True,
                is_verified=True,
                role="admin"
            )
            db.add(default_user)
            db.commit()
            db.refresh(default_user)
            print("Default test user created: test@example.com / 12345678")

        # Check if plans exist for this user
        if db.query(Plan).filter(Plan.user_id == default_user.id).count() == 0:
            print(f"No plans found for default user. Seeding from DOC.md...")
            parsed_data = parse_doc_md("DOC.md")
            if parsed_data:
                # Create Plan
                p_meta = parsed_data["plan"]
                db_plan = Plan(
                    user_id=default_user.id,
                    title=p_meta["title"],
                    description=p_meta["description"],
                    target=p_meta["target"],
                    start_date=p_meta["start_date"]
                )
                db.add(db_plan)
                db.flush()  # Generate UUID
                
                # Create Tasks
                for task_data in parsed_data["tasks"]:
                    db_task = Task(
                        plan_id=db_plan.id,
                        title=task_data["title"],
                        description=task_data["description"],
                        time_slot=task_data["time_slot"],
                        day_number=task_data["day_number"],
                        week_number=task_data["week_number"],
                        scheduled_date=task_data["scheduled_date"],
                        status=task_data["status"],
                        order_index=task_data["order_index"]
                    )
                    db.add(db_task)
                
                # Create Vocabularies
                for vocab_data in parsed_data["vocab"]:
                    if db.query(Vocabulary).filter(Vocabulary.word == vocab_data["word"], Vocabulary.user_id == default_user.id).count() == 0:
                        db_vocab = Vocabulary(
                            user_id=default_user.id,
                            word=vocab_data["word"],
                            part_of_speech=vocab_data["part_of_speech"],
                            meaning=vocab_data["meaning"],
                            context_sentence=vocab_data["context_sentence"],
                            context_meaning=vocab_data["context_meaning"],
                            illustration_url=vocab_data["illustration_url"],
                            word_family=vocab_data["word_family"],
                            notes=vocab_data["notes"]
                        )
                        db.add(db_vocab)
                
                # Create default Reminders
                db_reminder = Reminder(
                    user_id=default_user.id,
                    title="Giờ học TOEIC cố định (Part 5, Reading, Listening)",
                    reminder_time="21:00",
                    days_of_week="1,2,3,4,5,6,7",
                    is_active=True
                )
                db.add(db_reminder)
                
                db.commit()
                print("Seeding from DOC.md completed successfully!")
            else:
                print("Could not find or parse DOC.md. Skipping seed.")
    except Exception as e:
        db.rollback()
        print(f"Error during database initialization/seeding: {e}")
    finally:
        db.close()

# Include API routers under /api namespace
app.include_router(plans_router, prefix="/api")
app.include_router(vocab_router, prefix="/api")
app.include_router(reminders_router, prefix="/api")
app.include_router(auth_router, prefix="/api")

# Serve static files
# Ensure static directory exists
current_dir = os.path.dirname(os.path.abspath(__file__))
static_path = os.path.join(os.path.dirname(current_dir), "static")
if not os.path.exists(static_path):
    os.makedirs(static_path)

# Serve the static files
app.mount("/", StaticFiles(directory=static_path, html=True), name="static")
