from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config import settings

# Create engine for PostgreSQL connection
engine = create_engine(settings.database_url)

# Session maker for DB operations
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base class for SQLAlchemy Models
Base = declarative_base()

# DB Dependency injection
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
