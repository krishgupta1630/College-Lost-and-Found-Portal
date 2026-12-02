import os
from datetime import datetime, timezone
from sqlmodel import SQLModel, create_engine, Session, select
from .config import DATABASE_URL, ADMIN_DEFAULT_USERNAME, ADMIN_DEFAULT_PASSWORD, ADMIN_DEFAULT_NAME
from .models import Item, Claim, AdminUser

engine = create_engine(
    DATABASE_URL,
    echo=False,
    connect_args={"check_same_thread": False}
)

def get_session():
    with Session(engine) as session:
        yield session

def init_db():
    SQLModel.metadata.create_all(engine)
    
    with Session(engine) as session:
        # Seed default Admin if not exists
        admin = session.exec(select(AdminUser).where(AdminUser.username == ADMIN_DEFAULT_USERNAME)).first()
        if not admin:
            from .auth import hash_password
            admin = AdminUser(
                username=ADMIN_DEFAULT_USERNAME,
                hashed_password=hash_password(ADMIN_DEFAULT_PASSWORD),
                full_name=ADMIN_DEFAULT_NAME
            )
            session.add(admin)
            session.commit()
            print(f"[Database] Default admin seeded: username='{ADMIN_DEFAULT_USERNAME}'")

        # Seed sample items if items table is empty
        items_count = session.exec(select(Item)).first()
        if not items_count:
            today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
            sample_items = [
                Item(
                    type="found",
                    title="Matte Black Hydro Flask (32oz)",
                    description="Found on the 3rd floor quiet study zone desk near window #14. Has university hiking club stickers and a small dent near the bottom rim.",
                    category="Water Bottles & Flasks",
                    location="Central Library (Floors 1-4)",
                    date=today_str,
                    image_path=None,
                    contact_info="library-desk@campus.edu",
                    reporter_name="Library Staff Sarah",
                    status="active"
                ),
                Item(
                    type="lost",
                    title="Blue Texas Instruments TI-84 Plus CE Calculator",
                    description="Lost during Calculus II exam in the main lecture hall. Has my initials 'A.R.' engraved on the back slide cover.",
                    category="Electronics & Gadgets",
                    location="Lecture Hall Complex A",
                    date=today_str,
                    image_path=None,
                    contact_info="alex.rivers@college.edu | +1 (555) 234-5678",
                    reporter_name="Alex Rivers",
                    status="active"
                ),
                Item(
                    type="found",
                    title="Student ID & Metro Card (Lanyard)",
                    description="Red campus lanyard with student ID card belonging to 'Liam Chen' and an attached magnetic transit pass.",
                    category="Student IDs & Cards",
                    location="Student Center & Cafeteria",
                    date=today_str,
                    image_path=None,
                    contact_info="security-desk@campus.edu",
                    reporter_name="Cafeteria Security",
                    status="active"
                ),
                Item(
                    type="lost",
                    title="Brown Leather Bifold Wallet",
                    description="Lost near the outdoor basketball courts. Contains state driver's license, debit card, and gym access fob.",
                    category="Wallets & Purses",
                    location="Sports Arena & Gymnasium",
                    date=today_str,
                    image_path=None,
                    contact_info="marcus.v@college.edu",
                    reporter_name="Marcus Vance",
                    status="active"
                ),
                Item(
                    type="found",
                    title="AirPods Pro (2nd Gen) in White Magsafe Case",
                    description="Found tucked in chair cushion of table 4 in the computer lab. Connected name displays as 'Jordan's AirPods'.",
                    category="Electronics & Gadgets",
                    location="Computer Labs (Tech Tower)",
                    date=today_str,
                    image_path=None,
                    contact_info="lab-admin@campus.edu",
                    reporter_name="Lab Tech Dave",
                    status="active"
                ),
                Item(
                    type="found",
                    title="Set of 3 Keys with Brass Eiffel Tower Keychain",
                    description="Includes 2 silver Yale keys, 1 small brass padlock key, and an antique-look Eiffel Tower keychain.",
                    category="Keys & Keychains",
                    location="Campus Quad / Central Lawn",
                    date=today_str,
                    image_path=None,
                    contact_info="campus-lostfound@college.edu",
                    reporter_name="Grounds Keeper Bob",
                    status="active"
                ),
                Item(
                    type="lost",
                    title="Spiral Organic Chemistry Notebook (Green Cover)",
                    description="Green Five-Star 3-subject spiral notebook packed with handwritten reaction mechanism diagrams and exam revision notes.",
                    category="Books & Study Materials",
                    location="Science & Engineering Complex",
                    date=today_str,
                    image_path=None,
                    contact_info="priya.sharma@college.edu",
                    reporter_name="Priya Sharma",
                    status="active"
                )
            ]
            session.add_all(sample_items)
            session.commit()

            # Refresh to get IDs
            for itm in sample_items:
                session.refresh(itm)

            # Add a demo claim for testing the admin approval flow
            demo_claim = Claim(
                item_id=sample_items[4].id,  # AirPods Pro
                claimer_name="Jordan Miller",
                claimer_contact="jordan.m@college.edu | +1 (555) 890-1234",
                proof="My AirPods case has a microscopic scratch near the charging port and the Bluetooth name in my Apple ID device list matches 'Jordan's AirPods' with serial number H3X... registered to my iCloud.",
                status="pending",
                admin_notes=None
            )
            session.add(demo_claim)
            session.commit()
            print("[Database] Seeded 7 campus items and 1 demo claim successfully.")
