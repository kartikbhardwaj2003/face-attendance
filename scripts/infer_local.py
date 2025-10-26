# scripts/infer_local.py
import sys
import pickle
import numpy as np
from pathlib import Path
from PIL import Image
import torch
from facenet_pytorch import MTCNN, InceptionResnetV1

if len(sys.argv) < 2:
    print("Usage: python scripts/infer_local.py path/to/test_image.jpg")
    sys.exit(1)

test_img = sys.argv[1]
DB_PATH = Path("data/embeddings/db.pkl")
if not DB_PATH.exists():
    print("db.pkl not found. Run scripts/build_embeddings.py first.")
    sys.exit(1)

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
mtcnn = MTCNN(keep_all=False, device=device)
model = InceptionResnetV1(pretrained='vggface2').eval().to(device)

def get_embedding(img_path):
    img = Image.open(img_path).convert("RGB")
    face = mtcnn(img)
    if face is None:
        return None
    with torch.no_grad():
        emb = model(face.unsqueeze(0).to(device))
    return emb.cpu().numpy().squeeze()

print("Computing embedding for:", test_img)
emb = get_embedding(test_img)
if emb is None:
    print("No face detected in test image.")
    sys.exit(1)

db = pickle.load(open(DB_PATH, "rb"))
best = None
best_d = float("inf")
for pid, info in db.items():
    for ref in info["embeddings"]:
        d = np.linalg.norm(np.array(ref) - emb)
        if d < best_d:
            best_d = d
            best = (pid, info["name"], d)

if best is None:
    print("No match found.")
else:
    pid, name, dist = best
    print(f"Best match -> id: {pid}, name: {name}, distance: {dist:.4f}")
    # threshold heuristic (tune)
    if dist < 0.9:
        print("Result: MATCH")
    else:
        print("Result: UNKNOWN (distance above threshold)")
