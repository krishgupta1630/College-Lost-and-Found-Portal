import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient
from backend.app.main import app

def run_tests():
    client = TestClient(app)

    # 1. Health check
    res = client.get("/api/health")
    assert res.status_code == 200, res.text
    print("[PASS] Health OK:", res.json())

    # 2. List items
    res = client.get("/api/items")
    assert res.status_code == 200, res.text
    data = res.json()
    assert "items" in data
    print(f"[PASS] Items listed OK: total={data['total']}")

    # 3. Filter items by type
    res = client.get("/api/items?type=lost")
    assert res.status_code == 200, res.text
    lost_items = res.json()["items"]
    assert all(it["type"] == "lost" for it in lost_items)
    print(f"[PASS] Filter by type 'lost' OK: count={len(lost_items)}")

    # 4. Search items
    res = client.get("/api/items?q=Calculator")
    assert res.status_code == 200, res.text
    assert len(res.json()["items"]) >= 1
    print("[PASS] Search items OK")

    # 5. Metadata endpoints
    res = client.get("/api/items/meta/categories")
    assert res.status_code == 200
    assert len(res.json()) > 0
    print(f"[PASS] Categories list OK ({len(res.json())} categories)")

    # 6. Create new item
    create_payload = {
        "type": "found",
        "title": "Black Scientific Casio Calculator",
        "description": "Found on table 12 in study lounge. Has small sticker with 'Room 302'.",
        "category": "Electronics & Gadgets",
        "location": "Science & Engineering Complex",
        "date": "2026-10-14",
        "contact_info": "sec-frontdesk@campus.edu",
        "reporter_name": "Front Desk Staff",
        "status": "active"
    }
    res = client.post("/api/items", json=create_payload)
    assert res.status_code == 201, res.text
    created_item = res.json()
    created_id = created_item["id"]
    print(f"[PASS] Create item OK: item_id={created_id}")

    # 7. Submit claim
    claim_payload = {
        "item_id": created_id,
        "claimer_name": "Maya Lin",
        "claimer_contact": "maya.lin@campus.edu | 555-0144",
        "proof": "I left this calculator during my physics lab. My name is written in pencil inside the battery compartment cover."
    }
    res = client.post("/api/claims", json=claim_payload)
    assert res.status_code == 201, res.text
    claim = res.json()
    claim_id = claim["id"]
    print(f"[PASS] Submit claim OK: claim_id={claim_id}")

    # 8. Admin login
    login_res = client.post("/api/admin/login", json={"username": "admin", "password": "admin123"})
    assert login_res.status_code == 200, login_res.text
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    print("[PASS] Admin login OK: JWT token generated")

    # 9. Admin view claims
    res = client.get("/api/admin/claims", headers=headers)
    assert res.status_code == 200
    claims_list = res.json()
    assert any(c["id"] == claim_id for c in claims_list)
    print(f"[PASS] Admin claims list OK: count={len(claims_list)}")

    # 10. Admin approve claim
    res = client.patch(
        f"/api/admin/claims/{claim_id}",
        json={"status": "approved", "admin_notes": "Claimant verified battery compartment writing.", "mark_item_returned": True},
        headers=headers
    )
    assert res.status_code == 200
    assert res.json()["status"] == "approved"
    print("[PASS] Admin claim approval OK (Item marked returned)")

    # 11. Admin view dashboard stats
    res = client.get("/api/admin/stats", headers=headers)
    assert res.status_code == 200
    stats = res.json()
    print("[PASS] Admin dashboard stats OK:", stats)

    # 12. Admin mark item status directly
    res = client.patch(f"/api/admin/items/{created_id}/status?status_val=claimed", headers=headers)
    assert res.status_code == 200
    print("[PASS] Admin item status update OK")

    # 13. Admin delete item
    res = client.delete(f"/api/admin/items/{created_id}", headers=headers)
    assert res.status_code == 200
    print("[PASS] Admin delete item OK")

    print("\n==========================================")
    print(" ALL 13 BACKEND API TESTS PASSED 100%! ")
    print("==========================================")

if __name__ == "__main__":
    run_tests()
