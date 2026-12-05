
from getpass import getpass

from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from backend.app.core.database import SessionLocal
from backend.app.core.security import hash_password
from backend.app.models.user import User


def main():
    db = SessionLocal()

    try:
        existing_admin = db.scalar(
            select(User).where(User.role == "admin")
        )

        if existing_admin:
            print("An Admin account already exists.")
            print("Bootstrap cancelled.")
            return

        print("\nChurnIQ — Initial Admin Setup\n")

        username = input("Admin username: ").strip()
        email = input("Admin email: ").strip().lower()
        full_name = input("Full name: ").strip()

        if len(username) < 3 or len(username) > 50:
            print("Username must contain 3–50 characters.")
            return

        try:
            email = str(TypeAdapter(EmailStr).validate_python(email))
        except ValidationError:
            print("Please enter a valid email address.")
            return

        password = getpass("Create password (minimum 8 characters): ")
        confirm_password = getpass("Confirm password: ")

        if len(password) < 8 or len(password) > 128:
            print("Password must contain 8–128 characters.")
            return

        if password != confirm_password:
            print("Passwords do not match.")
            return

        admin = User(
            username=username,
            email=email,
            full_name=full_name or None,
            hashed_password=hash_password(password),
            role="admin",
            is_active=True,
        )

        db.add(admin)
        db.commit()

        print("\nAdmin account created successfully.")
        print(f"Username: {admin.username}")
        print(f"Role: {admin.role}")

    except IntegrityError:
        db.rollback()
        print("Username or email already exists.")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    main()
