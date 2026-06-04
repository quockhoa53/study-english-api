import bcrypt
import hashlib
import secrets
from datetime import datetime, timedelta
from typing import Any, Dict, Optional

from jose import JWTError, jwt

from app.config import settings

# ─────────────────────────────────────────────
#  bcrypt password hashing (direct — avoids passlib compat issues)
# ─────────────────────────────────────────────
_BCRYPT_ROUNDS = 12  # cost factor


def hash_password(plain_password: str) -> str:
    """Hash plain text password using bcrypt (cost=12)."""
    password_bytes = plain_password.encode("utf-8")
    salt = bcrypt.gensalt(rounds=_BCRYPT_ROUNDS)
    return bcrypt.hashpw(password_bytes, salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verify plain text against bcrypt hash.
    bcrypt.checkpw is timing-safe by design.
    """
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            hashed_password.encode("utf-8"),
        )
    except Exception:
        return False


# ─────────────────────────────────────────────
#  JWT tokens
# ─────────────────────────────────────────────
def create_access_token(
    data: Dict[str, Any],
    expires_delta: Optional[timedelta] = None,
) -> str:
    """
    Create a short-lived JWT access token.
    Payload includes: sub (user_id), type=access, exp.
    """
    to_encode = data.copy()
    expire = datetime.utcnow() + (
        expires_delta or timedelta(minutes=settings.access_token_expire_minutes)
    )
    to_encode.update({"exp": expire, "type": "access"})
    return jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)


def create_refresh_token(
    data: Dict[str, Any],
    expires_delta: Optional[timedelta] = None,
) -> str:
    """
    Create a long-lived JWT refresh token.
    Payload includes: sub (user_id), type=refresh, jti (unique id), exp.
    The raw token string will be hashed before storage.
    """
    to_encode = data.copy()
    expire = datetime.utcnow() + (
        expires_delta or timedelta(days=settings.refresh_token_expire_days)
    )
    # jti = unique identifier to allow targeted revocation
    jti = secrets.token_hex(16)
    to_encode.update({"exp": expire, "type": "refresh", "jti": jti})
    return jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)


def decode_token(token: str) -> Dict[str, Any]:
    """
    Decode and verify a JWT token.
    Raises JWTError on invalid/expired token.
    """
    return jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])


# ─────────────────────────────────────────────
#  Secure random token helpers
# ─────────────────────────────────────────────
def generate_reset_token() -> str:
    """
    Generate a cryptographically secure URL-safe token for password reset.
    Returns the RAW token (sent to user via email).
    Store only the hash in DB.
    """
    return secrets.token_urlsafe(32)


def hash_token(raw_token: str) -> str:
    """
    SHA-256 hash of a raw token for safe DB storage.
    Never store raw tokens in the database.
    """
    return hashlib.sha256(raw_token.encode()).hexdigest()


def get_reset_token_expiry() -> datetime:
    """Return UTC expiry datetime for a password reset token."""
    return datetime.utcnow() + timedelta(
        minutes=settings.reset_password_token_expire_minutes
    )


def get_refresh_token_expiry() -> datetime:
    """Return UTC expiry datetime for a refresh token."""
    return datetime.utcnow() + timedelta(days=settings.refresh_token_expire_days)
