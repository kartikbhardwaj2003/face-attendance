# scripts/recognize_realtime_simple.py
import cv2, pickle, time, numpy as np
from pathlib import Path
from facenet_pytorch import MTCNN, InceptionResnetV1
import torch
from PIL import Image

# Load embedding database
DB_PATH = Path("data/embeddings/db.pkl")
if not DB_PATH.exists():
    raise FileNotFoundError("Run scripts/build_embeddings.py first.")

db = pickle.load(open(DB_PATH, "rb"))

# Prepare models
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
mtcnn = MTCNN(keep_all=False, device=device)
model = InceptionResnetV1(pretrained='vggface2').eval().to(device)

print("Starting realtime recognition... Press 'q' to quit.")
cap = cv2.VideoCapture(0)
last_seen = {}
COOLDOWN = 60  # seconds
threshold = 0.9

while True:
    ret, frame = cap.read()
    if not ret:
        break
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    img = Image.fromarray(rgb)
    face = mtcnn(img)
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
                print(f"Marked present: {name} ({pid}) conf={best_d:.3f}")
            label = f"{name} {best_d:.2f}"
        else:
            label = f"Unknown {best_d:.2f}" if best else "No match"
        cv2.putText(frame, label, (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 0), 2)
    cv2.imshow("Live", frame)
    if cv2.waitKey(1) & 0xFF == ord("q"):
        break

cap.release()
cv2.destroyAllWindows()
