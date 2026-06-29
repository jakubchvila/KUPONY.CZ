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
    is_vip: bool = False
    shared_count: int = 0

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
    is_redeemed: bool = False
    redeemed_at: Optional[str] = None
    vip_bonus_applied: bool = False
    effective_discount_percent: int = 0
    effective_discounted_price: Optional[float] = None


VIP_BONUS = 10
VIP_DISCOUNT_CAP = 90


def apply_vip(coupon_dict: dict, is_vip: bool) -> dict:
    base = coupon_dict["discount_percent"]
    if is_vip:
        effective = min(base + VIP_BONUS, VIP_DISCOUNT_CAP)
    else:
        effective = base
    eff_price = None
    if coupon_dict.get("original_price"):
        eff_price = round(coupon_dict["original_price"] * (1 - effective / 100), 0)
    coupon_dict["vip_bonus_applied"] = is_vip
    coupon_dict["effective_discount_percent"] = effective
    coupon_dict["effective_discounted_price"] = eff_price
    return coupon_dict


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
        "is_vip": False,
        "shared_count": 0,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(user_doc)
    access = create_access_token(user_id, email)
    refresh = create_refresh_token(user_id)
    set_auth_cookies(response, access, refresh)
    return UserOut(id=user_id, email=email, name=body.name.strip(), role="user", is_vip=False, shared_count=0)

@api.post("/auth/login", response_model=UserOut)
async def login(body: LoginRequest, response: Response):
    email = body.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Nesprávný email nebo heslo")
    access = create_access_token(user["id"], email)
    refresh = create_refresh_token(user["id"])
    set_auth_cookies(response, access, refresh)
    return UserOut(
        id=user["id"], email=email, name=user["name"],
        role=user.get("role", "user"),
        is_vip=bool(user.get("is_vip", False)),
        shared_count=int(user.get("shared_count", 0)),
    )

@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"ok": True}

@api.get("/auth/me", response_model=UserOut)
async def me(user: dict = Depends(get_current_user)):
    return UserOut(
        id=user["id"], email=user["email"], name=user["name"],
        role=user.get("role", "user"),
        is_vip=bool(user.get("is_vip", False)),
        shared_count=int(user.get("shared_count", 0)),
    )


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

    saved_map = {}
    redeemed_ids = set()
    is_vip = False
    try:
        if request is not None:
            user = await get_current_user(request)
            is_vip = user.get("is_vip", False)
            saved = await db.saved_coupons.find({"user_id": user["id"]}, {"_id": 0}).to_list(1000)
            saved_map = {s["coupon_id"]: s for s in saved}
            redeemed_ids = {cid for cid, s in saved_map.items() if s.get("redeemed")}
    except HTTPException:
        pass

    out = []
    for c in coupons:
        if c["id"] in redeemed_ids:
            continue
        c = apply_vip(c, is_vip)
        s = saved_map.get(c["id"])
        out.append(CouponOut(
            **c,
            is_saved=s is not None,
            is_redeemed=bool(s and s.get("redeemed")),
            redeemed_at=s.get("redeemed_at") if s else None,
        ))
    return out

@api.get("/coupons/{coupon_id}", response_model=CouponOut)
async def get_coupon(coupon_id: str, request: Request):
    c = await db.coupons.find_one({"id": coupon_id}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Kupón nenalezen")
    is_saved = False
    is_redeemed = False
    redeemed_at = None
    is_vip = False
    try:
        user = await get_current_user(request)
        is_vip = user.get("is_vip", False)
        existing = await db.saved_coupons.find_one({"user_id": user["id"], "coupon_id": coupon_id})
        if existing:
            is_saved = True
            is_redeemed = bool(existing.get("redeemed"))
            redeemed_at = existing.get("redeemed_at")
    except HTTPException:
        pass
    c = apply_vip(c, is_vip)
    return CouponOut(**c, is_saved=is_saved, is_redeemed=is_redeemed, redeemed_at=redeemed_at)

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
    is_vip = user.get("is_vip", False)
    saved = await db.saved_coupons.find({"user_id": user["id"]}, {"_id": 0}).to_list(1000)
    ids = [s["coupon_id"] for s in saved]
    if not ids:
        return []
    saved_map = {s["coupon_id"]: s for s in saved}
    coupons = await db.coupons.find({"id": {"$in": ids}}, {"_id": 0}).to_list(1000)
    out = []
    for c in coupons:
        c = apply_vip(c, is_vip)
        s = saved_map.get(c["id"], {})
        out.append(CouponOut(
            **c, is_saved=True,
            is_redeemed=bool(s.get("redeemed")),
            redeemed_at=s.get("redeemed_at"),
        ))
    return out


# ---------- Share + VIP ----------

@api.post("/share/track")
async def track_share(user: dict = Depends(get_current_user)):
    user_doc = await db.users.find_one({"id": user["id"]})
    became_vip = False
    if user_doc and not user_doc.get("is_vip"):
        became_vip = True
        await db.users.update_one(
            {"id": user["id"]},
            {"$set": {"is_vip": True, "vip_since": datetime.now(timezone.utc).isoformat()}, "$inc": {"shared_count": 1}},
        )
    else:
        await db.users.update_one({"id": user["id"]}, {"$inc": {"shared_count": 1}})
    fresh = await db.users.find_one({"id": user["id"]})
    return {
        "ok": True,
        "became_vip": became_vip,
        "is_vip": fresh.get("is_vip", False),
        "shared_count": fresh.get("shared_count", 0),
    }


# ---------- Redemption ----------

@api.post("/coupons/{coupon_id}/redeem")
async def redeem_coupon(coupon_id: str, user: dict = Depends(get_current_user)):
    c = await db.coupons.find_one({"id": coupon_id}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Kupón nenalezen")
    now_iso = datetime.now(timezone.utc).isoformat()
    # Ensure saved record exists, then mark redeemed
    await db.saved_coupons.update_one(
        {"user_id": user["id"], "coupon_id": coupon_id},
        {"$setOnInsert": {"saved_at": now_iso},
         "$set": {"redeemed": True, "redeemed_at": now_iso}},
        upsert=True,
    )
    # Append to redemptions history (append-only)
    await db.redemptions.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "coupon_id": coupon_id,
        "redeemed_at": now_iso,
        "discount_at_redeem": c["discount_percent"],
    })
    return {"ok": True, "redeemed_at": now_iso}


@api.get("/me/redemptions")
async def get_my_redemptions(user: dict = Depends(get_current_user)):
    is_vip = user.get("is_vip", False)
    redemptions = await db.redemptions.find({"user_id": user["id"]}, {"_id": 0}).sort("redeemed_at", -1).to_list(500)
    coupon_ids = [r["coupon_id"] for r in redemptions]
    coupons = {c["id"]: c for c in await db.coupons.find({"id": {"$in": coupon_ids}}, {"_id": 0}).to_list(1000)}
    out = []
    for r in redemptions:
        c = coupons.get(r["coupon_id"])
        if not c:
            continue
        c2 = apply_vip(dict(c), is_vip)
        out.append({
            "redemption_id": r["id"],
            "redeemed_at": r["redeemed_at"],
            "coupon": c2,
        })
    return out


# ---------- Notifications (computed) ----------

@api.get("/me/notifications")
async def get_notifications(user: dict = Depends(get_current_user)):
    saved = await db.saved_coupons.find(
        {"user_id": user["id"], "redeemed": {"$ne": True}}, {"_id": 0}
    ).to_list(1000)
    if not saved:
        return []
    ids = [s["coupon_id"] for s in saved]
    coupons = await db.coupons.find({"id": {"$in": ids}}, {"_id": 0}).to_list(1000)
    now = datetime.now(timezone.utc)
    soon_window = now + timedelta(hours=24)
    notifications = []
    for c in coupons:
        try:
            exp = datetime.fromisoformat(c["expires_at"])
        except Exception:
            continue
        if exp <= now:
            notifications.append({
                "type": "expired",
                "coupon_id": c["id"],
                "title": c["title"],
                "merchant": c["merchant"],
                "expires_at": c["expires_at"],
            })
        elif exp <= soon_window:
            notifications.append({
                "type": "expiring_soon",
                "coupon_id": c["id"],
                "title": c["title"],
                "merchant": c["merchant"],
                "expires_at": c["expires_at"],
            })
    notifications.sort(key=lambda x: x["expires_at"])
    return notifications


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
        "title": "Big Mac menu 30% sleva",
        "description": "Klasické Big Mac menu (Big Mac, hranolky, nápoj) v restauracích McDonald's se slevou 30 % po naskenování QR kódu na pokladně.",
        "merchant": "McDonald's",
        "category": "Jídlo",
        "discount_percent": 30,
        "code": "MCDBIGMAC30",
        "original_price": 199,
        "discounted_price": 139,
        "image_url": "https://images.unsplash.com/photo-1550317138-10000687a72b?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 6,
        "featured": True,
    },
    {
        "title": "ZARA podzimní bunda -50 %",
        "description": "Dámská i pánská přechodová bunda ze ZARA z nové podzimní kolekce se slevou 50 %. Platí online i v prodejnách.",
        "merchant": "ZARA",
        "category": "Móda",
        "discount_percent": 50,
        "code": "ZARAPODZIM50",
        "original_price": 2999,
        "discounted_price": 1499,
        "image_url": "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 48,
        "featured": True,
    },
    {
        "title": "Samsung Galaxy Buds3 Pro -25 %",
        "description": "Špičková bezdrátová sluchátka Samsung Galaxy Buds3 Pro s aktivním potlačením hluku a 360° zvukem. Sleva 25 % po zadání kódu na alza.cz.",
        "merchant": "Alza.cz",
        "category": "Elektronika",
        "discount_percent": 25,
        "code": "BUDS3PRO25",
        "original_price": 6490,
        "discounted_price": 4868,
        "image_url": "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 24,
        "featured": False,
    },
    {
        "title": "Letenky Praha → Řím za polovic",
        "description": "Last minute letenky Smartwings na trase Praha–Řím Fiumicino se slevou 50 %. Platí pro odlety v následujících 30 dnech.",
        "merchant": "Smartwings",
        "category": "Cestování",
        "discount_percent": 50,
        "code": "SMARTROMA50",
        "original_price": 5990,
        "discounted_price": 2995,
        "image_url": "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 12,
        "featured": True,
    },
    {
        "title": "Dune: Part Three — 2+1 vstupenka",
        "description": "Premiéra Dune: Part Three v CineStar. Koupíte dvě vstupenky a třetí dostanete zdarma. Platí na IMAX i klasické projekce.",
        "merchant": "CineStar",
        "category": "Zábava",
        "discount_percent": 33,
        "code": "DUNE3CSTAR",
        "original_price": 450,
        "discounted_price": 300,
        "image_url": "https://images.unsplash.com/photo-1485846234645-a62644f84728?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 72,
        "featured": False,
    },
    {
        "title": "Notino vůně Dior Sauvage -40 %",
        "description": "Pánská vůně Dior Sauvage EDP 100 ml na Notino.cz se slevou 40 % po zadání kódu na pokladně.",
        "merchant": "Notino",
        "category": "Krása",
        "discount_percent": 40,
        "code": "DIORSAUV40",
        "original_price": 3290,
        "discounted_price": 1974,
        "image_url": "https://images.unsplash.com/photo-1523293182086-7651a899d37f?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 96,
        "featured": False,
    },
    {
        "title": "Nike Pegasus 41 -35 %",
        "description": "Pánské i dámské běžecké boty Nike Pegasus 41 se slevou 35 %. Platí v prodejnách Sportisimo a na sportisimo.cz.",
        "merchant": "Sportisimo",
        "category": "Sport",
        "discount_percent": 35,
        "code": "NIKEPEGA35",
        "original_price": 3699,
        "discounted_price": 2404,
        "image_url": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 18,
        "featured": False,
    },
    {
        "title": "Starbucks káva + croissant za 99 Kč",
        "description": "Jakákoliv velikost kávy a čerstvý croissant v provozovnách Starbucks za zvýhodněnou cenu 99 Kč.",
        "merchant": "Starbucks",
        "category": "Jídlo",
        "discount_percent": 45,
        "code": "STARBUCKS99",
        "original_price": 179,
        "discounted_price": 99,
        "image_url": "https://images.unsplash.com/photo-1509042239860-f550ce710b93?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 3,
        "featured": True,
    },
    {
        "title": "Samsung Smart TV 55\" QLED -20 %",
        "description": "Televize Samsung 55QE65Q60D 4K QLED se slevou 20 % na Datart.cz. HDR, Tizen OS a Bixby asistent.",
        "merchant": "Datart",
        "category": "Elektronika",
        "discount_percent": 20,
        "code": "SAMQE65D20",
        "original_price": 22990,
        "discounted_price": 18392,
        "image_url": "https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 36,
        "featured": False,
    },
    {
        "title": "Niceboy HIVE Pins 3 sluchátka -30 %",
        "description": "Bezdrátová sluchátka Niceboy HIVE Pins 3 s aktivním ANC a výdrží 30 hodin. Sleva 30 % na niceboy.com.",
        "merchant": "Niceboy",
        "category": "Elektronika",
        "discount_percent": 30,
        "code": "NICEHIVE30",
        "original_price": 2490,
        "discounted_price": 1743,
        "image_url": "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 14,
        "featured": True,
    },
    {
        "title": "Wellness Karlovy Vary -30 %",
        "description": "Dvoudenní wellness pobyt pro dva v Spa Resort Sanssouci Karlovy Vary s polopenzí a vstupem do bazénu se slevou 30 %.",
        "merchant": "Spa Resort Sanssouci",
        "category": "Cestování",
        "discount_percent": 30,
        "code": "SANSSOUCI30",
        "original_price": 8900,
        "discounted_price": 6230,
        "image_url": "https://images.unsplash.com/photo-1540555700478-4be289fbecef?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 60,
        "featured": False,
    },
    {
        "title": "Sephora make-up sada Maybelline -50 %",
        "description": "Kompletní make-up sada Maybelline New York (řasenka, rtěnka, oční stíny) v prodejnách Sephora se slevou 50 %.",
        "merchant": "Sephora",
        "category": "Krása",
        "discount_percent": 50,
        "code": "SEPHMAYB50",
        "original_price": 1990,
        "discounted_price": 995,
        "image_url": "https://images.unsplash.com/photo-1596462502278-27bfdc403348?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 8,
        "featured": True,
    },
    {
        "title": "Avatar 3: Fire and Ash — vstupenka",
        "description": "Premiéra Avatar 3 v Cinema City. Sleva 30 % na vstupenku na 3D projekce v týdnu po premiéře.",
        "merchant": "Cinema City",
        "category": "Zábava",
        "discount_percent": 30,
        "code": "AVATAR3CC",
        "original_price": 290,
        "discounted_price": 203,
        "image_url": "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 50,
        "featured": False,
    },
    {
        "title": "Adidas Originals mikina -30 %",
        "description": "Klasická mikina Adidas Originals Trefoil Crew Sweat ve více barvách v prodejnách Footshop a na footshop.cz se slevou 30 %.",
        "merchant": "Footshop",
        "category": "Móda",
        "discount_percent": 30,
        "code": "ADITREF30",
        "original_price": 2290,
        "discounted_price": 1603,
        "image_url": "https://images.unsplash.com/photo-1556821840-3a63f95609a7?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 30,
        "featured": False,
    },
    {
        "title": "FitZone členství -25 %",
        "description": "Roční členství ve FitZone se slevou 25 %. Zahrnuje neomezený vstup, skupinové lekce a 1 osobní trenér měsíčně.",
        "merchant": "FitZone",
        "category": "Sport",
        "discount_percent": 25,
        "code": "FITZONE25",
        "original_price": 11990,
        "discounted_price": 8993,
        "image_url": "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
        "hours": 120,
        "featured": False,
    },
]


@app.on_event("startup")
async def startup():
    # indexes
    await db.users.create_index("email", unique=True)
    await db.coupons.create_index("id", unique=True)
    await db.saved_coupons.create_index([("user_id", 1), ("coupon_id", 1)], unique=True)
    await db.redemptions.create_index([("user_id", 1), ("redeemed_at", -1)])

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
