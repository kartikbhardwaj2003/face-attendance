# scripts/build_index.py
import os, json, numpy as np, traceback
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
EMB_DB = os.path.join(BASE_DIR, "data", "embeddings", "embeddings_db.json")

def main():
    try:
        from backend.app.services.recognition import build_index
        print("Calling build_index()...")
        print(build_index())
    except Exception as e:
        traceback.print_exc()
        print("Fallback: build index manually")
        if not os.path.exists(EMB_DB):
            print("No embeddings_db.json found at", EMB_DB)
            return
        with open(EMB_DB, "r", encoding="utf-8") as f:
            db = json.load(f)
        vs = []
        meta = []
        for p in db:
            for emb in p.get("embeddings", []):
                vs.append(np.array(emb, dtype='float32'))
                meta.append({"id": p.get("id"), "name": p.get("name")})
        if len(vs) == 0:
            print("no vectors")
            return
        X = np.vstack(vs).astype('float32')
        print("vectors:", X.shape)

if __name__ == "__main__":
    main()
