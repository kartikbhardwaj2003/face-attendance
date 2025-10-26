# backend/app/db/crud.py
from .base import async_session, Student, Attendance
from sqlalchemy import select
import numpy as np

# 1️⃣ Save new student and their face embeddings
async def save_student(sid: str, name: str, embeddings):
    """
    Save a student with embeddings (list of lists).
    """
    async with async_session() as session:
        student = Student(id=sid, name=name, embeddings=embeddings)
        session.add(student)
        await session.commit()

# 2️⃣ Find best match for a given embedding
async def find_best_match(embedding):
    """
    Linear search for best matching student (distance).
    For large scale, replace with FAISS/Annoy and store embeddings separately.
    """
    async with async_session() as session:
        result = await session.execute(select(Student))
        rows = result.scalars().all()
        best = None
        best_dist = float("inf")
        for st in rows:
            if not st.embeddings:
                continue
            for ref in st.embeddings:
                d = float(np.linalg.norm(np.array(ref) - np.array(embedding)))
                if d < best_dist:
                    best_dist = d
                    best = {"id": st.id, "name": st.name, "distance": d}
        return best

# 3️⃣ Log attendance when recognized
async def log_attendance(sid, name, ts, status="present"):
    """
    Add an attendance record for a recognized student.
    """
    async with async_session() as session:
        rec = Attendance(student_id=sid, student_name=name, timestamp=ts, status=status)
        session.add(rec)
        await session.commit()

# 4️⃣ Get recent attendance entries
async def get_recent_attendance(limit=100):
    """
    Fetch the most recent attendance records.
    """
    async with async_session() as session:
        res = await session.execute(select(Attendance).order_by(Attendance.timestamp.desc()).limit(limit))
        rows = res.scalars().all()
        return [
            {
                "student_id": r.student_id,
                "student_name": r.student_name,
                "timestamp": r.timestamp.isoformat(),
                "status": r.status,
            }
            for r in rows
        ]

# 5️⃣ NEW: Get all attendance rows (for CSV export)
async def get_all_attendance_rows():
    """
    Return all attendance rows as list of dicts (ordered by timestamp ascending).
    Used by /api/attendance/export endpoint.
    """
    async with async_session() as session:
        res = await session.execute(select(Attendance).order_by(Attendance.timestamp.asc()))
        rows = res.scalars().all()
        return [
            {
                "student_id": r.student_id,
                "student_name": r.student_name,
                "timestamp": r.timestamp.isoformat() if r.timestamp else "",
                "status": r.status,
            }
            for r in rows
        ]
