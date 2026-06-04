from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.orm import Session

from app.database import get_db
from app.api.deps import get_current_active_user
from app.models.user import User
from app.schemas.auth import (
    UserRegisterRequest,
    UserLoginRequest,
    TokenResponse,
    AccessTokenResponse,
    RefreshTokenRequest,
    LogoutRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    ChangePasswordRequest,
    UserResponse,
    MessageResponse,
)
from app.crud.user import (
    get_user_by_email,
    get_user_by_username,
    create_user,
    update_user_password,
    update_last_login,
    create_password_reset_token,
    get_valid_reset_token,
    mark_reset_token_used,
    invalidate_all_reset_tokens,
    create_refresh_token,
    get_refresh_token,
    revoke_refresh_token,
    revoke_all_user_refresh_tokens,
)
from app.utils.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token as jwt_create_refresh_token,
    decode_token,
    generate_reset_token,
    hash_token,
)
from app.utils.email import send_reset_password_email
from jose import JWTError

router = APIRouter(prefix="/auth", tags=["Authentication"])


# ─────────────────────────────────────────────
#  Helper: issue both tokens
# ─────────────────────────────────────────────
def _issue_tokens(db: Session, user: User) -> TokenResponse:
    """Create access + refresh tokens and persist refresh token hash."""
    access_token = create_access_token(data={"sub": str(user.id)})
    raw_refresh = jwt_create_refresh_token(data={"sub": str(user.id)})
    token_hash = hash_token(raw_refresh)
    create_refresh_token(db, user, token_hash)
    return TokenResponse(access_token=access_token, refresh_token=raw_refresh)


# ─────────────────────────────────────────────
#  POST /api/auth/register
# ─────────────────────────────────────────────
@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Đăng ký tài khoản mới",
)
def register(data: UserRegisterRequest, db: Session = Depends(get_db)):
    """
    Tạo tài khoản mới.

    - Email phải hợp lệ và chưa được dùng.
    - Username phải duy nhất, 3-50 ký tự, chỉ chứa chữ/số/gạch dưới.
    - Mật khẩu: tối thiểu 8 ký tự, có chữ hoa, chữ thường, và số.
    """
    # Check duplicate email (case-insensitive)
    if get_user_by_email(db, data.email.lower()):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email này đã được đăng ký.",
        )
    # Check duplicate username
    if get_user_by_username(db, data.username):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username này đã tồn tại.",
        )

    user = create_user(db, data)
    return user


# ─────────────────────────────────────────────
#  POST /api/auth/login
# ─────────────────────────────────────────────
@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Đăng nhập",
)
def login(data: UserLoginRequest, db: Session = Depends(get_db)):
    """
    Đăng nhập bằng email + mật khẩu.

    Trả về access_token (30 phút) và refresh_token (7 ngày).
    Dùng access_token trong header: `Authorization: Bearer <token>`
    """
    user = get_user_by_email(db, data.email.lower())

    # Use verify_password (timing-safe bcrypt comparison) — prevents timing attacks
    if not user or not verify_password(data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email hoặc mật khẩu không đúng.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản đã bị vô hiệu hóa.",
        )

    update_last_login(db, user)
    return _issue_tokens(db, user)


# ─────────────────────────────────────────────
#  GET /api/auth/me
# ─────────────────────────────────────────────
@router.get(
    "/me",
    response_model=UserResponse,
    summary="Thông tin người dùng hiện tại",
)
def get_me(current_user: User = Depends(get_current_active_user)):
    """Trả về thông tin của người dùng đang đăng nhập (không có password)."""
    return current_user


# ─────────────────────────────────────────────
#  POST /api/auth/refresh
# ─────────────────────────────────────────────
@router.post(
    "/refresh",
    response_model=AccessTokenResponse,
    summary="Làm mới access token",
)
def refresh_token(data: RefreshTokenRequest, db: Session = Depends(get_db)):
    """
    Dùng refresh token để lấy access token mới.

    Refresh token cũ vẫn còn hiệu lực (không xoay vòng) trừ khi logout.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Refresh token không hợp lệ hoặc đã hết hạn.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = decode_token(data.refresh_token)
        if payload.get("type") != "refresh":
            raise credentials_exception
        user_id = payload.get("sub")
        if not user_id:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    # Verify token exists in DB and is not revoked
    token_hash = hash_token(data.refresh_token)
    token_obj = get_refresh_token(db, token_hash)
    if not token_obj:
        raise credentials_exception

    new_access_token = create_access_token(data={"sub": user_id})
    return AccessTokenResponse(access_token=new_access_token)


# ─────────────────────────────────────────────
#  POST /api/auth/logout
# ─────────────────────────────────────────────
@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Đăng xuất",
)
def logout(data: LogoutRequest, db: Session = Depends(get_db)):
    """
    Đăng xuất bằng cách revoke refresh token.

    Access token ngắn hạn (30 phút) sẽ tự hết hạn.
    """
    token_hash = hash_token(data.refresh_token)
    token_obj = get_refresh_token(db, token_hash)
    if token_obj:
        revoke_refresh_token(db, token_obj)
    # Always return success to prevent token enumeration
    return MessageResponse(message="Đăng xuất thành công.")


# ─────────────────────────────────────────────
#  POST /api/auth/forgot-password
# ─────────────────────────────────────────────
@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    summary="Quên mật khẩu — gửi email đặt lại",
)
def forgot_password(
    data: ForgotPasswordRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    """
    Gửi link đặt lại mật khẩu qua email.

    **Lưu ý bảo mật**: Luôn trả về cùng một thông báo dù email có tồn tại hay không
    để tránh email enumeration attack.
    """
    GENERIC_MSG = MessageResponse(
        message="Nếu email tồn tại trong hệ thống, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu."
    )

    user = get_user_by_email(db, data.email.lower())
    if not user or not user.is_active:
        # Do NOT reveal whether email exists
        return GENERIC_MSG

    # Invalidate old tokens, then create new one
    invalidate_all_reset_tokens(db, user)
    raw_token = generate_reset_token()
    token_hash = hash_token(raw_token)
    create_password_reset_token(db, user, token_hash)

    # Send email in background so the response isn't delayed
    background_tasks.add_task(
        send_reset_password_email,
        to_email=user.email,
        username=user.username,
        raw_token=raw_token,
    )

    return GENERIC_MSG


# ─────────────────────────────────────────────
#  POST /api/auth/reset-password
# ─────────────────────────────────────────────
@router.post(
    "/reset-password",
    response_model=MessageResponse,
    summary="Đặt lại mật khẩu bằng token",
)
def reset_password(data: ResetPasswordRequest, db: Session = Depends(get_db)):
    """
    Đặt lại mật khẩu dùng token nhận qua email.

    Token chỉ dùng được một lần và hết hạn sau 15 phút.
    Sau khi đặt lại, tất cả refresh tokens hiện tại sẽ bị revoke.
    """
    token_hash = hash_token(data.token)
    token_obj = get_valid_reset_token(db, token_hash)

    if not token_obj:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Token không hợp lệ hoặc đã hết hạn.",
        )

    user = token_obj.user
    new_hashed = hash_password(data.new_password)
    update_user_password(db, user, new_hashed)
    mark_reset_token_used(db, token_obj)

    # Revoke all existing refresh tokens — force re-login on all devices
    revoke_all_user_refresh_tokens(db, user)

    return MessageResponse(message="Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.")


# ─────────────────────────────────────────────
#  PUT /api/auth/change-password
# ─────────────────────────────────────────────
@router.put(
    "/change-password",
    response_model=MessageResponse,
    summary="Đổi mật khẩu (đã đăng nhập)",
)
def change_password(
    data: ChangePasswordRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Đổi mật khẩu khi đã đăng nhập.

    Yêu cầu mật khẩu hiện tại đúng. Sau khi đổi, tất cả refresh
    tokens trên các thiết bị khác sẽ bị revoke.
    """
    if not verify_password(data.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mật khẩu hiện tại không đúng.",
        )

    if data.current_password == data.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mật khẩu mới phải khác mật khẩu cũ.",
        )

    new_hashed = hash_password(data.new_password)
    update_user_password(db, current_user, new_hashed)

    # Revoke all refresh tokens — forces re-login on all devices
    revoke_all_user_refresh_tokens(db, current_user)

    return MessageResponse(
        message="Đổi mật khẩu thành công. Vui lòng đăng nhập lại trên tất cả thiết bị."
    )
