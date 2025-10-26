# backend/app/services/inference.py
import tempfile
from pathlib import Path
from datetime import datetime
import torch
from facenet_pytorch import MTCNN, InceptionResnetV1
from ..db.crud import find_best_match, log_attendance

device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
mtcnn = MTCNN(keep_all=False, device=device)
model = InceptionResnetV1(pretrained='vggface2').eval().to(device)

class InferenceService:
    def __init__(self):
        self.threshold = 0.9  # Euclidean distance threshold, tune as needed

    async def infer_upload(self, upload_file):
        suffix = Path(upload_file.filename).suffix
        tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
        content = await upload_file.read()
        tmp.write(content)
        tmp.flush()
        # get embedding
        try:
            from PIL import Image
            img = Image.open(tmp.name).convert('RGB')
            face = mtcnn(img)
            if face is None:
                return {"id": None, "name": None, "confidence": 0.0, "status": "no_face"}
            with torch.no_grad():
                emb = model(face.unsqueeze(0).to(device))
            emb_vec = emb.cpu().numpy().squeeze().tolist()
        except Exception as e:
            return {"id": None, "name": None, "confidence": 0.0, "status": f"error: {e}"}
        match = await find_best_match(emb_vec)
        if match and match["distance"] < self.threshold:
            await log_attendance(match["id"], match["name"], datetime.utcnow())
            return {"id": match["id"], "name": match["name"], "confidence": float(match["distance"]), "status": "present"}
        else:
            return {"id": None, "name": None, "confidence": float(match["distance"]) if match else 999.0, "status": "unknown"}
