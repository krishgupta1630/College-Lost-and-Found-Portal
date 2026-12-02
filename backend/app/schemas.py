from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field
from .models import ItemBase, ClaimBase

# Item Schemas
class ItemCreate(ItemBase):
    pass

class ItemUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    location: Optional[str] = None
    date: Optional[str] = None
    image_path: Optional[str] = None
    contact_info: Optional[str] = None
    reporter_name: Optional[str] = None
    status: Optional[str] = None

class ItemRead(ItemBase):
    id: int
    created_at: datetime
    claims_count: int = 0

class ItemListResponse(BaseModel):
    items: List[ItemRead]
    total: int
    page: int
    limit: int
    pages: int

# Claim Schemas
class ClaimCreate(BaseModel):
    item_id: int
    claimer_name: str = Field(..., min_length=2)
    claimer_contact: str = Field(..., min_length=3)
    proof: str = Field(..., min_length=10, description="Detailed proof of ownership")

class ClaimStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(approved|rejected|pending)$")
    admin_notes: Optional[str] = None
    mark_item_returned: bool = False

class ClaimItemSummary(BaseModel):
    id: int
    title: str
    type: str
    category: str
    location: str
    status: str
    image_path: Optional[str] = None

class ClaimRead(ClaimBase):
    id: int
    created_at: datetime
    item: Optional[ClaimItemSummary] = None

# Admin & Auth Schemas
class AdminLoginRequest(BaseModel):
    username: str
    password: str

class AdminUserRead(BaseModel):
    id: int
    username: str
    full_name: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: AdminUserRead

class DashboardStats(BaseModel):
    total_items: int
    lost_count: int
    found_count: int
    returned_count: int
    active_count: int
    pending_claims_count: int
    approved_claims_count: int
    recent_activity_count: int
