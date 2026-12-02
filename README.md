# 🎓 College Lost and Found Portal

A modern, responsive, full-stack web application designed for university campuses to help students, faculty, and staff reconnect with lost belongings.

---

## 🛠️ Tech Stack & Architecture

- **Backend**: [FastAPI](https://fastapi.tiangolo.com/), [SQLModel](https://sqlmodel.tiangolo.com/) (SQLAlchemy + Pydantic), and SQLite.
- **Frontend**: Plain HTML5, Modern CSS (custom design system, glassmorphism, responsive grid), and Vanilla JavaScript (ES modules).
- **Authentication**: JWT (JSON Web Tokens) with PBKDF2 HMAC-SHA256 salted password hashing.
- **Storage**: SQLite database (`lost_and_found.db`) + local image upload storage (`backend/uploads/`).

---

## 📁 Project Directory Structure

```text
College Lost and Found Portal/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py             # Config, paths, secret keys, categories & locations
│   │   ├── database.py           # SQLite engine, session generator & database seeder
│   │   ├── models.py             # SQLModel models for Item, Claim, AdminUser
│   │   ├── schemas.py            # Pydantic/SQLModel input/output validation schemas
│   │   ├── auth.py               # Password hashing, JWT creation & admin dependency
│   │   ├── main.py               # FastAPI application, CORS, static mounts & routes
│   │   └── routers/
│   │       ├── __init__.py
│   │       ├── items.py          # Item listings, search, filters & image uploads
│   │       ├── claims.py         # Ownership claim submission & claim status
│   │       └── admin.py          # Admin login, claim review, item moderation & stats
│   ├── uploads/                  # Directory storing user-uploaded item photos
│   ├── requirements.txt          # Python dependencies
│   ├── run.py                    # Server runner script
│   └── test_api.py               # Automated test suite covering all API endpoints
├── frontend/
│   ├── index.html                # Browse page with search, filters, and item card grid
│   ├── report.html               # Form to report lost or found items with image upload
│   ├── item-detail.html          # Detailed view of an item with interactive claim modal
│   ├── admin.html                # Admin moderation dashboard (review claims, inventory)
│   ├── assets/
│   │   └── logo.svg              # Campus Lost & Found logo
│   ├── css/
│   │   └── style.css             # Unified modern CSS design system
│   └── js/
│       ├── api.js                # Shared API client for all backend endpoints
│       ├── common.js             # Shared helpers, toasts, date formatting, mobile nav
│       ├── browse.js             # Browse page controller & search debounce
│       ├── report.js             # Report form validation, drag-and-drop file upload
│       ├── detail.js             # Item detail view & claim submission modal handler
│       └── admin.js              # Admin authentication, claim approvals & inventory
└── README.md
```

---

## 🗄️ Database Tables

### 1. `Item`
| Field | Type | Description |
|---|---|---|
| `id` | Integer (PK) | Unique item identifier |
| `type` | String | `'lost'` or `'found'` |
| `title` | String | Item name/title |
| `description` | Text | Full item description |
| `category` | String | Electronics, IDs & Cards, Keys, Bags, etc. |
| `location` | String | Campus building/hall where lost/found |
| `date` | String | Date formatted as `YYYY-MM-DD` |
| `image_path` | String (optional) | Relative URL to uploaded image (e.g. `/uploads/...`) |
| `contact_info` | String | Reporter email or phone number |
| `reporter_name` | String | Name of reporter or student staff |
| `status` | String | `'active'`, `'claimed'`, `'returned'`, `'closed'` |
| `created_at` | DateTime (UTC) | Creation timestamp |

### 2. `Claim`
| Field | Type | Description |
|---|---|---|
| `id` | Integer (PK) | Unique claim identifier |
| `item_id` | Integer (FK) | Reference to `Item.id` |
| `claimer_name` | String | Name of student claiming item |
| `claimer_contact` | String | Claimer email / phone |
| `proof` | Text | Unique identifiers, serial numbers, distinctive marks |
| `status` | String | `'pending'`, `'approved'`, `'rejected'` |
| `admin_notes` | Text (optional) | Notes entered by campus staff during review |
| `created_at` | DateTime (UTC) | Submission timestamp |

### 3. `AdminUser`
| Field | Type | Description |
|---|---|---|
| `id` | Integer (PK) | Unique admin user ID |
| `username` | String (Unique) | Admin login username |
| `hashed_password` | String | PBKDF2 HMAC-SHA256 salted password hash |
| `full_name` | String | Staff administrator display name |

---

## 🚀 How to Run the Application

### 1. Prerequisites
- Python 3.10+ (Python 3.10, 3.11, 3.12, 3.13, or 3.14)

### 2. Set Up Virtual Environment & Dependencies
In the root directory of the project:

```bash
# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Windows (CMD):
.\venv\Scripts\activate.bat
# macOS / Linux:
source venv/bin/activate

# Install requirements
pip install -r backend/requirements.txt
```

### 3. Start the Server
Run the runner script:

```bash
python backend/run.py
```

Or run via Uvicorn:

```bash
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

The server automatically initializes the SQLite database with:
- **Default Admin Account**:
  - **Username**: `admin`
  - **Password**: `admin123`
- **Initial Campus Items**: 7 sample items (Electronics, IDs, Wallets, Water Bottles, Keys, Books) across campus locations.
- **Initial Demo Claim**: 1 pending claim for testing the admin approval flow.

### 4. Access the Web Portal in Your Browser
- **Browse & Search Portal**: [http://127.0.0.1:8000/](http://127.0.0.1:8000/) or [http://127.0.0.1:8000/index.html](http://127.0.0.1:8000/index.html)
- **Report Item Page**: [http://127.0.0.1:8000/report.html](http://127.0.0.1:8000/report.html)
- **Admin Moderation Dashboard**: [http://127.0.0.1:8000/admin.html](http://127.0.0.1:8000/admin.html)
- **Interactive Swagger API Docs**: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

---

## 🧪 Running the Backend Test Suite

To run the automated backend test suite (testing all 13 core flows):

```bash
python backend/test_api.py
```

---

## 📡 API Endpoints Overview

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/health` | Health check endpoint | Public |
| `GET` | `/api/items` | List items with search, filters & pagination | Public |
| `GET` | `/api/items/{id}` | Get item details and claim count | Public |
| `POST` | `/api/items` | Report a new lost or found item | Public |
| `POST` | `/api/items/upload-image` | Upload item photo (PNG, JPG, WebP) | Public |
| `GET` | `/api/items/meta/categories` | Get campus category list | Public |
| `GET` | `/api/items/meta/locations` | Get campus location list | Public |
| `POST` | `/api/claims` | Submit an ownership claim for an item | Public |
| `GET` | `/api/claims/item/{id}/status` | Check claim status of an item | Public |
| `POST` | `/api/admin/login` | Admin login; returns JWT access token | Public |
| `GET` | `/api/admin/me` | Get current logged-in admin details | Bearer JWT |
| `GET` | `/api/admin/claims` | List claims with item summaries & status filter | Bearer JWT |
| `PATCH`| `/api/admin/claims/{id}` | Approve or reject claim (with admin notes) | Bearer JWT |
| `PATCH`| `/api/admin/items/{id}/status` | Mark item status (`active`, `returned`, etc.) | Bearer JWT |
| `DELETE`| `/api/admin/items/{id}` | Delete item and associated claims | Bearer JWT |
| `GET` | `/api/admin/stats` | Get dashboard counters & activity metrics | Bearer JWT |
