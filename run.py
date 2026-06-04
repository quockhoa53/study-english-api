import uvicorn
import psycopg2
from urllib.parse import urlparse
from app.config import settings

def ensure_database_exists():
    db_url = settings.database_url
    parsed = urlparse(db_url)
    
    dbname = parsed.path.lstrip('/')
    user = parsed.username
    password = parsed.password
    host = parsed.hostname
    port = parsed.port or 5432
    
    try:
        conn = psycopg2.connect(
            dbname=dbname,
            user=user,
            password=password,
            host=host,
            port=port
        )
        conn.close()
        print(f"-> Successfully connected to database '{dbname}'.")
        return True
    except psycopg2.OperationalError as e:
        err_msg = str(e)
        if "does not exist" in err_msg or "khong ton tai" in err_msg:
            print(f"-> Database '{dbname}' does not exist. Trying to create database...")
            try:
                conn = psycopg2.connect(
                    dbname='postgres',
                    user=user,
                    password=password,
                    host=host,
                    port=port
                )
                conn.autocommit = True
                cursor = conn.cursor()
                cursor.execute(f'CREATE DATABASE "{dbname}"')
                cursor.close()
                conn.close()
                print(f"-> Database '{dbname}' created successfully!")
                return True
            except Exception as create_err:
                print(f"-> Error creating database '{dbname}': {create_err}")
                print("   Please create database manually or check credentials in .env")
                return False
        else:
            print(f"-> Connection error: {e}")
            print("\nPLEASE VERIFY:")
            print("1. Is your local PostgreSQL server running?")
            print("2. Are credentials in .env correct?")
            print("   Current connection string: database_url =", db_url)
            return False

if __name__ == "__main__":
    print("=========================================================")
    print(" Checking local PostgreSQL database connection...")
    print("=========================================================")
    
    db_ok = ensure_database_exists()
    
    if db_ok:
        print("\n=========================================================")
        print(f" Starting server at: http://{settings.host}:{settings.port}")
        print(" Seeding data automatically if DB is empty.")
        print("=========================================================")
        uvicorn.run("app.main:app", host=settings.host, port=settings.port, reload=True)
    else:
        print("\n[ERROR] Database connection failed. Please update .env and try again.")
