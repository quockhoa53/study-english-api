from datetime import datetime
from typing import Optional
from sqlalchemy.orm import Session

from app.models.user import User, PasswordResetToken, RefreshToken
from app.schemas.auth import UserRegisterRequest
from app.utils.security import hash_password, get_reset_token_expiry, get_refresh_token_expiry


# ─────────────────────────────────────────────
#  User CRUD
# ─────────────────────────────────────────────

def get_user_by_email(db: Session, email: str) -> Optional[User]:
    """
    Lookup user by email using ORM (parameterized query — SQL injection safe).
    """
    return db.query(User).filter(User.email == email).first()


def get_user_by_id(db: Session, user_id: str) -> Optional[User]:
    """Lookup user by UUID primary key."""
    return db.query(User).filter(User.id == user_id).first()


def get_user_by_username(db: Session, username: str) -> Optional[User]:
    """Lookup user by username."""
    return db.query(User).filter(User.username == username).first()


def create_user(db: Session, data: UserRegisterRequest) -> User:
    """
    Create a new user. Password is hashed before storage — never stored in plain text.
    """
    user = User(
        email=data.email.lower().strip(),  # normalize email
        username=data.username.strip(),
        hashed_password=hash_password(data.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def update_user_password(db: Session, user: User, new_hashed_password: str) -> User:
    """Update hashed password for the given user."""
    user.hashed_password = new_hashed_password
    user.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(user)
    return user


def update_last_login(db: Session, user: User) -> None:
    """Record the timestamp of the last successful login."""
    user.last_login = datetime.utcnow()
    db.commit()


# ─────────────────────────────────────────────
#  Password Reset Token CRUD
# ─────────────────────────────────────────────

def create_password_reset_token(db: Session, user: User, token_hash: str) -> PasswordResetToken:
    """
    Store a SHA256-hashed reset token. 
    Multiple valid tokens per user are allowed; only the latest link works
    because old ones are invalidated first (call invalidate_all_reset_tokens before this).
    """
    prt = PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=get_reset_token_expiry(),
    )
    db.add(prt)
    db.commit()
    db.refresh(prt)
    return prt


def get_valid_reset_token(db: Session, token_hash: str) -> Optional[PasswordResetToken]:
    """
    Fetch a reset token that:
    - matches the hash
    - has not been used
    - has not expired
    ORM ensures parameterized query (SQL injection safe).
    """
    now = datetime.utcnow()
    return (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.token_hash == token_hash,
            PasswordResetToken.is_used == False,
            PasswordResetToken.expires_at > now,
        )
        .first()
    )


def mark_reset_token_used(db: Session, token_obj: PasswordResetToken) -> None:
    """Mark a reset token as used (one-time-use enforcement)."""
    token_obj.is_used = True
    db.commit()


def invalidate_all_reset_tokens(db: Session, user: User) -> None:
    """Invalidate all existing unused reset tokens for a user before issuing a new one."""
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.is_used == False,
    ).update({"is_used": True})
    db.commit()


# ─────────────────────────────────────────────
#  Refresh Token CRUD
# ─────────────────────────────────────────────

def create_refresh_token(db: Session, user: User, token_hash: str) -> RefreshToken:
    """Store a SHA256-hashed refresh token."""
    rt = RefreshToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=get_refresh_token_expiry(),
    )
    db.add(rt)
    db.commit()
    db.refresh(rt)
    return rt


def get_refresh_token(db: Session, token_hash: str) -> Optional[RefreshToken]:
    """
    Fetch a refresh token that is not revoked and not expired.
    """
    now = datetime.utcnow()
    return (
        db.query(RefreshToken)
        .filter(
            RefreshToken.token_hash == token_hash,
            RefreshToken.revoked == False,
            RefreshToken.expires_at > now,
        )
        .first()
    )


def revoke_refresh_token(db: Session, token_obj: RefreshToken) -> None:
    """Revoke a single refresh token (logout)."""
    token_obj.revoked = True
    db.commit()


def revoke_all_user_refresh_tokens(db: Session, user: User) -> None:
    """Revoke ALL refresh tokens for a user (e.g., after password change)."""
    db.query(RefreshToken).filter(
        RefreshToken.user_id == user.id,
        RefreshToken.revoked == False,
    ).update({"revoked": True})
    db.commit()
