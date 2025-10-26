# Design Notes

## Embedding model
- InsightFace (antelope model) used for robust embeddings.
- For GPU enablement, set USE_CUDA=1.

## Similarity search
- Small scale: naive DB linear scan (implemented).
- Large scale: use FAISS or Annoy for fast nearest neighbor.

## Classifier
- SVM trained on PCA-reduced embeddings (script provided).
- For many classes, use an epoch-trained classifier (lightweight MLP) or softmax head.

## Attendance
- Attendance entries stored in PostgreSQL table `attendance`.
- Cooldown logic implemented in realtime script to prevent duplicate logs.

## Privacy & Security
- Collect consent.
- Store minimal metadata; embeddings are irreversible in practice but still treat as sensitive.
- Encrypt storage and use HTTPS in production.
