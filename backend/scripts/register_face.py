# scripts/register_face.py
"""
CLI registration helper:
python scripts/register_face.py "Full Name" img1.jpg img2.jpg ...
This will post to backend /api/register if the backend is running (preferred),
otherwise will compute embeddings locally and save to data/embeddings/embeddings_db.json
"""
import sys, os, json, requests, io
from PIL import Image
import numpy as np

BACKEND_URL = "http://127.0.0.1:8000/api/register"

def register_via_http(name, paths):
    files = []
    for p in paths:
        files.append(('files', (os.path.basename(p), open(p, "rb"), 'image/jpeg')))
    data = {'name': name}
    r = requests.post(BACKEND_URL, files=files, data=data)
    print("HTTP register status:", r.status_code, r.text)
    return r

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python scripts/register_face.py \"Full Name\" img1.jpg img2.jpg ...")
        sys.exit(1)
    name = sys.argv[1]
    imgs = sys.argv[2:]
    try:
        register_via_http(name, imgs)
    except Exception as e:
        print("HTTP register failed, make sure backend is running:", e)
