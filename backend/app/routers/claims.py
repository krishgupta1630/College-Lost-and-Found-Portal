from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from ..database import get_session
from ..models import Claim, Item
from ..schemas import ClaimCreate, ClaimRead, ClaimItemSummary

router = APIRouter(prefix="/claims", tags=["Claims"])

@router.post("", response_model=ClaimRead, status_code=status.HTTP_201_CREATED)
def submit_claim(payload: ClaimCreate, session: Session = Depends(get_session)):
    item = session.get(Item, payload.item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    if item.status.lower() in ["returned", "closed"]:
        raise HTTPException(
            status_code=400,
            detail=f"This item has already been marked as '{item.status}' and is no longer accepting claims."
        )

    # Check for existing pending claim with the exact same contact
    existing_duplicate = session.exec(
        select(Claim).where(
            Claim.item_id == payload.item_id,
            Claim.claimer_contact == payload.claimer_contact.strip(),
            Claim.status == "pending"
        )
    ).first()
    if existing_duplicate:
        raise HTTPException(
            status_code=400,
            detail="You already have a pending claim submitted for this item. Campus staff will review it shortly."
        )

    new_claim = Claim(
        item_id=payload.item_id,
        claimer_name=payload.claimer_name.strip(),
        claimer_contact=payload.claimer_contact.strip(),
        proof=payload.proof.strip(),
        status="pending"
    )
    session.add(new_claim)
    session.commit()
    session.refresh(new_claim)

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
        id=new_claim.id,
        item_id=new_claim.item_id,
        claimer_name=new_claim.claimer_name,
        claimer_contact=new_claim.claimer_contact,
        proof=new_claim.proof,
        status=new_claim.status,
        admin_notes=new_claim.admin_notes,
        created_at=new_claim.created_at,
        item=item_summary
    )

@router.get("/item/{item_id}/status")
def get_item_claims_status(item_id: int, session: Session = Depends(get_session)):
    item = session.get(Item, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    claims = session.exec(select(Claim).where(Claim.item_id == item_id)).all()
    pending_count = sum(1 for c in claims if c.status == "pending")
    approved_count = sum(1 for c in claims if c.status == "approved")

    return {
        "item_id": item.id,
        "item_title": item.title,
        "item_status": item.status,
        "total_claims": len(claims),
        "pending_claims": pending_count,
        "approved_claims": approved_count,
        "is_claimable": item.status not in ["returned", "closed"]
    }
