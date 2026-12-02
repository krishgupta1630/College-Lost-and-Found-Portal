import os
from pathlib import Path

# Paths
BASE_DIR = Path(__file__).resolve().parent.parent
WORKSPACE_DIR = BASE_DIR.parent
IS_VERCEL = bool(os.getenv("VERCEL"))
UPLOAD_DIR = Path("/tmp/uploads") if IS_VERCEL else (BASE_DIR / "uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
FRONTEND_DIR = WORKSPACE_DIR / "frontend"

# Database
DATABASE_FILE = Path("/tmp/lost_and_found.db") if IS_VERCEL else (BASE_DIR / "lost_and_found.db")
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DATABASE_FILE}")

# Security & JWT
SECRET_KEY = os.getenv("SECRET_KEY", "campus-lost-and-found-super-secret-key-2026-secure")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

# Default Admin Credentials
ADMIN_DEFAULT_USERNAME = os.getenv("ADMIN_USERNAME", "admin")
ADMIN_DEFAULT_PASSWORD = os.getenv("ADMIN_PASSWORD", "admin123")
ADMIN_DEFAULT_EMAIL = "admin@campus.edu"
ADMIN_DEFAULT_NAME = "Campus Safety & Lost Desk"

# Standard Categories
CAMPUS_CATEGORIES = [
    "Electronics & Gadgets",
    "Student IDs & Cards",
    "Bags & Backpacks",
    "Keys & Keychains",
    "Books & Study Materials",
    "Wallets & Purses",
    "Clothing & Accessories",
    "Water Bottles & Flasks",
    "Eyewear & Glasses",
    "Other Miscellaneous"
]

# Standard Campus Locations
CAMPUS_LOCATIONS = [
    "Central Library (Floors 1-4)",
    "Student Center & Cafeteria",
    "Science & Engineering Complex",
    "Sports Arena & Gymnasium",
    "Main Auditorium",
    "Lecture Hall Complex A",
    "Lecture Hall Complex B",
    "Campus Quad / Central Lawn",
    "Computer Labs (Tech Tower)",
    "Hostel / Dormitories Area",
    "Administrative Building",
    "Campus Parking & Transit Stop"
]
