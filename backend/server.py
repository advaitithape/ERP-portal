from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from database import init_db
from routes.auth import router as auth_router
from routes.sessions import router as sessions_router
from routes.attendance import router as attendance_router

app = FastAPI(title="QR Attendance Portal")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    await init_db()


app.include_router(auth_router)
app.include_router(sessions_router)
app.include_router(attendance_router)


@app.get("/")
async def root():
    return {"message": "QR Attendance Portal API"}
