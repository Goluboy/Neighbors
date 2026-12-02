"""Email adapters for authentication codes."""

import smtplib
from email.message import EmailMessage

from app.core.exceptions import EmailDeliveryError
from app.domain.ports.repositories import EmailSenderPort


class ConsoleEmailSender(EmailSenderPort):
    """Writes verification emails to stdout for local development."""

    def send(self, email: str, text: str) -> None:
        print(f"[stub-email] -> {email}: {text}")


class SmtpEmailSender(EmailSenderPort):
    def __init__(
        self,
        *,
        host: str,
        port: int,
        username: str | None,
        password: str | None,
        from_address: str,
    ):
        self.host = host
        self.port = port
        self.username = username
        self.password = password
        self.from_address = from_address

    def send(self, email: str, text: str) -> None:
        message = EmailMessage()
        message["Subject"] = "Neighbors verification code"
        message["From"] = self.from_address
        message["To"] = email
        message.set_content(text)
        try:
            with smtplib.SMTP(self.host, self.port, timeout=10) as smtp:
                smtp.starttls()
                if self.username and self.password:
                    smtp.login(self.username, self.password)
                smtp.send_message(message)
        except (OSError, smtplib.SMTPException) as exc:
            raise EmailDeliveryError("Не удалось отправить письмо с кодом") from exc
