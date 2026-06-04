from app.api.plans import router as plans_router
from app.api.vocab import router as vocab_router
from app.api.reminders import router as reminders_router
from app.api.auth import router as auth_router

__all__ = ["plans_router", "vocab_router", "reminders_router", "auth_router"]
