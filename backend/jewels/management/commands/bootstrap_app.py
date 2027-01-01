import os
import secrets

from django.contrib.auth import get_user_model, password_validation
from django.core.management import BaseCommand, CommandError, call_command
from django.core.exceptions import ValidationError

from jewels.models import PricingSettings


class Command(BaseCommand):
    help = "Create initial app data and an administrator when they are missing."

    def handle(self, *args, **options):
        self.ensure_admin_user()
        PricingSettings.load()
        call_command("seed_demo_catalog", stdout=self.stdout, stderr=self.stderr)

        self.stdout.write("Frontend: http://localhost:3001/")
        self.stdout.write("Admin panel: http://localhost:8010/admin/")

    def ensure_admin_user(self):
        user_model = get_user_model()
        admin_username = os.environ.get("DJANGO_ADMIN_USERNAME", "admin").strip() or "admin"
        admin_email = os.environ.get("DJANGO_ADMIN_EMAIL", "admin@jiya.com").strip().lower()

        existing_admin = user_model.objects.filter(is_superuser=True).order_by("pk").first()
        if existing_admin:
            self.stdout.write("Existing administrator preserved; password unchanged.")
            self.stdout.write(f"Login ID: {existing_admin.get_username()}")
            self.stdout.write(f"Email: {existing_admin.email}")
            return

        existing_user = user_model.objects.filter(username=admin_username).first()
        if existing_user:
            raise CommandError(
                f"Cannot create the initial administrator: username "
                f"{admin_username!r} is already used by a non-staff account."
            )
        if user_model.objects.filter(email__iexact=admin_email).exists():
            raise CommandError(
                f"Cannot create the initial administrator: email {admin_email!r} "
                "is already in use."
            )

        password = os.environ.get("DJANGO_ADMIN_PASSWORD") or secrets.token_urlsafe(18)
        candidate = user_model(username=admin_username, email=admin_email)
        try:
            password_validation.validate_password(password, user=candidate)
        except ValidationError as error:
            raise CommandError(
                "DJANGO_ADMIN_PASSWORD does not meet the configured password requirements."
            ) from error

        user_model.objects.create_superuser(
            username=admin_username,
            email=admin_email,
            password=password,
        )
        self.stdout.write(self.style.SUCCESS("Initial administrator created."))
        self.stdout.write(f"Login ID: {admin_username}")
        self.stdout.write(f"Email: {admin_email}")
        self.stdout.write(f"Password: {password}")
