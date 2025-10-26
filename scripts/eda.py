# scripts/eda.py
"""
Exploratory Data Analysis for face embeddings and images.
Run: python scripts/eda.py
Generates plots and a small PCA/t-SNE visualization to inspect clusters.
"""
import pandas as pd
import pickle
import numpy as np
import matplotlib.pyplot as plt
from sklearn.decomposition import PCA
from sklearn.manifold import TSNE
from pathlib import Path

def load_db(pkl='data/embeddings/db.pkl', faces_csv='data/known_faces.csv'):
    if not Path(pkl).exists():
        raise FileNotFoundError("Embeddings file not found. Run scripts/build_embeddings.py")
    with open(pkl, 'rb') as f:
        db = pickle.load(f)
    # Build arrays
    X, y, names = [], [], []
    for pid, info in db.items():
        for emb in info['embeddings']:
            X.append(emb)
            y.append(pid)
            names.append(info['name'])
    return np.array(X), np.array(y), np.array(names)

def main():
    X, y, names = load_db()
    print("Embeddings shape:", X.shape)
    # basic stats
    print("Unique IDs:", len(np.unique(y)))
    # PCA to 50 dims then t-SNE to 2D
    pca = PCA(n_components=min(50, X.shape[1]))
    Xp = pca.fit_transform(X)
    tsne = TSNE(n_components=2, perplexity=30, n_iter=1000, random_state=42)
    Xt = tsne.fit_transform(Xp)
    # plot colored by person (top 6 persons only for clarity)
    unique_ids = np.unique(y)
    top_ids = unique_ids[:6]
    plt.figure(figsize=(10,8))
    for pid in top_ids:
        idx = y == pid
        plt.scatter(Xt[idx,0], Xt[idx,1], label=f"{pid} ({names[idx][0]})", alpha=0.7, s=30)
    plt.legend()
    plt.title("t-SNE of face embeddings (top persons)")
    plt.savefig("eda_tsne.png")
    print("Saved eda_tsne.png")
    # variance explained by PCA
    var = pca.explained_variance_ratio_.sum()
    print("PCA variance explained (50 comps):", var)

if __name__ == "__main__":
    main()




    