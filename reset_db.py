from app.database import engine, Base
import app.models  # Import to register all models

print("Dropping all tables...")
Base.metadata.drop_all(bind=engine)
print("All tables dropped.")
print("Restarting server will recreate them with the new schema.")
