from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime, timezone

from database import get_db, Session, User, Attendance
from models.schemas import AttendanceMark
from middleware.auth import require_role
from middleware.location import haversine_distance
import os

router = APIRouter(prefix="/attendance", tags=["Attendance"])

CAMPUS_LAT = float(os.getenv("CAMPUS_LAT", 28.6139))
CAMPUS_LNG = float(os.getenv("CAMPUS_LNG", 77.2090))
CAMPUS_RADIUS = float(os.getenv("CAMPUS_RADIUS_METERS", 500))


# ── Student: scan QR and mark attendance ─────────────────────────────────────
@router.post("/mark")
async def mark_attendance(payload: AttendanceMark, db: AsyncSession = Depends(get_db), user=Depends(require_role("student"))):
    now = datetime.now(timezone.utc)

    # 1. Location check
    dist = haversine_distance(payload.latitude, payload.longitude, CAMPUS_LAT, CAMPUS_LNG)
    if dist > CAMPUS_RADIUS:
        raise HTTPException(403, f"You are {dist:.0f}m away from campus. Must be within {CAMPUS_RADIUS:.0f}m")

    # 2. Find valid session by QR token
    session = await db.scalar(select(Session).where(Session.qr_token == payload.qr_token))
    if not session:
        raise HTTPException(404, "Invalid QR code")

    expires_at = session.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if now > expires_at:
        raise HTTPException(410, "QR code has expired")

    # 3. Prevent duplicate
    if await db.scalar(select(Attendance).where(Attendance.session_id == session.id, Attendance.student_id == int(user["user_id"]))):
        raise HTTPException(409, "Attendance already marked")

    # 4. Fetch student
    student = await db.get(User, int(user["user_id"]))

    # 5. Record
    db.add(Attendance(
        session_id=session.id,
        student_id=int(user["user_id"]),
        student_name=user["name"],
        roll_number=student.roll_number if student else None,
        subject=session.subject,
        teacher_id=session.teacher_id,
        method="qr",
    ))
    await db.commit()
    return {"message": "Attendance marked successfully", "subject": session.subject}


# ── Student: view own attendance ──────────────────────────────────────────────
@router.get("/my")
async def my_attendance(db: AsyncSession = Depends(get_db), user=Depends(require_role("student"))):
    result = await db.execute(
        select(Attendance).where(Attendance.student_id == int(user["user_id"])).order_by(Attendance.timestamp.desc())
    )
    records = result.scalars().all()
    stats: dict = {}
    out = []
    for r in records:
        stats[r.subject] = stats.get(r.subject, 0) + 1
        out.append({"id": r.id, "subject": r.subject, "method": r.method, "timestamp": r.timestamp})
    return {"records": out, "stats": stats}


# ── Admin/Teacher: full report ────────────────────────────────────────────────
@router.get("/report")
async def full_report(subject: str = None, db: AsyncSession = Depends(get_db), user=Depends(require_role("admin", "teacher"))):
    query = select(Attendance)
    if user["role"] == "teacher":
        query = query.where(Attendance.teacher_id == int(user["user_id"]))
    if subject:
        query = query.where(Attendance.subject == subject)
    result = await db.execute(query.order_by(Attendance.timestamp.desc()))
    records = result.scalars().all()
    return [{"id": r.id, "student_name": r.student_name, "roll_number": r.roll_number, "subject": r.subject, "method": r.method, "timestamp": r.timestamp} for r in records]
