import smtplib
import ssl
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from app.config import settings


def _build_reset_email_html(username: str, reset_link: str, expire_minutes: int) -> str:
    """Build HTML body for reset password email."""
    return f"""
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="UTF-8"/>
      <style>
        body {{ font-family: Arial, sans-serif; background: #f4f4f4; padding: 20px; }}
        .container {{ max-width: 520px; margin: auto; background: #fff;
                      border-radius: 8px; padding: 32px; box-shadow: 0 2px 8px rgba(0,0,0,.1); }}
        .btn {{ display: inline-block; margin: 20px 0; padding: 12px 28px;
                background: #4f46e5; color: #fff; border-radius: 6px;
                text-decoration: none; font-weight: bold; }}
        .footer {{ margin-top: 24px; font-size: 12px; color: #888; }}
        code {{ background: #f0f0f0; padding: 2px 6px; border-radius: 3px; }}
      </style>
    </head>
    <body>
      <div class="container">
        <h2>🔑 Đặt lại mật khẩu</h2>
        <p>Xin chào <strong>{username}</strong>,</p>
        <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.</p>
        <p>Nhấn nút bên dưới để đặt lại mật khẩu. Link có hiệu lực trong
           <strong>{expire_minutes} phút</strong>.</p>
        <a class="btn" href="{reset_link}">Đặt lại mật khẩu</a>
        <p>Hoặc copy link sau vào trình duyệt:</p>
        <p><code>{reset_link}</code></p>
        <div class="footer">
          Nếu bạn không yêu cầu điều này, hãy bỏ qua email này.
          Mật khẩu của bạn sẽ không thay đổi.
        </div>
      </div>
    </body>
    </html>
    """


def send_reset_password_email(to_email: str, username: str, raw_token: str) -> None:
    """
    Send a password reset email via Gmail SMTP (TLS).

    The reset link contains the raw token as a query parameter.
    Example: http://localhost:8000/reset-password?token=<raw_token>

    Raises:
        RuntimeError: if EMAIL_SENDER or EMAIL_PASSWORD is not configured.
        smtplib.SMTPException: on SMTP errors.
    """
    if not settings.email_sender or not settings.email_password:
        # Dev mode: print token to console instead of sending email
        print(
            f"\n[DEV MODE — Email not configured]\n"
            f"  Reset token for {to_email}: {raw_token}\n"
            f"  Use POST /api/auth/reset-password with this token.\n"
        )
        return

    reset_link = (
        f"{settings.frontend_url}/reset-password?token={raw_token}"
    )
    expire_minutes = settings.reset_password_token_expire_minutes
    html_body = _build_reset_email_html(username, reset_link, expire_minutes)

    msg = MIMEMultipart("alternative")
    msg["Subject"] = "Đặt lại mật khẩu — Study English"
    msg["From"] = settings.email_sender
    msg["To"] = to_email
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    context = ssl.create_default_context()
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port) as server:
        server.ehlo()
        server.starttls(context=context)
        server.login(settings.email_sender, settings.email_password)
        server.sendmail(settings.email_sender, to_email, msg.as_string())
