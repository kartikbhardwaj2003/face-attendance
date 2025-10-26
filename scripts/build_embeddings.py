# scripts/build_embeddings.py
import pickle
from pathlib import Path
import pandas as pd
import numpy as np
from facenet_pytorch import MTCNN, InceptionResnetV1
from PIL import Image
import torch

device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
mtcnn = MTCNN(keep_all=False, device=device)
model = InceptionResnetV1(pretrained='vggface2').eval().to(device)

MODEL_DIR = Path('data/embeddings')
MODEL_DIR.mkdir(parents=True, exist_ok=True)

def get_embedding(img_path):
    img = Image.open(img_path).convert('RGB')
    face = mtcnn(img)  # returns tensor or None
    if face is None:
        return None
    with torch.no_grad():
        emb = model(face.unsqueeze(0).to(device))  # 1 x 512
    return emb.cpu().numpy().squeeze().tolist()

def build(csv_path='data/known_faces.csv', out='data/embeddings/db.pkl'):
    df = pd.read_csv(csv_path)
    db = {}
    for _, r in df.iterrows():
        pid, name, p = str(r['id']), r['name'], r['image_path']
        try:
            emb = get_embedding(p)
        except Exception as e:
            print("error processing", p, e)
            continue
        if emb is None:
            print('no face', p)
            continue
        db.setdefault(pid, {'name': name, 'embeddings': []})['embeddings'].append(emb)
    with open(out, 'wb') as f:
        pickle.dump(db, f)
    print('Saved db to', out)

if __name__ == '__main__':
    build()

