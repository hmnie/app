from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
from bson import ObjectId

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Settings
JWT_SECRET = os.environ.get('JWT_SECRET', 'simsim-delivery-secret-key-2024')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

security = HTTPBearer()

app = FastAPI(title="سمسم للتوصيل API")
api_router = APIRouter(prefix="/api")

# ============== MODELS ==============

class UserCreate(BaseModel):
    username: str
    password: str
    role: str = "dispatcher"  # admin or dispatcher
    name: str

class UserLogin(BaseModel):
    username: str
    password: str

class UserResponse(BaseModel):
    id: str
    username: str
    role: str
    name: str
    created_at: str

class DriverCreate(BaseModel):
    name: str
    phone: str
    address: Optional[str] = ""
    bike_details: Optional[str] = ""
    documents: Optional[List[str]] = []
    notes: Optional[str] = ""

class DriverUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    bike_details: Optional[str] = None
    status: Optional[str] = None
    documents: Optional[List[str]] = None
    notes: Optional[str] = None

class DriverResponse(BaseModel):
    id: str
    name: str
    phone: str
    address: str
    bike_details: str
    status: str
    documents: List[str]
    notes: str
    total_points: int
    total_earnings: float
    balance: float
    vacations_used: int
    created_at: str

class PointsCreate(BaseModel):
    driver_id: str
    order_points: int = 0
    daily_tax_points: int = 0
    reason: Optional[str] = ""

class FinanceCreate(BaseModel):
    driver_id: str
    amount: float
    type: str  # bonus or fine
    reason: str

class ExpenseCreate(BaseModel):
    amount: float
    description: str
    category: str  # fuel, maintenance, rent, credit, other

class AttendanceUpdate(BaseModel):
    driver_id: str
    status: str  # active, vacation, absent

class PaymentCreate(BaseModel):
    driver_id: str
    amount: float
    notes: Optional[str] = ""

# ============== AUTH HELPERS ==============

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="مستخدم غير موجود")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="انتهت صلاحية الجلسة")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="رمز غير صالح")

async def admin_required(user = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="صلاحيات المدير مطلوبة")
    return user

async def log_action(admin_id: str, admin_name: str, action: str, details: str = ""):
    log_entry = {
        "id": str(uuid.uuid4()),
        "admin_id": admin_id,
        "admin_name": admin_name,
        "action": action,
        "details": details,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.audit_logs.insert_one(log_entry)

# ============== AUTH ROUTES ==============

@api_router.post("/auth/register", response_model=UserResponse)
async def register(user_data: UserCreate):
    existing = await db.users.find_one({"username": user_data.username})
    if existing:
        raise HTTPException(status_code=400, detail="اسم المستخدم موجود مسبقاً")
    
    user = {
        "id": str(uuid.uuid4()),
        "username": user_data.username,
        "password": hash_password(user_data.password),
        "role": user_data.role,
        "name": user_data.name,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user)
    
    return UserResponse(
        id=user["id"],
        username=user["username"],
        role=user["role"],
        name=user["name"],
        created_at=user["created_at"]
    )

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    user = await db.users.find_one({"username": credentials.username}, {"_id": 0})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="بيانات الدخول غير صحيحة")
    
    token = create_token(user["id"], user["role"])
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "username": user["username"],
            "role": user["role"],
            "name": user["name"]
        }
    }

@api_router.get("/auth/me")
async def get_me(user = Depends(get_current_user)):
    return {
        "id": user["id"],
        "username": user["username"],
        "role": user["role"],
        "name": user["name"]
    }

# ============== DRIVER ROUTES ==============

@api_router.post("/drivers", response_model=DriverResponse)
async def create_driver(driver_data: DriverCreate, user = Depends(get_current_user)):
    driver = {
        "id": str(uuid.uuid4()),
        "name": driver_data.name,
        "phone": driver_data.phone,
        "address": driver_data.address or "",
        "bike_details": driver_data.bike_details or "",
        "status": "active",
        "documents": driver_data.documents or [],
        "notes": driver_data.notes or "",
        "total_points": 0,
        "total_earnings": 0.0,
        "balance": 0.0,
        "vacations_used": 0,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.drivers.insert_one(driver)
    await log_action(user["id"], user["name"], "إضافة سائق", f"تمت إضافة السائق: {driver_data.name}")
    
    return DriverResponse(**{k: v for k, v in driver.items() if k != "_id"})

@api_router.get("/drivers", response_model=List[DriverResponse])
async def get_drivers(user = Depends(get_current_user)):
    drivers = await db.drivers.find({}, {"_id": 0}).to_list(1000)
    return [DriverResponse(**d) for d in drivers]

@api_router.get("/drivers/{driver_id}", response_model=DriverResponse)
async def get_driver(driver_id: str, user = Depends(get_current_user)):
    driver = await db.drivers.find_one({"id": driver_id}, {"_id": 0})
    if not driver:
        raise HTTPException(status_code=404, detail="السائق غير موجود")
    return DriverResponse(**driver)

@api_router.put("/drivers/{driver_id}", response_model=DriverResponse)
async def update_driver(driver_id: str, driver_data: DriverUpdate, user = Depends(get_current_user)):
    driver = await db.drivers.find_one({"id": driver_id})
    if not driver:
        raise HTTPException(status_code=404, detail="السائق غير موجود")
    
    update_data = {k: v for k, v in driver_data.model_dump().items() if v is not None}
    if update_data:
        await db.drivers.update_one({"id": driver_id}, {"$set": update_data})
        await log_action(user["id"], user["name"], "تعديل سائق", f"تم تعديل بيانات السائق: {driver['name']}")
    
    updated = await db.drivers.find_one({"id": driver_id}, {"_id": 0})
    return DriverResponse(**updated)

@api_router.delete("/drivers/{driver_id}")
async def delete_driver(driver_id: str, user = Depends(get_current_user)):
    driver = await db.drivers.find_one({"id": driver_id})
    if not driver:
        raise HTTPException(status_code=404, detail="السائق غير موجود")
    
    await db.drivers.delete_one({"id": driver_id})
    await db.points.delete_many({"driver_id": driver_id})
    await db.finance.delete_many({"driver_id": driver_id})
    await log_action(user["id"], user["name"], "حذف سائق", f"تم حذف السائق: {driver['name']}")
    
    return {"message": "تم حذف السائق بنجاح"}

@api_router.put("/drivers/{driver_id}/attendance")
async def update_attendance(driver_id: str, attendance: AttendanceUpdate, user = Depends(get_current_user)):
    driver = await db.drivers.find_one({"id": driver_id})
    if not driver:
        raise HTTPException(status_code=404, detail="السائق غير موجود")
    
    update_data = {"status": attendance.status}
    if attendance.status == "vacation":
        update_data["vacations_used"] = driver.get("vacations_used", 0) + 1
    
    await db.drivers.update_one({"id": driver_id}, {"$set": update_data})
    
    # Record attendance log
    attendance_log = {
        "id": str(uuid.uuid4()),
        "driver_id": driver_id,
        "driver_name": driver["name"],
        "status": attendance.status,
        "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.attendance.insert_one(attendance_log)
    await log_action(user["id"], user["name"], "تحديث حضور", f"تم تحديث حالة {driver['name']} إلى {attendance.status}")
    
    return {"message": "تم تحديث الحضور"}

# ============== POINTS ROUTES ==============

@api_router.post("/points")
async def add_points(points_data: PointsCreate, user = Depends(get_current_user)):
    driver = await db.drivers.find_one({"id": points_data.driver_id})
    if not driver:
        raise HTTPException(status_code=404, detail="السائق غير موجود")
    
    total_points = points_data.order_points + points_data.daily_tax_points
    amount = total_points * 250  # 250 دينار لكل نقطة
    
    point_record = {
        "id": str(uuid.uuid4()),
        "driver_id": points_data.driver_id,
        "driver_name": driver["name"],
        "order_points": points_data.order_points,
        "daily_tax_points": points_data.daily_tax_points,
        "total_points": total_points,
        "amount": amount,
        "reason": points_data.reason or "",
        "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "added_by": user["name"]
    }
    await db.points.insert_one(point_record)
    
    # Update driver totals
    await db.drivers.update_one(
        {"id": points_data.driver_id},
        {
            "$inc": {
                "total_points": total_points,
                "total_earnings": amount,
                "balance": amount
            }
        }
    )
    
    await log_action(user["id"], user["name"], "إضافة نقاط", 
                    f"تمت إضافة {total_points} نقطة للسائق {driver['name']}")
    
    return {"message": "تمت إضافة النقاط بنجاح", "points_added": total_points, "amount": amount}

@api_router.get("/points")
async def get_all_points(user = Depends(get_current_user)):
    points = await db.points.find({}, {"_id": 0}).sort("timestamp", -1).to_list(1000)
    return points

@api_router.get("/points/driver/{driver_id}")
async def get_driver_points(driver_id: str, user = Depends(get_current_user)):
    points = await db.points.find({"driver_id": driver_id}, {"_id": 0}).sort("timestamp", -1).to_list(1000)
    return points

@api_router.get("/points/today")
async def get_today_points(user = Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    points = await db.points.find({"date": today}, {"_id": 0}).to_list(1000)
    return points

@api_router.delete("/points/{point_id}")
async def delete_point(point_id: str, user = Depends(get_current_user)):
    point = await db.points.find_one({"id": point_id})
    if not point:
        raise HTTPException(status_code=404, detail="السجل غير موجود")
    
    # Revert driver totals
    await db.drivers.update_one(
        {"id": point["driver_id"]},
        {
            "$inc": {
                "total_points": -point["total_points"],
                "total_earnings": -point["amount"],
                "balance": -point["amount"]
            }
        }
    )
    
    await db.points.delete_one({"id": point_id})
    await log_action(user["id"], user["name"], "حذف نقاط", 
                    f"تم حذف {point['total_points']} نقطة من {point['driver_name']}")
    
    return {"message": "تم حذف النقاط"}

# ============== FINANCE ROUTES ==============

@api_router.post("/finance")
async def add_finance(finance_data: FinanceCreate, user = Depends(get_current_user)):
    driver = await db.drivers.find_one({"id": finance_data.driver_id})
    if not driver:
        raise HTTPException(status_code=404, detail="السائق غير موجود")
    
    finance_record = {
        "id": str(uuid.uuid4()),
        "driver_id": finance_data.driver_id,
        "driver_name": driver["name"],
        "amount": finance_data.amount,
        "type": finance_data.type,
        "reason": finance_data.reason,
        "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "added_by": user["name"]
    }
    await db.finance.insert_one(finance_record)
    
    # Update driver balance
    balance_change = finance_data.amount if finance_data.type == "bonus" else -finance_data.amount
    await db.drivers.update_one(
        {"id": finance_data.driver_id},
        {"$inc": {"balance": balance_change}}
    )
    
    action_type = "مكافأة" if finance_data.type == "bonus" else "خصم"
    await log_action(user["id"], user["name"], f"إضافة {action_type}", 
                    f"تمت إضافة {action_type} بقيمة {finance_data.amount} للسائق {driver['name']}")
    
    return {"message": f"تمت إضافة ال{action_type} بنجاح"}

@api_router.get("/finance")
async def get_all_finance(user = Depends(get_current_user)):
    finance = await db.finance.find({}, {"_id": 0}).sort("timestamp", -1).to_list(1000)
    return finance

@api_router.get("/finance/driver/{driver_id}")
async def get_driver_finance(driver_id: str, user = Depends(get_current_user)):
    finance = await db.finance.find({"driver_id": driver_id}, {"_id": 0}).sort("timestamp", -1).to_list(1000)
    return finance

@api_router.delete("/finance/{finance_id}")
async def delete_finance(finance_id: str, user = Depends(get_current_user)):
    finance = await db.finance.find_one({"id": finance_id})
    if not finance:
        raise HTTPException(status_code=404, detail="السجل غير موجود")
    
    # Revert driver balance
    balance_change = -finance["amount"] if finance["type"] == "bonus" else finance["amount"]
    await db.drivers.update_one(
        {"id": finance["driver_id"]},
        {"$inc": {"balance": balance_change}}
    )
    
    await db.finance.delete_one({"id": finance_id})
    await log_action(user["id"], user["name"], "حذف مالية", 
                    f"تم حذف سجل مالي من {finance['driver_name']}")
    
    return {"message": "تم حذف السجل"}

# ============== PAYMENTS ROUTES ==============

@api_router.post("/payments")
async def add_payment(payment_data: PaymentCreate, user = Depends(get_current_user)):
    driver = await db.drivers.find_one({"id": payment_data.driver_id})
    if not driver:
        raise HTTPException(status_code=404, detail="السائق غير موجود")
    
    payment_record = {
        "id": str(uuid.uuid4()),
        "driver_id": payment_data.driver_id,
        "driver_name": driver["name"],
        "amount": payment_data.amount,
        "notes": payment_data.notes or "",
        "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "added_by": user["name"]
    }
    await db.payments.insert_one(payment_record)
    
    # Reduce driver balance
    await db.drivers.update_one(
        {"id": payment_data.driver_id},
        {"$inc": {"balance": -payment_data.amount}}
    )
    
    await log_action(user["id"], user["name"], "تسديد مستحقات", 
                    f"تم تسديد {payment_data.amount} للسائق {driver['name']}")
    
    return {"message": "تم تسجيل التسديد بنجاح"}

@api_router.get("/payments")
async def get_all_payments(user = Depends(get_current_user)):
    payments = await db.payments.find({}, {"_id": 0}).sort("timestamp", -1).to_list(1000)
    return payments

@api_router.get("/payments/driver/{driver_id}")
async def get_driver_payments(driver_id: str, user = Depends(get_current_user)):
    payments = await db.payments.find({"driver_id": driver_id}, {"_id": 0}).sort("timestamp", -1).to_list(1000)
    return payments

# ============== EXPENSES ROUTES ==============

@api_router.post("/expenses")
async def add_expense(expense_data: ExpenseCreate, user = Depends(admin_required)):
    expense = {
        "id": str(uuid.uuid4()),
        "amount": expense_data.amount,
        "description": expense_data.description,
        "category": expense_data.category,
        "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "added_by": user["name"]
    }
    await db.expenses.insert_one(expense)
    await log_action(user["id"], user["name"], "إضافة مصروف", 
                    f"تمت إضافة مصروف: {expense_data.description} بقيمة {expense_data.amount}")
    
    return {"message": "تمت إضافة المصروف بنجاح"}

@api_router.get("/expenses")
async def get_expenses(user = Depends(get_current_user)):
    expenses = await db.expenses.find({}, {"_id": 0}).sort("timestamp", -1).to_list(1000)
    return expenses

@api_router.delete("/expenses/{expense_id}")
async def delete_expense(expense_id: str, user = Depends(admin_required)):
    expense = await db.expenses.find_one({"id": expense_id})
    if not expense:
        raise HTTPException(status_code=404, detail="المصروف غير موجود")
    
    await db.expenses.delete_one({"id": expense_id})
    await log_action(user["id"], user["name"], "حذف مصروف", 
                    f"تم حذف مصروف: {expense['description']}")
    
    return {"message": "تم حذف المصروف"}

# ============== DASHBOARD/REPORTS ==============

@api_router.get("/dashboard/stats")
async def get_dashboard_stats(user = Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    # Driver stats
    total_drivers = await db.drivers.count_documents({})
    active_drivers = await db.drivers.count_documents({"status": "active"})
    
    # Today's points
    today_points = await db.points.find({"date": today}, {"_id": 0}).to_list(1000)
    total_today_points = sum(p["total_points"] for p in today_points)
    total_today_amount = sum(p["amount"] for p in today_points)
    
    # Total earnings
    all_points = await db.points.find({}, {"_id": 0}).to_list(10000)
    total_company_earnings = sum(p["amount"] for p in all_points)
    
    # Total expenses
    all_expenses = await db.expenses.find({}, {"_id": 0}).to_list(1000)
    total_expenses = sum(e["amount"] for e in all_expenses)
    
    # Net profit
    net_profit = total_company_earnings - total_expenses
    
    # Drivers with debt (positive balance means company owes driver)
    drivers_with_debt = await db.drivers.find({"balance": {"$gt": 0}}, {"_id": 0}).to_list(100)
    total_debt = sum(d["balance"] for d in drivers_with_debt)
    
    return {
        "total_drivers": total_drivers,
        "active_drivers": active_drivers,
        "today_points": total_today_points,
        "today_amount": total_today_amount,
        "total_company_earnings": total_company_earnings,
        "total_expenses": total_expenses,
        "net_profit": net_profit,
        "drivers_with_debt": len(drivers_with_debt),
        "total_debt": total_debt
    }

@api_router.get("/dashboard/ranking")
async def get_driver_ranking(user = Depends(get_current_user)):
    drivers = await db.drivers.find({}, {"_id": 0}).to_list(1000)
    # Sort by total points descending
    ranked = sorted(drivers, key=lambda x: x.get("total_points", 0), reverse=True)
    return ranked

@api_router.get("/dashboard/vacations")
async def get_vacation_stats(user = Depends(get_current_user)):
    drivers = await db.drivers.find({}, {"_id": 0}).to_list(1000)
    # Sort by vacations used descending
    vacation_ranked = sorted(drivers, key=lambda x: x.get("vacations_used", 0), reverse=True)
    return vacation_ranked

@api_router.get("/dashboard/debts")
async def get_debts(user = Depends(get_current_user)):
    # Drivers with positive balance (company owes them)
    drivers = await db.drivers.find({"balance": {"$gt": 0}}, {"_id": 0}).to_list(100)
    return sorted(drivers, key=lambda x: x.get("balance", 0), reverse=True)

# ============== AUDIT LOG ==============

@api_router.get("/audit-logs")
async def get_audit_logs(user = Depends(admin_required)):
    logs = await db.audit_logs.find({}, {"_id": 0}).sort("timestamp", -1).to_list(500)
    return logs

# ============== NOTIFICATIONS ==============

@api_router.get("/notifications")
async def get_notifications(user = Depends(get_current_user)):
    notifications = await db.notifications.find({}, {"_id": 0}).sort("timestamp", -1).to_list(100)
    return notifications

@api_router.post("/notifications/read/{notification_id}")
async def mark_notification_read(notification_id: str, user = Depends(get_current_user)):
    await db.notifications.update_one({"id": notification_id}, {"$set": {"read": True}})
    return {"message": "تم تحديث الإشعار"}

@api_router.post("/notifications/read-all")
async def mark_all_read(user = Depends(get_current_user)):
    await db.notifications.update_many({}, {"$set": {"read": True}})
    return {"message": "تم تحديث جميع الإشعارات"}

# Helper to create notifications
async def create_notification(title: str, message: str, type: str = "info"):
    notification = {
        "id": str(uuid.uuid4()),
        "title": title,
        "message": message,
        "type": type,
        "read": False,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.notifications.insert_one(notification)

# ============== DAILY TAX POINTS (CRON) ==============

@api_router.post("/cron/daily-tax")
async def add_daily_tax_points(user = Depends(admin_required)):
    """Add 4 daily tax points to all active drivers"""
    active_drivers = await db.drivers.find({"status": "active"}, {"_id": 0}).to_list(1000)
    count = 0
    
    for driver in active_drivers:
        point_record = {
            "id": str(uuid.uuid4()),
            "driver_id": driver["id"],
            "driver_name": driver["name"],
            "order_points": 0,
            "daily_tax_points": 4,
            "total_points": 4,
            "amount": 1000,  # 4 * 250
            "reason": "جباية يومية تلقائية",
            "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "added_by": "النظام"
        }
        await db.points.insert_one(point_record)
        
        await db.drivers.update_one(
            {"id": driver["id"]},
            {
                "$inc": {
                    "total_points": 4,
                    "total_earnings": 1000,
                    "balance": 1000
                }
            }
        )
        count += 1
    
    await log_action(user["id"], user["name"], "جباية يومية", 
                    f"تمت إضافة الجباية اليومية لـ {count} سائق")
    await create_notification("جباية يومية", f"تمت إضافة 4 نقاط جباية لـ {count} سائق مداوم", "success")
    
    return {"message": f"تمت إضافة الجباية اليومية لـ {count} سائق"}

# ============== SEEDING ==============

@api_router.post("/seed")
async def seed_data():
    """Seed initial admin user"""
    existing = await db.users.find_one({"username": "admin"})
    if existing:
        return {"message": "البيانات موجودة مسبقاً"}
    
    admin = {
        "id": str(uuid.uuid4()),
        "username": "admin",
        "password": hash_password("admin123"),
        "role": "admin",
        "name": "المدير العام",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(admin)
    
    dispatcher = {
        "id": str(uuid.uuid4()),
        "username": "dispatcher",
        "password": hash_password("dispatcher123"),
        "role": "dispatcher",
        "name": "المشرف",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(dispatcher)
    
    return {"message": "تم إنشاء المستخدمين الأساسيين", 
            "admin": {"username": "admin", "password": "admin123"},
            "dispatcher": {"username": "dispatcher", "password": "dispatcher123"}}

# ============== ROOT ==============

@api_router.get("/")
async def root():
    return {"message": "مرحباً بك في نظام سمسم للتوصيل"}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
