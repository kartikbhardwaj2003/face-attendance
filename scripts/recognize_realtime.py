# scripts/recognize_realtime.py
import cv2
import pickle
import time
import numpy as np
from facenet_pytorch import MTCNN, InceptionResnetV1
import torch
from pathlib import Path

device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
mtcnn = MTCNN(keep_all=True, device=device)  # keep_all to detect multiple faces
model = InceptionResnetV1(pretrained='vggface2').eval().to(device)

clf_path = Path('data/models/svm_classifier.pkl')
if not clf_path.exists():
    raise FileNotFoundError("Train classifier first: scripts/train_classifier.py")

with open(clf_path, 'rb') as f:
    data = pickle.load(f)
clf = data['clf']; le = data['le']; pca = data.get('pca', None)

cap = cv2.VideoCapture(0)
last_seen = {}
COOLDOWN = 60  # seconds

print("Press 'q' to quit.")
while True:
    ret, frame = cap.read()
    if not ret:
        break
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    from PIL import Image
    img = Image.fromarray(rgb)
    faces = mtcnn(img)  # returns tensors (n_faces x 3 x 160 x 160) or None
    if faces is not None:
        # if multiple faces, iterate
        if faces.ndim == 3:
            faces_t = faces.unsqueeze(0)
        else:
            faces_t = faces
        with torch.no_grad():
            emb = model(faces_t.to(device))  # n x 512
        emb = emb.cpu().numpy()
        for e in emb:
            X = np.array([e])
            if pca is not None:
                X = pca.transform(X)
            probs = clf.predict_proba(X)[0]
            idx = int(np.argmax(probs)); conf = float(probs[idx])
            pid = le.inverse_transform([idx])[0]
            if conf > 0.6:
                now = time.time()
                if pid not in last_seen or now - last_seen[pid] > COOLDOWN:
                    last_seen[pid] = now
                    print('Marked present', pid, 'conf=', conf)
                label = f"{pid} {conf:.2f}"
            else:
                label = f"Unknown {conf:.2f}"
            # We don't have bounding box here, so just print label
            cv2.putText(frame, label, (10,30), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0,255,0), 2)
    cv2.imshow('Live', frame)
    if cv2.waitKey(1) & 0xFF == ord('q'):
        break
cap.release(); cv2.destroyAllWindows()
