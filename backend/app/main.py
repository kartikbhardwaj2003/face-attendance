from fastapi import FastAPI, File, UploadFile, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse, JSONResponse
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from PIL import Image
import imagehash
import io, os, json, time, uuid, datetime as dt

# --------- simple storage (json files) ----------
ROOT = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(ROOT, "data")
os.makedirs(DATA_DIR, exist_ok=True)

STUDENTS_PATH = os.path.join(DATA_DIR, "students.json")
ATTEND_PATH   = os.path.join(DATA_DIR, "attendance.json")

def _load(path, fallback):
    try:
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
    except:
        pass
    return fallback

def _save(path, obj):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)
    os.replace(tmp, path)

def load_students():
    return _load(STUDENTS_PATH, [])

def save_students(studs):
    _save(STUDENTS_PATH, studs)

def load_attendance():
    return _load(ATTEND_PATH, [])

def save_attendance(rows):
    _save(ATTEND_PATH, rows)

# --------- hashing helpers ----------
def compute_hash_from_bytes(b: bytes) -> str:
    img = Image.open(io.BytesIO(b)).convert("RGB")
    # aHash is enough for demo; switch to phash/dhash if you like
    h = imagehash.average_hash(img)  # 64-bit hash by default
    return str(h)  # e.g. 'ffffffff00000000'

def hash_similarity(h1: str, h2: str) -> float:
    # similarity in [0..1]; 1 = identical
    # Convert to ImageHash to use hamming distance
    ih1 = imagehash.hex_to_hash(h1)
    ih2 = imagehash.hex_to_hash(h2)
    dist = ih1 - ih2  # Hamming distance (0..64)
    return 1.0 - (dist / 64.0)

# --------- FastAPI app ----------
app = FastAPI(title="Face Attendance API (demo)")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # dev only
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---- models for responses ----
class StudentOut(BaseModel):
    id: str
    name: str
    roll: Optional[str] = None

class Candidate(BaseModel):
    id: str
    name: str
    roll: Optional[str] = None
    score: float

# ---- simple utility ----
def now_iso():
    return dt.datetime.utcnow().replace(microsecond=0).isoformat() + "Z"

# ---- routes ----

@app.get("/")
def root():
    return {"ok": True, "service": "face-attendance-demo"}

@app.get("/openapi.json")
def openapi():  # keep swagger working behind corporate nets without docs assets
    from fastapi.openapi.utils import get_openapi
    return get_openapi(title=app.title, version="1.0.0", routes=app.routes)

# ---------- register face ----------
# required: name, roll (string), photo file under field "photo" OR "file"
@app.post("/register_face")
async def register_face(
    name: str = Form(...),
    roll: str = Form(...),
    course_id: Optional[str] = Form(None),
    photo: Optional[UploadFile] = File(None),
    file:  Optional[UploadFile] = File(None),
):
    # accept either "photo" or "file"
    up = photo or file
    if up is None:
        return JSONResponse({"detail": "file is required (field name 'file' or 'photo')"}, status_code=422)

    b = await up.read()
    face_hash = compute_hash_from_bytes(b)

    studs = load_students()
    # if roll already exists, update its hash
    existing = next((s for s in studs if s.get("roll") == roll), None)
    if existing:
        existing["name"] = name
        existing["hash"] = face_hash
        existing["updated_at"] = now_iso()
        sid = existing["id"]
    else:
        sid = str(uuid.uuid4())
        studs.append({
            "id": sid,
            "name": name,
            "roll": roll,
            "hash": face_hash,
            "created_at": now_iso()
        })
    save_students(studs)

    return {"id": sid, "name": name, "roll": roll}

# ---------- recognize face ----------
# required: file (UploadFile field name MUST be "file" or "photo")
# optional: threshold (0.1..0.95), course_id (ignored in demo)
@app.post("/recognize_face")
async def recognize_face(
    file: Optional[UploadFile] = File(None),
    photo: Optional[UploadFile] = File(None),
    threshold: Optional[float] = Form(0.50),
    course_id: Optional[str] = Form(None),
):
    up = file or photo
    if up is None:
        return JSONResponse({"detail": "file is required (field name 'file' or 'photo')"}, status_code=422)

    b = await up.read()
    qhash = compute_hash_from_bytes(b)
    studs = load_students()

    # compare against all registered hashes
    cands: List[Dict[str, Any]] = []
    for s in studs:
        if "hash" not in s:
            continue
        sim = hash_similarity(qhash, s["hash"])
        cands.append({
            "id": s["id"],
            "name": s.get("name", "Unknown"),
            "roll": s.get("roll"),
            "score": round(float(sim), 4),
        })

    # sort by score desc
    cands.sort(key=lambda x: x["score"], reverse=True)

    result = {"candidates": cands}

    # auto mark attendance if top candidate passes threshold
    if cands and threshold is not None and cands[0]["score"] >= float(threshold):
        top = cands[0]
        rows = load_attendance()
        rows.append({
            "id": str(uuid.uuid4()),
            "student_id": top["id"],
            "roll": top.get("roll"),
            "name": top.get("name"),
            "course_id": course_id,
            "timestamp": now_iso()
        })
        save_attendance(rows)
        result["marked"] = {"student_id": top["id"], "timestamp": now_iso()}

    return result

# ---- tiny helpers used by the UI (optional) ----
@app.get("/api/students")
def api_students():
    studs = load_students()
    return [{"id": s["id"], "name": s["name"], "roll": s.get("roll")} for s in studs]

@app.get("/attendance/export")
def export_attendance():
    rows = load_attendance()
    # simple CSV
    csv_lines = ["id,student_id,roll,name,course_id,timestamp"]
    for r in rows:
        csv_lines.append(",".join([
            r.get("id",""),
            r.get("student_id",""),
            r.get("roll","") or "",
            (r.get("name","") or "").replace(",", " "),
            r.get("course_id","") or "",
            r.get("timestamp",""),
        ]))
    csv = "\n".join(csv_lines).encode("utf-8")
    return StreamingResponse(io.BytesIO(csv), media_type="text/csv", headers={
        "Content-Disposition": "attachment; filename=attendance.csv"
    })
