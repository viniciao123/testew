from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone, date
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Define Models
class Transaction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    asset_id: str
    transaction_type: Literal["compra", "venda"]
    date: date
    quantity: float
    price: float
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class TransactionCreate(BaseModel):
    asset_id: str
    transaction_type: Literal["compra", "venda"]
    date: date
    quantity: float
    price: float
    notes: Optional[str] = None

class Dividend(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    asset_id: str
    date: date
    amount: float
    dividend_type: Literal["dividendo", "jcp", "amortizacao", "rendimento"]
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DividendCreate(BaseModel):
    asset_id: str
    date: date
    amount: float
    dividend_type: Literal["dividendo", "jcp", "amortizacao", "rendimento"]
    notes: Optional[str] = None

class Asset(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    category: Literal["renda_fixa", "acoes", "fiis", "etfs", "criptomoedas", "outros"]
    quantity: float
    avg_price: float
    current_price: Optional[float] = None
    ticker: Optional[str] = None  # For automatic price fetching
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class AssetCreate(BaseModel):
    name: str
    category: Literal["renda_fixa", "acoes", "fiis", "etfs", "criptomoedas", "outros"]
    quantity: float
    avg_price: float
    current_price: Optional[float] = None
    ticker: Optional[str] = None
    notes: Optional[str] = None

class AssetUpdate(BaseModel):
    name: Optional[str] = None
    quantity: Optional[float] = None
    avg_price: Optional[float] = None
    current_price: Optional[float] = None
    ticker: Optional[str] = None
    notes: Optional[str] = None

# Helper functions for price fetching
async def fetch_stock_price(ticker: str) -> Optional[float]:
    """Fetch stock price from Brapi (Brazilian stocks API)"""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(f"https://brapi.dev/api/quote/{ticker}")
            if response.status_code == 200:
                data = response.json()
                if data.get('results') and len(data['results']) > 0:
                    return data['results'][0].get('regularMarketPrice')
    except Exception as e:
        logging.error(f"Error fetching stock price for {ticker}: {e}")
    return None

async def fetch_crypto_price(crypto_id: str) -> Optional[float]:
    """Fetch crypto price from CoinGecko"""
    try:
        # Map common names to CoinGecko IDs
        crypto_map = {
            'BTC': 'bitcoin',
            'BITCOIN': 'bitcoin',
            'ETH': 'ethereum',
            'ETHEREUM': 'ethereum',
            'BNB': 'binancecoin',
            'SOL': 'solana',
            'SOLANA': 'solana',
            'ADA': 'cardano',
            'CARDANO': 'cardano',
            'XRP': 'ripple',
            'RIPPLE': 'ripple',
            'DOT': 'polkadot',
            'POLKADOT': 'polkadot',
            'DOGE': 'dogecoin',
            'DOGECOIN': 'dogecoin'
        }
        
        coin_id = crypto_map.get(crypto_id.upper(), crypto_id.lower())
        
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                f"https://api.coingecko.com/api/v3/simple/price",
                params={"ids": coin_id, "vs_currencies": "brl"}
            )
            if response.status_code == 200:
                data = response.json()
                if coin_id in data:
                    return data[coin_id].get('brl')
    except Exception as e:
        logging.error(f"Error fetching crypto price for {crypto_id}: {e}")
    return None

# Routes
@api_router.get("/")
async def root():
    return {"message": "Investment Dashboard API"}

@api_router.post("/assets", response_model=Asset)
async def create_asset(asset_input: AssetCreate):
    asset_dict = asset_input.model_dump()
    asset_obj = Asset(**asset_dict)
    
    # Auto-fetch price if ticker provided
    if asset_obj.ticker and not asset_obj.current_price:
        if asset_obj.category in ["acoes", "fiis", "etfs"]:
            price = await fetch_stock_price(asset_obj.ticker)
            if price:
                asset_obj.current_price = price
        elif asset_obj.category == "criptomoedas":
            price = await fetch_crypto_price(asset_obj.ticker)
            if price:
                asset_obj.current_price = price
    
    # Convert to dict and serialize datetime to ISO string for MongoDB
    doc = asset_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    
    await db.assets.insert_one(doc)
    return asset_obj

@api_router.get("/assets", response_model=List[Asset])
async def get_assets(category: Optional[str] = None):
    query = {}
    if category:
        query['category'] = category
    
    assets = await db.assets.find(query, {"_id": 0}).to_list(1000)
    
    # Convert ISO string timestamps back to datetime objects
    for asset in assets:
        if isinstance(asset['created_at'], str):
            asset['created_at'] = datetime.fromisoformat(asset['created_at'])
        if isinstance(asset['updated_at'], str):
            asset['updated_at'] = datetime.fromisoformat(asset['updated_at'])
    
    return assets

@api_router.get("/assets/{asset_id}", response_model=Asset)
async def get_asset(asset_id: str):
    asset = await db.assets.find_one({"id": asset_id}, {"_id": 0})
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    
    if isinstance(asset['created_at'], str):
        asset['created_at'] = datetime.fromisoformat(asset['created_at'])
    if isinstance(asset['updated_at'], str):
        asset['updated_at'] = datetime.fromisoformat(asset['updated_at'])
    
    return asset

@api_router.put("/assets/{asset_id}", response_model=Asset)
async def update_asset(asset_id: str, asset_update: AssetUpdate):
    existing_asset = await db.assets.find_one({"id": asset_id}, {"_id": 0})
    if not existing_asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    
    # Update only provided fields
    update_data = asset_update.model_dump(exclude_unset=True)
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.assets.update_one({"id": asset_id}, {"$set": update_data})
    
    # Fetch updated asset
    updated_asset = await db.assets.find_one({"id": asset_id}, {"_id": 0})
    
    if isinstance(updated_asset['created_at'], str):
        updated_asset['created_at'] = datetime.fromisoformat(updated_asset['created_at'])
    if isinstance(updated_asset['updated_at'], str):
        updated_asset['updated_at'] = datetime.fromisoformat(updated_asset['updated_at'])
    
    return updated_asset

@api_router.delete("/assets/{asset_id}")
async def delete_asset(asset_id: str):
    result = await db.assets.delete_one({"id": asset_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Asset not found")
    return {"message": "Asset deleted successfully"}

@api_router.post("/assets/{asset_id}/refresh-price", response_model=Asset)
async def refresh_asset_price(asset_id: str):
    asset = await db.assets.find_one({"id": asset_id}, {"_id": 0})
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    
    if not asset.get('ticker'):
        raise HTTPException(status_code=400, detail="Asset does not have a ticker")
    
    new_price = None
    if asset['category'] in ["acoes", "fiis", "etfs"]:
        new_price = await fetch_stock_price(asset['ticker'])
    elif asset['category'] == "criptomoedas":
        new_price = await fetch_crypto_price(asset['ticker'])
    
    if new_price:
        await db.assets.update_one(
            {"id": asset_id},
            {"$set": {
                "current_price": new_price,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        asset['current_price'] = new_price
    
    if isinstance(asset['created_at'], str):
        asset['created_at'] = datetime.fromisoformat(asset['created_at'])
    if isinstance(asset['updated_at'], str):
        asset['updated_at'] = datetime.fromisoformat(asset['updated_at'])
    
    return asset

@api_router.post("/assets/refresh-all-prices")
async def refresh_all_prices():
    """Refresh prices for all assets with tickers"""
    assets = await db.assets.find({"ticker": {"$exists": True, "$ne": None}}, {"_id": 0}).to_list(1000)
    
    updated_count = 0
    for asset in assets:
        new_price = None
        if asset['category'] in ["acoes", "fiis", "etfs"]:
            new_price = await fetch_stock_price(asset['ticker'])
        elif asset['category'] == "criptomoedas":
            new_price = await fetch_crypto_price(asset['ticker'])
        
        if new_price:
            await db.assets.update_one(
                {"id": asset['id']},
                {"$set": {
                    "current_price": new_price,
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }}
            )
            updated_count += 1
    
    return {"message": f"Updated prices for {updated_count} assets"}

@api_router.get("/dashboard/summary")
async def get_dashboard_summary():
    """Get dashboard summary statistics"""
    assets = await db.assets.find({}, {"_id": 0}).to_list(1000)
    
    total_invested = 0
    total_current = 0
    by_category = {}
    
    for asset in assets:
        invested = asset['quantity'] * asset['avg_price']
        current = asset['quantity'] * (asset.get('current_price') or asset['avg_price'])
        
        total_invested += invested
        total_current += current
        
        category = asset['category']
        if category not in by_category:
            by_category[category] = {
                'invested': 0,
                'current': 0,
                'count': 0
            }
        
        by_category[category]['invested'] += invested
        by_category[category]['current'] += current
        by_category[category]['count'] += 1
    
    total_gain = total_current - total_invested
    total_gain_percent = (total_gain / total_invested * 100) if total_invested > 0 else 0
    
    return {
        'total_invested': total_invested,
        'total_current': total_current,
        'total_gain': total_gain,
        'total_gain_percent': total_gain_percent,
        'by_category': by_category,
        'total_assets': len(assets)
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()