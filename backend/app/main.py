from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from .config import UPLOAD_DIR, FRONTEND_DIR
from .database import init_db
from .routers import items, claims, admin

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize SQLite database and seed defaults on startup
    init_db()
    yield

app = FastAPI(
    title="College Lost and Found Portal API",
    description="Campus Lost & Found System with real-time search, filters, image uploads, claim submissions, and admin moderation.",
    version="1.0.0",
    lifespan=lifespan
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API Routers
app.include_router(items.router, prefix="/api")
app.include_router(claims.router, prefix="/api")
app.include_router(admin.router, prefix="/api")

@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": "College Lost and Found Portal API",
        "version": "1.0.0"
    }

# Mount uploads static directory
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

# Mount frontend directory for seamless standalone serving
if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
