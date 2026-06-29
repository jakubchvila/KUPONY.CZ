from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import logging
import uuid
import secrets
import bcrypt
import jwt as pyjwt
from datetime import datetime, timezone, timedelta
from typing import List, Optional

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr


# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_ALGORITHM = "HS256"

# ---------- Helpers ----------

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))

def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]

def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=60),
        "type": "access",
    }
    return pyjwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "refresh",
    }
    return pyjwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def set_auth_cookies(response: Response, access: str, refresh: str):
    response.set_cookie("access_token", access, httponly=True, secure=False, samesite="lax", max_age=3600, path="/")
    response.set_cookie("refresh_token", refresh, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Nepřihlášen")
    try:
        payload = pyjwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Neplatný typ tokenu")
        user = await db.users.find_one({"id": payload["sub"]})
        if not user:
            raise HTTPException(status_code=401, detail="Uživatel nenalezen")
        user.pop("_id", None)
        user.pop("password_hash", None)
        return user
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token vypršel")
    except pyjwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Neplatný token")


# ---------- Models ----------

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1)

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: str
    email: str
    name: str
    role: str = "user"

class Coupon(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    merchant: str
    category: str
    discount_percent: int
    code: str
    original_price: Optional[float] = None
    discounted_price: Optional[float] = None
    image_url: str
    expires_at: str  # ISO date
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    featured: bool = False

class CouponOut(Coupon):
    is_saved: bool = False


# ---------- App ----------

app = FastAPI()
api = APIRouter(prefix="/api")


# ---------- Auth Endpoints ----------

@api.post("/auth/register", response_model=UserOut)
async def register(body: RegisterRequest, response: Response):
    email = body.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Tento email je již zaregistrován")
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "email": email,
        "name": body.name.strip(),
        "password_hash": hash_password(body.password),
        "role": "user",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(user_doc)
    access = create_access_token(user_id, email)
    refresh = create_refresh_token(user_id)
    set_auth_cookies(response, access, refresh)
    return UserOut(id=user_id, email=email, name=body.name.strip(), role="user")

@api.post("/auth/login", response_model=UserOut)
async def login(body: LoginRequest, response: Response):
    email = body.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Nesprávný email nebo heslo")
    access = create_access_token(user["id"], email)
    refresh = create_refresh_token(user["id"])
    set_auth_cookies(response, access, refresh)
    return UserOut(id=user["id"], email=email, name=user["name"], role=user.get("role", "user"))

@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"ok": True}

@api.get("/auth/me", response_model=UserOut)
async def me(user: dict = Depends(get_current_user)):
    return UserOut(id=user["id"], email=user["email"], name=user["name"], role=user.get("role", "user"))


# ---------- Coupon Endpoints ----------

@api.get("/coupons", response_model=List[CouponOut])
async def list_coupons(category: Optional[str] = None, search: Optional[str] = None, request: Request = None):
    query = {}
    if category and category.lower() != "vse":
        query["category"] = category
    if search:
        query["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"merchant": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
        ]
    coupons = await db.coupons.find(query, {"_id": 0}).to_list(500)

    saved_ids = set()
    try:
        if request is not None:
            user = await get_current_user(request)
            saved = await db.saved_coupons.find({"user_id": user["id"]}, {"_id": 0, "coupon_id": 1}).to_list(1000)
            saved_ids = {s["coupon_id"] for s in saved}
    except HTTPException:
        pass

    return [CouponOut(**c, is_saved=(c["id"] in saved_ids)) for c in coupons]

@api.get("/coupons/{coupon_id}", response_model=CouponOut)
async def get_coupon(coupon_id: str, request: Request):
    c = await db.coupons.find_one({"id": coupon_id}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Kupón nenalezen")
    is_saved = False
    try:
        user = await get_current_user(request)
        existing = await db.saved_coupons.find_one({"user_id": user["id"], "coupon_id": coupon_id})
        is_saved = existing is not None
    except HTTPException:
        pass
    return CouponOut(**c, is_saved=is_saved)

@api.post("/coupons/{coupon_id}/save")
async def save_coupon(coupon_id: str, user: dict = Depends(get_current_user)):
    c = await db.coupons.find_one({"id": coupon_id}, {"_id": 0, "id": 1})
    if not c:
        raise HTTPException(status_code=404, detail="Kupón nenalezen")
    existing = await db.saved_coupons.find_one({"user_id": user["id"], "coupon_id": coupon_id})
    if existing:
        return {"ok": True, "already": True}
    await db.saved_coupons.insert_one({
        "user_id": user["id"],
        "coupon_id": coupon_id,
        "saved_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"ok": True}

@api.delete("/coupons/{coupon_id}/save")
async def unsave_coupon(coupon_id: str, user: dict = Depends(get_current_user)):
    await db.saved_coupons.delete_one({"user_id": user["id"], "coupon_id": coupon_id})
    return {"ok": True}

@api.get("/me/saved-coupons", response_model=List[CouponOut])
async def get_my_coupons(user: dict = Depends(get_current_user)):
    saved = await db.saved_coupons.find({"user_id": user["id"]}, {"_id": 0}).to_list(1000)
    ids = [s["coupon_id"] for s in saved]
    if not ids:
        return []
    coupons = await db.coupons.find({"id": {"$in": ids}}, {"_id": 0}).to_list(1000)
    return [CouponOut(**c, is_saved=True) for c in coupons]


@api.get("/categories")
async def get_categories():
    return [
        {"key": "Jídlo", "icon": "UtensilsCrossed"},
        {"key": "Móda", "icon": "Shirt"},
        {"key": "Elektronika", "icon": "Laptop"},
        {"key": "Cestování", "icon": "Plane"},
        {"key": "Zábava", "icon": "Ticket"},
        {"key": "Krása", "icon": "Sparkles"},
        {"key": "Sport", "icon": "Dumbbell"},
    ]


@api.get("/")
async def root():
    return {"message": "Kupóny API"}


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ---------- Seeding ----------

SEED_COUPONS = [
    {
        "title": "30% sleva na celé menu",
        "description": "Užijte si vynikající gurmánský zážitek se slevou 30 % na všechna jídla v restauraci Bistro Modrá. Platí na celou objednávku včetně dezertů.",
        "merchant": "Bistro Modrá",
        "category": "Jídlo",
        "discount_percent": 30,
        "code": "BISTRO30",
        "original_price": 1200,
        "discounted_price": 840,
        "image_url": "https://images.pexels.com/photos/4180049/pexels-photo-4180049.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
        "hours": 6,
        "featured": True,
    },
    {
        "title": "Sleva 50 % na podzimní kolekci",
        "description": "Vybavte se na sezónu se slevou 50 % na všechny kabáty a svetry z nové kolekce.",
        "merchant": "Móda Praha",
        "category": "Móda",
        "discount_percent": 50,
        "code": "PODZIM50",
        "original_price": 3000,
        "discounted_price": 1500,
        "image_url": "https://images.unsplash.com/photo-1532453288672-3a27e9be9efd?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NzR8MHwxfHNlYXJjaHwyfHxtb2Rlcm4lMjBmYXNoaW9uJTIwY2xvdGhpbmd8ZW58MHx8fHwxNzgyNzU3NDU2fDA&ixlib=rb-4.1.0&q=85",
        "hours": 48,
        "featured": True,
    },
    {
        "title": "Bezdrátová sluchátka -25 %",
        "description": "Špičkový zvuk s aktivním potlačením hluku. Sleva 25 % po zadání kódu.",
        "merchant": "TechShop",
        "category": "Elektronika",
        "discount_percent": 25,
        "code": "SOUND25",
        "original_price": 4990,
        "discounted_price": 3742,
        "image_url": "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 24,
        "featured": False,
    },
    {
        "title": "Letenky do Říma za polovic",
        "description": "Last minute letenky Praha–Řím se slevou 50 %. Limitovaná nabídka.",
        "merchant": "FlyEasy",
        "category": "Cestování",
        "discount_percent": 50,
        "code": "ROMA50",
        "original_price": 6000,
        "discounted_price": 3000,
        "image_url": "https://images.unsplash.com/photo-1552832230-c0197dd311b5?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 12,
        "featured": True,
    },
    {
        "title": "2+1 vstupenka do kina",
        "description": "Vezměte přítele zdarma. Při zakoupení dvou vstupenek získáte třetí jako bonus.",
        "merchant": "CineStar",
        "category": "Zábava",
        "discount_percent": 33,
        "code": "KINO21",
        "original_price": 450,
        "discounted_price": 300,
        "image_url": "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 72,
        "featured": False,
    },
    {
        "title": "Kosmetické ošetření -40 %",
        "description": "Hloubkové čištění pleti a hydratační maska se slevou 40 %.",
        "merchant": "Beauty Studio Anna",
        "category": "Krása",
        "discount_percent": 40,
        "code": "GLOW40",
        "original_price": 1800,
        "discounted_price": 1080,
        "image_url": "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 96,
        "featured": False,
    },
    {
        "title": "Členství fitness -3 měsíce zdarma",
        "description": "Při ročním členství získáte 3 měsíce navíc. Zahrnuje skupinové lekce.",
        "merchant": "FitZone",
        "category": "Sport",
        "discount_percent": 25,
        "code": "FIT3M",
        "original_price": 12000,
        "discounted_price": 9000,
        "image_url": "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 120,
        "featured": False,
    },
    {
        "title": "Káva a dezert za 99 Kč",
        "description": "Akční kombo: jakákoliv káva a dezert dle výběru za zvýhodněnou cenu 99 Kč.",
        "merchant": "Café Lumière",
        "category": "Jídlo",
        "discount_percent": 45,
        "code": "CAFE99",
        "original_price": 180,
        "discounted_price": 99,
        "image_url": "https://images.unsplash.com/photo-1509042239860-f550ce710b93?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 3,
        "featured": True,
    },
    {
        "title": "Smart TV 55\" -20 %",
        "description": "Ultra HD televize s HDR a smart funkcemi se slevou 20 %.",
        "merchant": "TechShop",
        "category": "Elektronika",
        "discount_percent": 20,
        "code": "TV20",
        "original_price": 18000,
        "discounted_price": 14400,
        "image_url": "https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 36,
        "featured": False,
    },
    {
        "title": "Sportovní obuv -35 %",
        "description": "Běžecké boty od předních značek se slevou 35 %.",
        "merchant": "RunStore",
        "category": "Sport",
        "discount_percent": 35,
        "code": "RUN35",
        "original_price": 2800,
        "discounted_price": 1820,
        "image_url": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 18,
        "featured": False,
    },
    {
        "title": "Víkend v lázních -30 %",
        "description": "Dvoudenní wellness pobyt pro dva s plnou penzí.",
        "merchant": "Spa Resort Karlovy Vary",
        "category": "Cestování",
        "discount_percent": 30,
        "code": "SPA30",
        "original_price": 8000,
        "discounted_price": 5600,
        "image_url": "https://images.unsplash.com/photo-1540555700478-4be289fbecef?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 60,
        "featured": False,
    },
    {
        "title": "Make-up sada -50 %",
        "description": "Kompletní make-up sada od prémiové značky se slevou 50 %.",
        "merchant": "Beauty Box",
        "category": "Krása",
        "discount_percent": 50,
        "code": "BEAUTY50",
        "original_price": 2400,
        "discounted_price": 1200,
        "image_url": "https://images.unsplash.com/photo-1522335789203-aaa2f24c4b65?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 8,
        "featured": True,
    },
]


@app.on_event("startup")
async def startup():
    # indexes
    await db.users.create_index("email", unique=True)
    await db.coupons.create_index("id", unique=True)
    await db.saved_coupons.create_index([("user_id", 1), ("coupon_id", 1)], unique=True)

    # seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@kupony.cz")
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": admin_email,
            "name": "Admin",
            "password_hash": hash_password(admin_password),
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })

    # seed coupons
    count = await db.coupons.count_documents({})
    if count == 0:
        now = datetime.now(timezone.utc)
        docs = []
        for s in SEED_COUPONS:
            hours = s.pop("hours")
            expires = (now + timedelta(hours=hours)).isoformat()
            docs.append({
                "id": str(uuid.uuid4()),
                "title": s["title"],
                "description": s["description"],
                "merchant": s["merchant"],
                "category": s["category"],
                "discount_percent": s["discount_percent"],
                "code": s["code"],
                "original_price": s.get("original_price"),
                "discounted_price": s.get("discounted_price"),
                "image_url": s["image_url"],
                "expires_at": expires,
                "created_at": now.isoformat(),
                "featured": s.get("featured", False),
            })
        await db.coupons.insert_many(docs)
        logger.info(f"Seeded {len(docs)} coupons")


@app.on_event("shutdown")
async def shutdown():
    client.close()
