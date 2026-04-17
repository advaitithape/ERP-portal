from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime, timezone, timedelta
import qrcode, io, base64, secrets

from database import get_db, Session, User, Attendance
from models.schemas import SessionCreate, ManualAttendance
from middleware.auth import require_role

router = APIRouter(prefix="/sessions", tags=["Sessions"])

QR_TTL_SECONDS = 60


def _make_qr_b64(data: str) -> str:
    img = qrcode.make(data)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode()


# ── Teacher: create session + QR ─────────────────────────────────────────────
@router.post("/")
async def create_session(payload: SessionCreate, db: AsyncSession = Depends(get_db), user=Depends(require_role("teacher"))):
    teacher = await db.get(User, int(user["user_id"]))
    if not teacher:
        raise HTTPException(404, "Teacher not found")

    now = datetime.now(timezone.utc)
    qr_token = secrets.token_urlsafe(32)
    expires_at = now + timedelta(seconds=QR_TTL_SECONDS)

    session = Session(
        teacher_id=teacher.id,
        teacher_name=teacher.name,
        subject=payload.subject,
        class_name=payload.class_name,
        start_time=payload.start_time,
        end_time=payload.end_time,
        latitude=payload.latitude,
        longitude=payload.longitude,
        qr_token=qr_token,
        expires_at=expires_at,
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)

    return {
        "id": session.id,
        "subject": session.subject,
        "qr_token": qr_token,
        "qr_image_b64": _make_qr_b64(qr_token),
        "expires_at": expires_at,
    }


# ── Teacher: list own sessions ────────────────────────────────────────────────
@router.get("/my")
async def my_sessions(db: AsyncSession = Depends(get_db), user=Depends(require_role("teacher"))):
    result = await db.execute(
        select(Session).where(Session.teacher_id == int(user["user_id"])).order_by(Session.created_at.desc())
    )
    sessions = result.scalars().all()
    return [{"id": s.id, "subject": s.subject, "class_name": s.class_name, "start_time": s.start_time, "end_time": s.end_time, "created_at": s.created_at} for s in sessions]


# ── Admin: all sessions ───────────────────────────────────────────────────────
@router.get("/all")
async def all_sessions(db: AsyncSession = Depends(get_db), user=Depends(require_role("admin"))):
    result = await db.execute(select(Session).order_by(Session.created_at.desc()))
    sessions = result.scalars().all()
    return [{"id": s.id, "subject": s.subject, "teacher_name": s.teacher_name, "created_at": s.created_at} for s in sessions]


# ── Teacher/Admin: attendance for a session ───────────────────────────────────
@router.get("/{session_id}/attendance")
async def session_attendance(session_id: int, db: AsyncSession = Depends(get_db), user=Depends(require_role("teacher", "admin"))):
    result = await db.execute(select(Attendance).where(Attendance.session_id == session_id).order_by(Attendance.timestamp.desc()))
    records = result.scalars().all()
    return [{
        "id": r.id,
        "student_name": r.student_name,
        "roll_number": r.roll_number,
        "method": r.method,
        "timestamp": r.timestamp,
    } for r in records]


# ── Teacher: manual attendance ────────────────────────────────────────────────
@router.post("/manual-attendance")
async def manual_attendance(payload: ManualAttendance, db: AsyncSession = Depends(get_db), user=Depends(require_role("teacher"))):
    session = await db.get(Session, payload.session_id)
    if not session:
        raise HTTPException(404, "Session not found")
    if session.teacher_id != int(user["user_id"]):
        raise HTTPException(403, "Not your session")

    inserted = 0
    for sid in payload.student_ids:
        student = await db.get(User, sid)
        if not student:
            continue
        existing = await db.scalar(
            select(Attendance).where(Attendance.session_id == payload.session_id, Attendance.student_id == sid)
        )
        if existing:
            continue
        db.add(Attendance(
            session_id=payload.session_id,
            student_id=sid,
            student_name=student.name,
            roll_number=student.roll_number,
            subject=session.subject,
            teacher_id=session.teacher_id,
            method="manual",
        ))
        inserted += 1

    await db.commit()
    return {"marked": inserted}
