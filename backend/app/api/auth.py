
from datetime import timedelta

import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from backend.app.models.user import User
from backend.app.schemas.auth import (
    AdminUserCreate,
    TokenResponse,
    UserLogin,
    UserRegister,
    UserResponse,
)


router = APIRouter(prefix="/api/auth", tags=["Authentication"])

bearer_scheme = HTTPBearer(auto_error=False)


# --------------------------------------------------
# REQUEST SCHEMAS
# --------------------------------------------------

class ProfileUpdate(BaseModel):
    username: str | None = Field(default=None, min_length=3, max_length=50)
    email: EmailStr | None = None
    full_name: str | None = Field(default=None, max_length=150)


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


# --------------------------------------------------
# AUTHENTICATION DEPENDENCIES
# --------------------------------------------------

def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Get the currently authenticated user from a JWT."""

    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication token.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credentials is None:
        raise unauthorized

    try:
        payload = decode_access_token(credentials.credentials)
        user_id = payload.get("sub")

        if not user_id:
            raise unauthorized

        user = db.get(User, int(user_id))

    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise unauthorized

    if user is None or not user.is_active:
        raise unauthorized

    return user


def get_current_admin(
    current_user: User = Depends(get_current_user),
) -> User:
    """Allow access only to active Admin users."""

    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges are required.",
        )

    return current_user


# --------------------------------------------------
# USER CREATION
# --------------------------------------------------

def create_user_account(
    db: Session,
    username: str,
    email: str,
    password: str,
    full_name: str | None,
    role: str,
) -> User:
    """Create a user account with a securely hashed password."""

    normalized_username = username.strip()
    normalized_email = str(email).strip().lower()

    existing_user = db.scalar(
        select(User).where(
            or_(
                User.username == normalized_username,
                User.email == normalized_email,
            )
        )
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username or email is already registered.",
        )

    user = User(
        username=normalized_username,
        email=normalized_email,
        hashed_password=hash_password(password),
        full_name=full_name.strip() if full_name else None,
        role=role,
        is_active=True,
    )

    try:
        db.add(user)
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username or email is already registered.",
        )

    return user


# --------------------------------------------------
# PUBLIC REGISTRATION
# --------------------------------------------------

@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    user_data: UserRegister,
    db: Session = Depends(get_db),
):
    """Public registration always creates an Analyst account."""

    return create_user_account(
        db=db,
        username=user_data.username,
        email=str(user_data.email),
        password=user_data.password,
        full_name=user_data.full_name,
        role="analyst",
    )


# --------------------------------------------------
# LOGIN
# --------------------------------------------------

@router.post("/login", response_model=TokenResponse)
def login(
    login_data: UserLogin,
    db: Session = Depends(get_db),
):
    """Authenticate using a username or email address."""

    identifier = login_data.username_or_email.strip()

    user = db.scalar(
        select(User).where(
            or_(
                User.username == identifier,
                User.email == identifier.lower(),
            )
        )
    )

    if (
        user is None
        or not user.is_active
        or not verify_password(login_data.password, user.hashed_password)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username/email or password.",
        )

    access_token = create_access_token(
        subject=str(user.id),
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=user,
    )


# --------------------------------------------------
# MY PROFILE
# --------------------------------------------------

@router.get("/me", response_model=UserResponse)
def get_my_profile(
    current_user: User = Depends(get_current_user),
):
    """Return the profile of the authenticated user."""

    return current_user


@router.patch("/me", response_model=UserResponse)
def update_my_profile(
    profile_data: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update the authenticated user's own profile."""

    updates = profile_data.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide at least one field to update.",
        )

    if "username" in updates:
        if updates["username"] is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Username cannot be empty.",
            )

        updates["username"] = updates["username"].strip()

    if "email" in updates:
        if updates["email"] is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Email cannot be empty.",
            )

        updates["email"] = str(updates["email"]).strip().lower()

    if "full_name" in updates and updates["full_name"] is not None:
        updates["full_name"] = updates["full_name"].strip() or None

    if any(
        key in updates and value is not None
        for key, value in updates.items()
        if key in ("username", "email")
    ):
        duplicate = db.scalar(
            select(User).where(
                User.id != current_user.id,
                or_(
                    User.username == updates.get("username", current_user.username),
                    User.email == updates.get("email", current_user.email),
                ),
            )
        )

        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Username or email is already in use.",
            )

    for field, value in updates.items():
        setattr(current_user, field, value)

    try:
        db.commit()
        db.refresh(current_user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username or email is already in use.",
        )

    return current_user


# --------------------------------------------------
# CHANGE PASSWORD
# --------------------------------------------------

@router.post("/change-password")
def change_password(
    password_data: PasswordChange,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Change password after verifying the existing password."""

    if not verify_password(
        password_data.current_password,
        current_user.hashed_password,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    if verify_password(
        password_data.new_password,
        current_user.hashed_password,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from the current password.",
        )

    current_user.hashed_password = hash_password(
        password_data.new_password
    )

    db.commit()

    return {
        "message": "Password changed successfully."
    }


# --------------------------------------------------
# ADMIN USER CREATION
# --------------------------------------------------

@router.post(
    "/admin/users",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def admin_create_user(
    user_data: AdminUserCreate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Allow an Admin to create Analyst or Admin accounts."""

    return create_user_account(
        db=db,
        username=user_data.username,
        email=str(user_data.email),
        password=user_data.password,
        full_name=user_data.full_name,
        role=user_data.role,
    )
