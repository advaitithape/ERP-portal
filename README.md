# QR-Based Attendance Management Portal

## Tech Stack
- **Backend**: Python FastAPI + MySQL (SQLAlchemy async)
- **Frontend**: React + React Router

---

## Project Structure
```
attendance-portal/
├── backend/
│   ├── server.py               # FastAPI app entry point
│   ├── database.py             # SQLAlchemy models + DB connection
│   ├── .env                    # Environment config (edit this)
│   ├── requirements.txt
│   ├── models/schemas.py       # Pydantic models
│   ├── middleware/
│   │   ├── auth.py             # JWT + password hashing
│   │   └── location.py        # Haversine distance check
│   └── routes/
│       ├── auth.py             # Login, register, user management
│       ├── sessions.py         # QR session generation
│       └── attendance.py       # Mark & view attendance
└── frontend/
    └── src/
        ├── App.js
        ├── api/
        │   ├── axios.js        # Axios instance with JWT interceptor
        │   └── device.js       # Device fingerprint + geolocation
        ├── components/
        │   └── ProtectedRoute.jsx
        └── pages/
            ├── Login.jsx
            ├── AdminDashboard.jsx
            ├── TeacherDashboard.jsx
            └── StudentDashboard.jsx
```

---

## Prerequisites
- Python 3.11+
- Node.js 18+
- MySQL 8.0 running on localhost:3306

---

## MySQL Setup (do this first)

Open MySQL and run:
```sql
CREATE DATABASE attendance_portal;
```

That's it — all tables are auto-created by SQLAlchemy on first run.

---

## Backend Setup

```bash
cd backend
pip install -r requirements.txt
```

Edit `backend/.env` with your MySQL credentials:
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=attendance_portal
SECRET_KEY=qr_attendance_secret_key
ACCESS_TOKEN_EXPIRE_MINUTES=1440
CAMPUS_LAT=28.6139
CAMPUS_LNG=77.2090
CAMPUS_RADIUS_METERS=500
```

Start the server:
```bash
uvicorn server:app --reload --port 8000
```

---

## Frontend Setup

```bash
cd frontend
npm install
npm start   # runs on http://localhost:3000
```

---

## First-Time Setup

### 1. Seed the Admin account (run once)

Open a terminal and run:
```bash
curl.exe -X POST http://localhost:8000/auth/seed-admin
```

This creates:
- **Email**: `admin@portal.com`
- **Password**: `admin123`

Or use Swagger UI at `http://localhost:8000/docs` → `/auth/seed-admin` → Try it out → Execute

### 2. Login as Admin
Go to `http://localhost:3000` and login with the admin credentials above.

### 3. Add Teachers & Students
- Go to the **Teachers** tab → fill name, email, subject, employee ID → Add Teacher
- Go to the **Students** tab → fill name, email, roll number, class → Add Student

Default password for every user is: **firstname123**
(e.g. name "Prof Ramesh" → password is `prof123`)

---

## How to Use

### Admin
- Login → Add teachers and students
- View all sessions across all teachers

### Teacher
- Login → **Generate QR** tab
- Select subject, class (FE/SE/TE/BE), start time, end time → click Generate
- Show the QR on screen — it expires in **60 seconds**
- Use **Manual Attendance** tab to mark students manually if needed
- Use **My Sessions** tab to view attendance for each session

### Student
- Login → **Scan QR** tab
- Point camera at the teacher's QR code
- Attendance is marked instantly
- View history in **My Attendance** tab

---

## API Overview

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| POST | `/auth/seed-admin` | Public | Create first admin |
| POST | `/auth/login` | Public | Login (returns JWT) |
| POST | `/auth/register` | Admin | Create teacher/student |
| GET | `/auth/users` | Admin/Teacher | List users by role |
| DELETE | `/auth/users/{id}` | Admin | Delete user |
| POST | `/sessions/` | Teacher | Create session + QR |
| GET | `/sessions/my` | Teacher | List own sessions |
| GET | `/sessions/{id}/attendance` | Teacher/Admin | View session attendance |
| POST | `/sessions/manual-attendance` | Teacher | Mark attendance manually |
| GET | `/sessions/all` | Admin | All sessions |
| POST | `/attendance/mark` | Student | Scan QR & mark attendance |
| GET | `/attendance/my` | Student | Own attendance history |
| GET | `/attendance/report` | Teacher/Admin | Full attendance report |

---

## Security Features

| Feature | Implementation |
|---------|---------------|
| QR Expiry | 60-second TTL validated server-side |
| Duplicate Prevention | Unique constraint on (session_id, student_id) |
| JWT Auth | Role-based access on every protected route |
| Password Hashing | bcrypt via passlib |
| Location Check | Haversine distance vs campus coordinates |
