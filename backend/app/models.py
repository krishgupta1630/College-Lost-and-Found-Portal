from datetime import datetime, timezone
from typing import Optional, List
from sqlmodel import SQLModel, Field, Relationship

def get_utc_now() -> datetime:
    return datetime.now(timezone.utc)

class ItemBase(SQLModel):
    type: str = Field(index=True, description="'lost' or 'found'")
    title: str = Field(index=True)
    description: str
    category: str = Field(index=True)
    location: str = Field(index=True)
    date: str = Field(index=True, description="Date formatted as YYYY-MM-DD")
    image_path: Optional[str] = Field(default=None)
    contact_info: str = Field(description="Email, phone or social contact")
    reporter_name: Optional[str] = Field(default="Anonymous Student")
    status: str = Field(default="active", index=True, description="'active', 'claimed', 'returned', 'closed'")

class Item(ItemBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    created_at: datetime = Field(default_factory=get_utc_now, index=True)

    # Relationships
    claims: List["Claim"] = Relationship(back_populates="item", sa_relationship_kwargs={"cascade": "all, delete-orphan"})

class ClaimBase(SQLModel):
    item_id: int = Field(foreign_key="item.id", index=True)
    claimer_name: str
    claimer_contact: str
    proof: str = Field(description="Detailed description, distinct marks, serial number, receipts, or secret identifiers")
    status: str = Field(default="pending", index=True, description="'pending', 'approved', 'rejected'")
    admin_notes: Optional[str] = Field(default=None)

class Claim(ClaimBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    created_at: datetime = Field(default_factory=get_utc_now, index=True)

    # Relationship
    item: Optional[Item] = Relationship(back_populates="claims")

class AdminUser(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    username: str = Field(unique=True, index=True)
    hashed_password: str
    full_name: str = Field(default="Campus Administrator")
    created_at: datetime = Field(default_factory=get_utc_now)
