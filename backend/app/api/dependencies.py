from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from uuid import UUID
from typing import Optional

from app.db.session import get_async_session
from app.core.security import decode_access_token
from app.models.models import User, Membership, Organization

security = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_async_session),
) -> User:
    token = credentials.credentials
    payload = decode_access_token(token)
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token payload")

    result = await db.execute(select(User).where(User.id == user_id, User.is_active == True))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=401, detail="User not found or inactive")
    return user


async def get_current_org(
    request: Request,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> Organization:
    org_id = request.headers.get("X-Org-ID")
    if not org_id:
        # Fall back to default org
        result = await db.execute(
            select(Membership)
            .where(Membership.user_id == user.id, Membership.is_default == True)
        )
        membership = result.scalar_one_or_none()
        if not membership:
            # Get first membership
            result = await db.execute(
                select(Membership).where(Membership.user_id == user.id)
            )
            membership = result.scalar_one_or_none()
        if not membership:
            raise HTTPException(status_code=403, detail="No organization membership")
        org_id = str(membership.organization_id)

    # Verify membership
    result = await db.execute(
        select(Membership).where(
            Membership.user_id == user.id,
            Membership.organization_id == org_id,
        )
    )
    membership = result.scalar_one_or_none()
    if not membership:
        raise HTTPException(status_code=403, detail="Not a member of this organization")

    result = await db.execute(
        select(Organization).where(Organization.id == org_id, Organization.is_active == True)
    )
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    return org


async def require_admin(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
) -> User:
    result = await db.execute(
        select(Membership).where(
            Membership.user_id == user.id,
            Membership.organization_id == org.id,
        )
    )
    membership = result.scalar_one_or_none()
    if not membership or membership.role not in ("admin",):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


async def require_superadmin(
    user: User = Depends(get_current_user),
) -> User:
    if not user.is_superadmin:
        raise HTTPException(status_code=403, detail="Superadmin access required")
    return user


class OrgContext:
    def __init__(self, user: User, org: Organization, membership: Membership):
        self.user = user
        self.org = org
        self.membership = membership


async def get_org_context(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
) -> OrgContext:
    result = await db.execute(
        select(Membership).where(
            Membership.user_id == user.id,
            Membership.organization_id == org.id,
        )
    )
    membership = result.scalar_one_or_none()
    return OrgContext(user=user, org=org, membership=membership)
