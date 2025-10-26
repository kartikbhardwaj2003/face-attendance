# scripts/recognize_realtime_logger.py
import cv2
import pickle
import time
import numpy as np
import csv
from pathlib import Path
from facenet_pytorch import MTCNN, InceptionResnetV1
import torch
from PIL import Image
from datetime import datetime, date

# Paths
DB_PATH = Path("data/embeddings/db.pkl")
ATT_CSV = Path("data/attendance.csv")

if not DB_PATH.exists():
    raise FileNotFoundError("Run scripts/build_embeddings.py first.")

# Load embeddings DB
db = pickle.load(open(DB_PATH, "rb"))

# Setup models
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
mtcnn = MTCNN(keep_all=False, device=device)
model = InceptionResnetV1(pretrained='vggface2').eval().to(device)

# Attendance bookkeeping
# Load already-logged IDs for today (so we log one entry per id per day)
logged_today = set()
if ATT_CSV.exists():
    try:
        with open(ATT_CSV, newline="", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                # expects columns: id,name,timestamp,status
                ts = row.get("timestamp")
                if ts:
                    try:
                        d = datetime.fromisoformat(ts).date()
                        if d == date.today():
                            logged_today.add(row.get("id"))
                    except Exception:
                        continue
    except Exception:
        pass

# Runtime variables
cap = cv2.VideoCapture(0)
last_seen = {}
COOLDOWN = 30  # seconds between re-prints per person
threshold = 0.9

print("Starting realtime recognition + attendance logger... Press 'q' to quit.")

def append_attendance(pid, name, status="Present"):
    ATT_CSV.parent.mkdir(parents=True, exist_ok=True)
    exists = ATT_CSV.exists()
    with open(ATT_CSV, "a", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        if not exists:
            writer.writerow(["id", "name", "timestamp", "status"])
        writer.writerow([pid, name, datetime.utcnow().isoformat(), status])
    print(f"Attendance logged: {name} ({pid})")

try:
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        img = Image.fromarray(rgb)
        face = mtcnn(img)
        label = "No face"
        best_d = None
        if face is not None:
            with torch.no_grad():
                emb = model(face.unsqueeze(0).to(device)).cpu().numpy().squeeze()
            best = None; best_d = float("inf")
            for pid, info in db.items():
                for ref in info["embeddings"]:
                    d = np.linalg.norm(np.array(ref) - emb)
                    if d < best_d:
                        best_d, best = d, (pid, info["name"])
            if best and best_d < threshold:
                pid, name = best
                now = time.time()
                if pid not in last_seen or now - last_seen[pid] > COOLDOWN:
                    last_seen[pid] = now
                    print(f"Recognized: {name} ({pid}) conf={best_d:.3f}")
                    # log once per day per ID
                    if pid not in logged_today:
                        append_attendance(pid, name, "Present")
                        logged_today.add(pid)
                label = f"{name} {best_d:.2f}"
            else:
                label = f"Unknown {best_d:.2f}" if best_d is not None else "Unknown"
        cv2.putText(frame, label, (10,30), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0,255,0), 2)
        cv2.imshow("Attendance (press q to quit)", frame)
        if cv2.waitKey(1) & 0xFF == ord("q"):
            break
finally:
    cap.release()
    cv2.destroyAllWindows()
