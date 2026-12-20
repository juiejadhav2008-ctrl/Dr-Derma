import smtplib
import ssl
from email.message import EmailMessage
from app.config import SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD, SMTP_FROM

SMTP_TIMEOUT_SECONDS = 15


def send_email(to: str, subject: str, body: str) -> None:
    """Sends a plain-text email over TLS. Raises OSError/SMTPException on failure."""
    msg = EmailMessage()
    msg["From"] = SMTP_FROM
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)

    context = ssl.create_default_context()
    if SMTP_PORT == 465:
        server = smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=SMTP_TIMEOUT_SECONDS, context=context)
    else:
        server = smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=SMTP_TIMEOUT_SECONDS)
    with server:
        if SMTP_PORT != 465:
            server.starttls(context=context)
        if SMTP_USERNAME:
            server.login(SMTP_USERNAME, SMTP_PASSWORD)
        server.send_message(msg)


def send_password_reset(to: str, code: str, ttl_minutes: int) -> None:
    send_email(
        to,
        "Your Dr.Derma password reset code",
        f"Use this code to reset your Dr.Derma password:\n\n{code}\n\n"
        f"It expires in {ttl_minutes} minutes and works once. "
        "If you did not ask for this, you can ignore this email.\n",
    )
