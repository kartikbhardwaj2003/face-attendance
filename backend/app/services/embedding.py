# backend/app/services/embedding.py
import os
import uuid
from pathlib import Path
import aiofiles
from fastapi import UploadFile
from ..db.crud import save_student
import torch
from facenet_pytorch import MTCNN, InceptionResnetV1
from PIL import Image

# prepare models
device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
mtcnn = MTCNN(keep_all=False, device=device)
model = InceptionResnetV1(pretrained='vggface2').eval().to(device)

Path("data/images").mkdir(parents=True, exist_ok=True)

class EmbeddingService:
    def __init__(self):
        pass

    async def register_student(self, name: str, files: list[UploadFile]):
        sid = uuid.uuid4().hex[:8]
        out_dir = Path("data/images") / sid
        out_dir.mkdir(parents=True, exist_ok=True)
        embeddings = []
        for f in files:
            dest = out_dir / f.filename
            async with aiofiles.open(dest, "wb") as out:
                content = await f.read()
                await out.write(content)
            # extract embedding
            try:
                img = Image.open(dest).convert('RGB')
                face = mtcnn(img)
                if face is None:
                    continue
                with torch.no_grad():
                    emb = model(face.unsqueeze(0).to(device))
                embeddings.append(emb.cpu().numpy().squeeze().tolist())
            except Exception as e:
                print("Error processing", dest, e)
        if not embeddings:
            raise ValueError("No valid face found in uploaded images.")
        await save_student(sid, name, embeddings)
        return sid
