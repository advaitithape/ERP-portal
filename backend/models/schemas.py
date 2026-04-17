from pydantic import BaseModel, EmailStr
from typing import Optional


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    role: str
    roll_number: Optional[str] = None
    class_name: Optional[str] = None
    subject: Optional[str] = None
    employee_id: Optional[str] = None


class SessionCreate(BaseModel):
    subject: str
    class_name: str
    start_time: str
    end_time: str
    latitude: float
    longitude: float


class ManualAttendance(BaseModel):
    session_id: int
    student_ids: list[int]


class AttendanceMark(BaseModel):
    qr_token: str
    latitude: float
    longitude: float
    device_id: Optional[str] = None
