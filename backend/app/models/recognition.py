# backend/app/services/recognition.py
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import JSONResponse
from typing import List, Optional
from pydantic import BaseModel
from PIL import Image
import io, os, json, numpy as np, traceback
import torch

# facenet-pytorch
try:
    from facenet_pytorch import MTCNN, InceptionResnetV1
except Exception as e:
    raise RuntimeError("Please install facenet-pytorch and torch. " + str(e))

# try load faiss, otherwise set None and fallback to linear search
try:
    import faiss
    FAISS_AVAILABLE = True
except Exception:
    FAISS_AVAILABLE = False

router = APIRouter()

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
EMB_DIR = os.path.join(BASE_DIR, "data", "embeddings")
EMB_DB = os.path.join(EMB_DIR, "embeddings_db.json")
FAISS_INDEX_PATH = os.path.join(EMB_DIR, "faiss.index")
META_PATH = os.path.join(EMB_DIR, "meta.json")

os.makedirs(EMB_DIR, exist_ok=True)

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
_mtcnn = MTCNN(image_size=160, margin=0, device=device, keep_all=False)
_resnet = InceptionResnetV1(pretrained='vggface2').eval().to(device)

# In-memory index cached
faiss_index = None
meta = []

def load_db():
    if os.path.exists(EMB_DB):
        with open(EMB_DB, "r", encoding="utf-8") as f:
            return json.load(f)
    return []

def save_db(db):
    with open(EMB_DB, "w", encoding="utf-8") as f:
        json.dump(db, f, indent=2)

def build_index():
    """Builds a FAISS index (if faiss available) or stores meta for linear search."""
    global faiss_index, meta
    db = load_db()
    vectors = []
    meta = []
    for person in db:
        pid = person.get("id")
        name = person.get("name")
        for emb in person.get("embeddings", []):
            vectors.append(np.array(emb, dtype="float32"))
            meta.append({"id": pid, "name": name})
    if len(vectors) == 0:
        faiss_index = None
        meta = []
        return {"built": False, "vectors": 0}
    X = np.vstack(vectors).astype('float32')
    if FAISS_AVAILABLE:
        d = X.shape[1]
        idx = faiss.IndexFlatL2(d)
        idx.add(X)
        faiss.write_index(idx, FAISS_INDEX_PATH)
        with open(META_PATH, "w", encoding="utf-8") as f:
            json.dump(meta, f, indent=2)
        faiss_index = idx
        return {"built": True, "vectors": X.shape[0], "mode": "faiss"}
    else:
        # fallback: keep meta and vectors in memory for linear search
        faiss_index = {"X": X, "meta": meta}
        with open(META_PATH, "w", encoding="utf-8") as f:
            json.dump(meta, f, indent=2)
        return {"built": True, "vectors": X.shape[0], "mode": "linear"}

# auto-build at import if possible
try:
    _ = build_index()
except Exception:
    traceback.print_exc()

# Helpers
def image_to_embedding(img_bytes: bytes):
    img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    face = _mtcnn(img)
    if face is None:
        return None
    with torch.no_grad():
        emb = _resnet(face.unsqueeze(0).to(device))[0].cpu().numpy()
    emb = emb / np.linalg.norm(emb)
    return emb.astype("float32")

def search_embedding(emb, k=1):
    """Search the index; returns list of (meta, distance). Lower distance = closer for L2."""
    if emb is None:
        return []
    if FAISS_AVAILABLE and isinstance(faiss_index, faiss.Index):
        D, I = faiss_index.search(np.array([emb], dtype='float32'), k)
        results = []
        for dist, idx in zip(D[0], I[0]):
            if idx < 0 or idx >= len(meta):
                continue
            results.append((meta[idx], float(dist)))
        return results
    elif isinstance(faiss_index, dict):
        # linear search fallback using numpy
        X = faiss_index['X']
        meta_local = faiss_index['meta']
        diffs = X - emb.reshape(1, -1)
        dists = np.linalg.norm(diffs, axis=1)
        idxs = np.argsort(dists)[:k]
        return [(meta_local[i], float(dists[i])) for i in idxs]
    else:
        # try reading from DB (slow)
        db = load_db()
        best = []
        for person in db:
            for ref in person.get("embeddings", []):
                d = float(np.linalg.norm(np.array(ref) - emb))
                best.append( ({"id": person["id"], "name": person["name"]}, d) )
        best.sort(key=lambda x: x[1])
        return best[:k]

# API models
class RegisterResponse(BaseModel):
    id: str
    name: str
    embeddings_count: int

@router.post("/api/register")
async def register_person(name: str = Form(...), files: Optional[List[UploadFile]] = None):
    """
    Register person with one or more images (multipart form).
    fields: name (form), files[] (images)
    """
    if not name:
        raise HTTPException(status_code=400, detail="name required")
    db = load_db()
    # create id
    pid = f"p{len(db)+1:04d}"
    embeddings = []
    # files may be None if client doesn't send images
    if files:
        for f in files:
            try:
                content = await f.read()
                emb = image_to_embedding(content)
                if emb is not None:
                    embeddings.append(emb.tolist())
            except Exception as e:
                # skip bad files
                print("register error reading", e)
    # if no embeddings found, return error
    if len(embeddings) == 0:
        raise HTTPException(status_code=400, detail="No faces detected in provided images.")
    db.append({"id": pid, "name": name, "embeddings": embeddings})
    save_db(db)
    build_index()
    return JSONResponse(content={"id": pid, "name": name, "embeddings_count": len(embeddings)})

@router.post("/api/rebuild_index")
async def api_rebuild_index():
    res = build_index()
    return JSONResponse(content=res)

@router.post("/api/infer")
async def api_infer(file: UploadFile = File(...), top_k: int = Form(1)):
    """
    Upload an image file, returns best match and distance.
    Returns: { match: {id,name} or null, distance: float }
    """
    content = await file.read()
    emb = image_to_embedding(content)
    if emb is None:
        return JSONResponse(content={"match": None, "distance": None, "message": "no_face_detected"})
    hits = search_embedding(emb, k=top_k)
    if not hits:
        return JSONResponse(content={"match": None, "distance": None})
    best_meta, dist = hits[0]
    # You /should/ calibrate threshold. We'll return distance and leave decision to caller.
    return JSONResponse(content={"match": best_meta, "distance": dist})

@router.post("/api/mark")
async def api_mark(student_id: str = Form(...), course_id: Optional[str] = Form(None)):
    """
    Basic endpoint to log attendance (backend only stores attendance in data/attendance.csv for now).
    """
    # create attendance folder if needed
    att_dir = os.path.join(BASE_DIR, "data")
    os.makedirs(att_dir, exist_ok=True)
    csv_path = os.path.join(att_dir, "attendance.csv")
    import csv
    from datetime import datetime
    # find name from DB
    db = load_db()
    name = None
    for p in db:
        if p.get("id") == student_id:
            name = p.get("name")
            break
    if name is None:
        name = student_id
    row = [student_id, name, datetime.utcnow().isoformat(), course_id if course_id else "", "Present"]
    write_header = not os.path.exists(csv_path)
    with open(csv_path, "a", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        if write_header:
            w.writerow(["id", "name", "timestamp", "course_id", "status"])
        w.writerow(row)
    return JSONResponse(content={"status": "ok", "record": {"student_id": student_id, "student_name": name}})
