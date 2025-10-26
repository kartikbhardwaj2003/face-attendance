# Face Attendance — Production-ready Face Recognition System

Modern, extendable face recognition attendance system with:
- InsightFace / ArcFace embeddings
- FastAPI backend (REST + WebSocket options)
- PostgreSQL for metadata & attendance logs
- React admin dashboard (skeleton)
- Docker Compose for local dev
- CI pipeline (GitHub Actions) for linting & tests

## Quick start (local)
1. Clone repo and `cd face-attendance`.
2. Build and run:
   docker compose up --build

3. Backend docs: http://localhost:8000/docs
4. Frontend: http://localhost:3000

## Notes
- Set `USE_CUDA=1` if GPU is available for faster embedding computations.
- Ensure consent & privacy procedures are followed.
