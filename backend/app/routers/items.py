import os
import uuid
import shutil
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, status
from sqlmodel import Session, select, func, or_
from ..database import get_session
from ..models import Item, Claim
from ..schemas import ItemCreate, ItemRead, ItemListResponse, ItemUpdate
from ..config import UPLOAD_DIR, CAMPUS_CATEGORIES, CAMPUS_LOCATIONS

router = APIRouter(prefix="/items", tags=["Items"])

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB

@router.get("", response_model=ItemListResponse)
def list_items(
    type: Optional[str] = Query(None, description="'lost' or 'found'"),
    category: Optional[str] = Query(None, description="Category filter"),
    location: Optional[str] = Query(None, description="Location filter"),
    status: Optional[str] = Query("all", description="'active', 'claimed', 'returned', or 'all'"),
    q: Optional[str] = Query(None, description="Search keyword in title, description, or location"),
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(12, ge=1, le=100, description="Items per page"),
    session: Session = Depends(get_session)
):
    query = select(Item)
    
    # Filter by type (lost/found)
    if type and type.lower() in ["lost", "found"]:
        query = query.where(Item.type == type.lower())
        
    # Filter by category
    if category and category.strip() != "":
        query = query.where(Item.category == category.strip())

    # Filter by location
    if location and location.strip() != "":
        query = query.where(Item.location == location.strip())
        
    # Filter by status
    if status and status.lower() != "all":
        query = query.where(Item.status == status.lower())
    elif not status or status.lower() == "active":
        # default to all if requested all, or if not provided
        pass

    # Search keyword
    if q and q.strip():
        search_term = f"%{q.strip().lower()}%"
        query = query.where(
            or_(
                func.lower(Item.title).like(search_term),
                func.lower(Item.description).like(search_term),
                func.lower(Item.location).like(search_term),
                func.lower(Item.category).like(search_term)
            )
        )

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total = session.exec(count_query).one()

    # Order newest first
    query = query.order_by(Item.created_at.desc())
    
    # Pagination
    offset = (page - 1) * limit
    items_db = session.exec(query.offset(offset).limit(limit)).all()
    
    # Attach claims_count
    result_items: List[ItemRead] = []
    for itm in items_db:
        c_count = session.exec(select(func.count(Claim.id)).where(Claim.item_id == itm.id)).one()
        itm_read = ItemRead(
            id=itm.id,
            type=itm.type,
            title=itm.title,
            description=itm.description,
            category=itm.category,
            location=itm.location,
            date=itm.date,
            image_path=itm.image_path,
            contact_info=itm.contact_info,
            reporter_name=itm.reporter_name,
            status=itm.status,
            created_at=itm.created_at,
            claims_count=c_count
        )
        result_items.append(itm_read)

    pages = (total + limit - 1) // limit if total > 0 else 1

    return ItemListResponse(
        items=result_items,
        total=total,
        page=page,
        limit=limit,
        pages=pages
    )

@router.get("/{item_id}", response_model=ItemRead)
def get_item(item_id: int, session: Session = Depends(get_session)):
    item = session.get(Item, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
        
    c_count = session.exec(select(func.count(Claim.id)).where(Claim.item_id == item.id)).one()
    return ItemRead(
        id=item.id,
        type=item.type,
        title=item.title,
        description=item.description,
        category=item.category,
        location=item.location,
        date=item.date,
        image_path=item.image_path,
        contact_info=item.contact_info,
        reporter_name=item.reporter_name,
        status=item.status,
        created_at=item.created_at,
        claims_count=c_count
    )

@router.post("", response_model=ItemRead, status_code=status.HTTP_201_CREATED)
def create_item(payload: ItemCreate, session: Session = Depends(get_session)):
    if payload.type.lower() not in ["lost", "found"]:
        raise HTTPException(status_code=400, detail="Item type must be either 'lost' or 'found'")

    item = Item(
        type=payload.type.lower(),
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category.strip(),
        location=payload.location.strip(),
        date=payload.date.strip(),
        image_path=payload.image_path,
        contact_info=payload.contact_info.strip(),
        reporter_name=payload.reporter_name.strip() if payload.reporter_name else "Anonymous Student",
        status="active"
    )
    session.add(item)
    session.commit()
    session.refresh(item)

    return ItemRead(
        id=item.id,
        type=item.type,
        title=item.title,
        description=item.description,
        category=item.category,
        location=item.location,
        date=item.date,
        image_path=item.image_path,
        contact_info=item.contact_info,
        reporter_name=item.reporter_name,
        status=item.status,
        created_at=item.created_at,
        claims_count=0
    )

@router.post("/upload-image")
async def upload_image(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Empty filename provided")

    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file extension '{ext}'. Allowed: {', '.join(ALLOWED_IMAGE_EXTENSIONS)}"
        )

    unique_filename = f"{uuid.uuid4().hex[:12]}_{abs(hash(file.filename)) % 10000}{ext}"
    dest_path = UPLOAD_DIR / unique_filename

    try:
        with open(dest_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save uploaded image: {str(e)}")

    return {
        "success": True,
        "image_path": f"/uploads/{unique_filename}",
        "filename": unique_filename
    }

# Helper endpoints for categories and locations
@router.get("/meta/categories", response_model=List[str])
def get_categories():
    return CAMPUS_CATEGORIES

@router.get("/meta/locations", response_model=List[str])
def get_locations():
    return CAMPUS_LOCATIONS
