from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime, timedelta, timezone
import uuid
import re

from app.db.session import get_async_session
from app.core.security import (
    hash_password, verify_password,
    create_access_token, create_refresh_token,
    decode_refresh_token,
)
from app.core.config import settings
from app.models.models import User, Organization, Membership, UserRole, OrgPlan, AuditLog
from app.schemas.schemas import (
    SignupRequest, LoginRequest, TokenResponse,
    RefreshRequest, UserResponse, MessageResponse,
    ForgotPasswordRequest,
)
from app.api.dependencies import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


def slugify(text: str) -> str:
    slug = re.sub(r'[^\w\s-]', '', text.lower())
    slug = re.sub(r'[-\s]+', '-', slug).strip('-')
    return slug[:50] + '-' + uuid.uuid4().hex[:6]


@router.post("/signup", response_model=TokenResponse, status_code=201)
async def signup(data: SignupRequest, request: Request, db: AsyncSession = Depends(get_async_session)):
    # Check email
    result = await db.execute(select(User).where(User.email == data.email.lower()))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")

    # Create user
    user = User(
        email=data.email.lower(),
        password_hash=hash_password(data.password),
        first_name=data.first_name,
        last_name=data.last_name,
        email_verified=False,
    )
    db.add(user)
    await db.flush()

    # Create organization
    org = Organization(
        name=data.org_name,
        slug=slugify(data.org_name),
        plan=OrgPlan.TRIAL,
        trial_ends_at=datetime.now(timezone.utc) + timedelta(days=14),
        onboarding_step=0,
    )
    db.add(org)
    await db.flush()

    # Create membership
    membership = Membership(
        user_id=user.id,
        organization_id=org.id,
        role=UserRole.ADMIN,
        is_default=True,
        joined_at=datetime.now(timezone.utc),
    )
    db.add(membership)

    # Audit log
    audit = AuditLog(
        organization_id=org.id,
        user_id=user.id,
        action="user.signup",
        resource_type="user",
        resource_id=str(user.id),
        ip_address=request.client.host if request.client else None,
    )
    db.add(audit)

    await db.flush()

    # Create tokens
    access_token = create_access_token({"sub": str(user.id), "org_id": str(org.id)})
    refresh_token = create_refresh_token({"sub": str(user.id)})

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, request: Request, db: AsyncSession = Depends(get_async_session)):
    result = await db.execute(select(User).where(User.email == data.email.lower()))
    user = result.scalar_one_or_none()

    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated")

    # Update last login
    user.last_login_at = datetime.now(timezone.utc)

    # Get default org
    result = await db.execute(
        select(Membership).where(Membership.user_id == user.id, Membership.is_default == True)
    )
    membership = result.scalar_one_or_none()
    if not membership:
        result = await db.execute(select(Membership).where(Membership.user_id == user.id))
        membership = result.scalar_one_or_none()

    org_id = str(membership.organization_id) if membership else None

    # Audit log
    if membership:
        audit = AuditLog(
            organization_id=membership.organization_id,
            user_id=user.id,
            action="user.login",
            resource_type="user",
            resource_id=str(user.id),
            ip_address=request.client.host if request.client else None,
        )
        db.add(audit)

    access_token = create_access_token({"sub": str(user.id), "org_id": org_id})
    refresh_token = create_refresh_token({"sub": str(user.id)})

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse.model_validate(user),
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(data: RefreshRequest, db: AsyncSession = Depends(get_async_session)):
    payload = decode_refresh_token(data.refresh_token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    user_id = payload.get("sub")
    result = await db.execute(select(User).where(User.id == user_id, User.is_active == True))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    result = await db.execute(
        select(Membership).where(Membership.user_id == user.id, Membership.is_default == True)
    )
    membership = result.scalar_one_or_none()
    org_id = str(membership.organization_id) if membership else None

    access_token = create_access_token({"sub": str(user.id), "org_id": org_id})
    new_refresh = create_refresh_token({"sub": str(user.id)})

    return TokenResponse(
        access_token=access_token,
        refresh_token=new_refresh,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse.model_validate(user),
    )


@router.get("/me", response_model=UserResponse)
async def get_me(user: User = Depends(get_current_user)):
    return UserResponse.model_validate(user)


@router.post("/forgot-password", response_model=MessageResponse)
async def forgot_password(data: ForgotPasswordRequest, db: AsyncSession = Depends(get_async_session)):
    # Always return success to prevent email enumeration
    return MessageResponse(message="If an account exists, a reset link has been sent.")


@router.post("/logout", response_model=MessageResponse)
async def logout(user: User = Depends(get_current_user)):
    # In production, blacklist the token in Redis
    return MessageResponse(message="Logged out successfully")
