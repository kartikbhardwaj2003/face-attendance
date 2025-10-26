# scripts/train_classifier.py
import pickle
import numpy as np
from sklearn.svm import SVC
from sklearn.preprocessing import LabelEncoder
from pathlib import Path
from sklearn.decomposition import PCA
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, confusion_matrix

DBP = Path('data/embeddings/db.pkl')
OUT = Path('data/models/svm_classifier.pkl')
OUT.parent.mkdir(parents=True, exist_ok=True)

def train(n_components=2):
    with open(DBP, 'rb') as f:
        db = pickle.load(f)
    X, y = [], []
    for pid, info in db.items():
        for emb in info['embeddings']:
            X.append(emb)
            y.append(pid)
    X = np.array(X); y = np.array(y)
    # PCA (feature reduction)
    pca = PCA(n_components=min(n_components, X.shape[1]))
    X_reduced = pca.fit_transform(X)
    le = LabelEncoder()
    y_enc = le.fit_transform(y)
    X_train, X_test, y_train, y_test = train_test_split(X_reduced, y_enc, test_size=0.2, random_state=42, stratify=y_enc)
    clf = SVC(kernel='linear', probability=True)
    clf.fit(X_train, y_train)
    preds = clf.predict(X_test)
    print("Classification report:")
    print(classification_report(y_test, preds, zero_division=0))
    print("Confusion matrix:")
    print(confusion_matrix(y_test, preds))
    # Save classifier and pca and label encoder
    with open(OUT, 'wb') as f:
        pickle.dump({'clf': clf, 'le': le, 'pca': pca}, f)
    print('Saved classifier to', OUT)

if __name__ == '__main__':
    train()
