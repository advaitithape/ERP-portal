from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db, User
from models.schemas import LoginRequest, UserCreate
from middleware.auth import hash_password, verify_password, create_access_token, require_role

router = APIRouter(prefix="/auth", tags=["Auth"])


def _out(u: User) -> dict:
    return {
        "id": u.id, "name": u.name, "email": u.email, "role": u.role,
        "roll_number": u.roll_number, "class_name": u.class_name,
        "subject": u.subject, "employee_id": u.employee_id,
    }


# ── Seed Admin ────────────────────────────────────────────────────────────────
@router.post("/seed-admin", status_code=201)
async def seed_admin(db: AsyncSession = Depends(get_db)):
    if await db.scalar(select(User).where(User.role == "admin")):
        raise HTTPException(400, "Admin already exists")
    db.add(User(name="Admin", email="admin@portal.com", password=hash_password("admin123"), role="admin"))
    await db.commit()
    return {"message": "Admin created", "email": "admin@portal.com", "password": "admin123"}


# ── Login ─────────────────────────────────────────────────────────────────────
@router.post("/login")
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    user = await db.scalar(select(User).where(User.email == payload.email))
    if not user or not verify_password(payload.password, user.password):
        raise HTTPException(401, "Invalid credentials")
    token = create_access_token({"user_id": str(user.id), "role": user.role, "name": user.name})
    return {"access_token": token, "token_type": "bearer", "role": user.role, "name": user.name}


# ── Register teacher/student (admin only) ─────────────────────────────────────
@router.post("/register", status_code=201)
async def register(payload: UserCreate, db: AsyncSession = Depends(get_db), _=Depends(require_role("admin"))):
    if await db.scalar(select(User).where(User.email == payload.email)):
        raise HTTPException(400, "Email already registered")
    first_name = payload.name.strip().split()[0].lower()
    user = User(
        name=payload.name, email=payload.email,
        password=hash_password(f"{first_name}123"),
        role=payload.role, roll_number=payload.roll_number,
        class_name=payload.class_name, subject=payload.subject,
        employee_id=payload.employee_id,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return _out(user)


# ── List users by role (admin only) ──────────────────────────────────────────
@router.get("/users")
async def list_users(role: str, db: AsyncSession = Depends(get_db), _=Depends(require_role("admin", "teacher"))):
    result = await db.execute(select(User).where(User.role == role))
    return [_out(u) for u in result.scalars().all()]


# ── Delete user (admin only) ──────────────────────────────────────────────────
@router.delete("/users/{user_id}")
async def delete_user(user_id: int, db: AsyncSession = Depends(get_db), _=Depends(require_role("admin"))):
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(404, "User not found")
    await db.delete(user)
    await db.commit()
    return {"message": "Deleted"}
