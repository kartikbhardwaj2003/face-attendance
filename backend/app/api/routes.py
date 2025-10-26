# backend/app/api/routes.py
from fastapi import APIRouter, UploadFile, File, HTTPException, Form
from fastapi.responses import JSONResponse, FileResponse, StreamingResponse
from typing import List
from pathlib import Path
import csv
import io
from ..services.embedding import EmbeddingService
from ..services.inference import InferenceService
from ..db.crud import get_recent_attendance, get_all_attendance_rows, save_student, log_attendance
from datetime import datetime
from collections import Counter, defaultdict

router = APIRouter()

@router.post('/register')
async def register_student(name: str = Form(...), files: List[UploadFile] = File(...)):
    emb_svc = EmbeddingService()
    try:
        student_id = await emb_svc.register_student(name, files)
        return JSONResponse({'id': student_id, 'name': name})
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post('/infer')
async def infer_image(file: UploadFile = File(...)):
    inf = InferenceService()
    try:
        result = await inf.infer_upload(file)
        # If matched, optionally log attendance here (uncomment if desired)
        # if result.get("match"):
        #     await log_attendance(result["id"], result["name"], datetime.utcnow().isoformat())
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get('/attendance')
async def get_attendance(limit: int = 100):
    rows = await get_recent_attendance(limit)
    return rows

@router.get("/attendance/export")
async def export_attendance():
    csv_path = Path("data/attendance.csv")
    if csv_path.exists():
        return FileResponse(path=str(csv_path), filename="attendance.csv", media_type="text/csv")

    rows = await get_all_attendance_rows()
    if not rows:
        raise HTTPException(status_code=404, detail="No attendance records found.")

    stream = io.StringIO()
    writer = csv.writer(stream)
    writer.writerow(["id", "name", "timestamp", "status"])
    for r in rows:
        writer.writerow([r.get("student_id"), r.get("student_name"), r.get("timestamp"), r.get("status")])
    stream.seek(0)
    return StreamingResponse(stream, media_type="text/csv", headers={
        "Content-Disposition": "attachment; filename=attendance.csv"
    })

@router.get("/attendance/stats")
async def attendance_stats():
    """
    Return stats:
      - daily: list of {"date": "YYYY-MM-DD", "count": N}
      - by_student: list of {"student_id": id, "student_name": name, "count": N}
      - recent: recent attendance rows (same format as /attendance)
    """
    rows = await get_all_attendance_rows()
    if not rows:
        return {"daily": [], "by_student": [], "recent": []}

    # daily counts
    daily_counter = Counter()
    student_counter = Counter()
    student_names = {}
    for r in rows:
        ts = r.get("timestamp")
        if ts:
            # normalize to date (use first 10 chars to support ISO)
            date_key = ts[:10]
        else:
            date_key = "unknown"
        daily_counter[date_key] += 1

        sid = r.get("student_id") or "unknown"
        student_counter[sid] += 1
        student_names[sid] = r.get("student_name", sid)

    # prepare daily list sorted ascending
    daily = [{"date": d, "count": c} for d, c in sorted(daily_counter.items())]

    # per student list sorted by count desc
    by_student = [
        {"student_id": sid, "student_name": student_names.get(sid, sid), "count": cnt}
        for sid, cnt in student_counter.most_common()
    ]

    # recent rows (limit 200) — return last 200 rows descending by timestamp
    recent = list(reversed(rows))[:200]

    return {"daily": daily, "by_student": by_student, "recent": recent}
