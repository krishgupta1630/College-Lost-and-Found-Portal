from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import Session, select, func
from ..database import get_session
from ..models import AdminUser, Item, Claim
from ..schemas import (
    AdminLoginRequest,
    TokenResponse,
    AdminUserRead,
    ClaimRead,
    ClaimStatusUpdate,
    ClaimItemSummary,
    DashboardStats,
    ItemRead,
    ItemUpdate
)
from ..auth import verify_password, create_access_token, get_current_admin

router = APIRouter(prefix="/admin", tags=["Admin"])

@router.post("/login", response_model=TokenResponse)
def admin_login(payload: AdminLoginRequest, session: Session = Depends(get_session)):
    admin = session.exec(select(AdminUser).where(AdminUser.username == payload.username.strip())).first()
    if not admin or not verify_password(payload.password, admin.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )
    
    access_token = create_access_token(data={"sub": admin.username, "admin_id": admin.id})
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=AdminUserRead(id=admin.id, username=admin.username, full_name=admin.full_name)
    )

@router.get("/me", response_model=AdminUserRead)
def get_current_admin_profile(current_admin: AdminUser = Depends(get_current_admin)):
    return AdminUserRead(
        id=current_admin.id,
        username=current_admin.username,
        full_name=current_admin.full_name
    )

@router.get("/claims", response_model=List[ClaimRead])
def list_all_claims(
    status_filter: Optional[str] = Query(None, description="'pending', 'approved', 'rejected', or all"),
    item_id: Optional[int] = Query(None, description="Filter by item ID"),
    current_admin: AdminUser = Depends(get_current_admin),
    session: Session = Depends(get_session)
):
    query = select(Claim).order_by(Claim.created_at.desc())
    if status_filter and status_filter.lower() != "all":
        query = query.where(Claim.status == status_filter.lower())
    if item_id:
        query = query.where(Claim.item_id == item_id)
        
    claims = session.exec(query).all()
    results: List[ClaimRead] = []

    for c in claims:
        item = session.get(Item, c.item_id)
        item_summary = None
        if item:
            item_summary = ClaimItemSummary(
                id=item.id,
                title=item.title,
                type=item.type,
                category=item.category,
                location=item.location,
                status=item.status,
                image_path=item.image_path
            )
        results.append(ClaimRead(
            id=c.id,
            item_id=c.item_id,
            claimer_name=c.claimer_name,
            claimer_contact=c.claimer_contact,
            proof=c.proof,
            status=c.status,
            admin_notes=c.admin_notes,
            created_at=c.created_at,
            item=item_summary
        ))
    return results

@router.patch("/claims/{claim_id}", response_model=ClaimRead)
def update_claim_status(
    claim_id: int,
    payload: ClaimStatusUpdate,
    current_admin: AdminUser = Depends(get_current_admin),
    session: Session = Depends(get_session)
):
    claim = session.get(Claim, claim_id)
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found")

    item = session.get(Item, claim.item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Associated item not found")

    claim.status = payload.status.lower()
    if payload.admin_notes is not None:
        claim.admin_notes = payload.admin_notes

    # If approving the claim
    if claim.status == "approved":
        if payload.mark_item_returned:
            item.status = "returned"
        else:
            item.status = "claimed"
        session.add(item)
    elif claim.status == "rejected":
        # If no other approved claims, revert to active if needed
        other_approved = session.exec(
            select(Claim).where(Claim.item_id == item.id, Claim.id != claim.id, Claim.status == "approved")
        ).first()
        if not other_approved and item.status == "claimed":
            item.status = "active"
            session.add(item)

    session.add(claim)
    session.commit()
    session.refresh(claim)
    session.refresh(item)

    item_summary = ClaimItemSummary(
        id=item.id,
        title=item.title,
        type=item.type,
        category=item.category,
        location=item.location,
        status=item.status,
        image_path=item.image_path
    )

    return ClaimRead(
        id=claim.id,
        item_id=claim.item_id,
        claimer_name=claim.claimer_name,
        claimer_contact=claim.claimer_contact,
        proof=claim.proof,
        status=claim.status,
        admin_notes=claim.admin_notes,
        created_at=claim.created_at,
        item=item_summary
    )

@router.patch("/items/{item_id}/status")
def update_item_status(
    item_id: int,
    status_val: str = Query(..., pattern="^(active|claimed|returned|closed)$"),
    current_admin: AdminUser = Depends(get_current_admin),
    session: Session = Depends(get_session)
):
    item = session.get(Item, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    item.status = status_val.lower()
    session.add(item)
    session.commit()
    session.refresh(item)

    return {
        "success": True,
        "item_id": item.id,
        "new_status": item.status,
        "message": f"Item status updated to '{item.status}' successfully."
    }

@router.delete("/items/{item_id}")
def delete_item(
    item_id: int,
    current_admin: AdminUser = Depends(get_current_admin),
    session: Session = Depends(get_session)
):
    item = session.get(Item, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    # Delete claims associated with item
    claims = session.exec(select(Claim).where(Claim.item_id == item_id)).all()
    for c in claims:
        session.delete(c)

    session.delete(item)
    session.commit()

    return {
        "success": True,
        "deleted_item_id": item_id,
        "deleted_claims_count": len(claims),
        "message": "Item and all associated claims deleted successfully."
    }

@router.get("/stats", response_model=DashboardStats)
def get_dashboard_stats(
    current_admin: AdminUser = Depends(get_current_admin),
    session: Session = Depends(get_session)
):
    total_items = session.exec(select(func.count(Item.id))).one()
    lost_count = session.exec(select(func.count(Item.id)).where(Item.type == "lost")).one()
    found_count = session.exec(select(func.count(Item.id)).where(Item.type == "found")).one()
    returned_count = session.exec(select(func.count(Item.id)).where(Item.status == "returned")).one()
    active_count = session.exec(select(func.count(Item.id)).where(Item.status == "active")).one()
    
    pending_claims_count = session.exec(select(func.count(Claim.id)).where(Claim.status == "pending")).one()
    approved_claims_count = session.exec(select(func.count(Claim.id)).where(Claim.status == "approved")).one()

    return DashboardStats(
        total_items=total_items,
        lost_count=lost_count,
        found_count=found_count,
        returned_count=returned_count,
        active_count=active_count,
        pending_claims_count=pending_claims_count,
        approved_claims_count=approved_claims_count,
        recent_activity_count=total_items + pending_claims_count
    )
