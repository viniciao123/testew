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

class MonthlySnapshot(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    year: int
    month: int
    asset_id: str
    quantity: float
    avg_price: float
    avg_price_with_dividends: float
    current_price: float
    total_value: float
    percentage_of_portfolio: float
    monthly_contribution: float = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MonthlySnapshotCreate(BaseModel):
    year: int
    month: int
    asset_id: str
    quantity: float
    avg_price: float
    avg_price_with_dividends: float
    current_price: float
    total_value: float
    percentage_of_portfolio: float
    monthly_contribution: float = 0

class PortfolioSnapshot(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    year: int
    month: int
    total_invested: float
    total_current: float
    total_gain: float
    total_gain_percent: float
    monthly_contribution: float = 0
    growth_without_contribution: float = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PortfolioSnapshotCreate(BaseModel):
    year: int
    month: int
    total_invested: float
    total_current: float
    total_gain: float
    total_gain_percent: float
    monthly_contribution: float = 0
    growth_without_contribution: float = 0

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
async def get_dashboard_summary(start_date: Optional[str] = None, end_date: Optional[str] = None, year: Optional[int] = None):
    """Get dashboard summary statistics with optional date filtering"""
    query = {}
    
    # Build date filter if provided
    if year:
        start_date = f"{year}-01-01"
        end_date = f"{year}-12-31"
    
    assets = await db.assets.find({}, {"_id": 0}).to_list(1000)
    
    total_invested = 0
    total_current = 0
    by_category = {}
    
    for asset in assets:
        # Get transactions for this asset
        trans_query = {"asset_id": asset['id']}
        if start_date or end_date:
            date_filter = {}
            if start_date:
                date_filter["$gte"] = start_date
            if end_date:
                date_filter["$lte"] = end_date
            if date_filter:
                trans_query["date"] = date_filter
        
        transactions = await db.transactions.find(trans_query, {"_id": 0}).to_list(1000)
        
        # Calculate quantity and invested based on transactions
        if transactions:
            qty = 0
            total_invested_asset = 0
            for t in transactions:
                if t['transaction_type'] == 'compra':
                    qty += t['quantity']
                    total_invested_asset += t['quantity'] * t['price']
                else:
                    qty -= t['quantity']
                    total_invested_asset -= t['quantity'] * t['price']
            
            if qty > 0:
                invested = total_invested_asset
                current = qty * (asset.get('current_price') or asset['avg_price'])
            else:
                invested = 0
                current = 0
        else:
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

# Transaction endpoints
@api_router.post("/transactions", response_model=Transaction)
async def create_transaction(transaction_input: TransactionCreate):
    transaction_dict = transaction_input.model_dump()
    
    # Convert date to string for MongoDB (date objects are not supported)
    if isinstance(transaction_dict.get('date'), date):
        transaction_dict['date'] = transaction_dict['date'].isoformat()
    
    transaction_obj = Transaction(**transaction_dict)
    
    doc = transaction_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    # Ensure date is string
    if isinstance(doc.get('date'), date):
        doc['date'] = doc['date'].isoformat()
    
    await db.transactions.insert_one(doc)
    
    # Recalculate asset avg_price and quantity
    await recalculate_asset_stats(transaction_obj.asset_id)
    
    return transaction_obj

@api_router.get("/transactions", response_model=List[Transaction])
async def get_transactions(asset_id: Optional[str] = None, year: Optional[int] = None):
    query = {}
    if asset_id:
        query['asset_id'] = asset_id
    
    if year:
        query['date'] = {
            '$gte': f"{year}-01-01",
            '$lte': f"{year}-12-31"
        }
    
    transactions = await db.transactions.find(query, {"_id": 0}).sort("date", -1).to_list(1000)
    
    for trans in transactions:
        if isinstance(trans['created_at'], str):
            trans['created_at'] = datetime.fromisoformat(trans['created_at'])
        if isinstance(trans['date'], str):
            trans['date'] = date.fromisoformat(trans['date'])
    
    return transactions

@api_router.get("/transactions/by-year/{asset_id}")
async def get_transactions_by_year(asset_id: str):
    """Get transactions grouped by year"""
    transactions = await db.transactions.find({"asset_id": asset_id}, {"_id": 0}).sort("date", -1).to_list(1000)
    
    by_year = {}
    for trans in transactions:
        if isinstance(trans['date'], str):
            year = trans['date'][:4]
        else:
            year = str(trans['date'].year)
        
        if year not in by_year:
            by_year[year] = []
        
        if isinstance(trans['created_at'], str):
            trans['created_at'] = datetime.fromisoformat(trans['created_at'])
        if isinstance(trans['date'], str):
            trans['date'] = date.fromisoformat(trans['date'])
        
        by_year[year].append(trans)
    
    return by_year

@api_router.delete("/transactions/{transaction_id}")
async def delete_transaction(transaction_id: str):
    transaction = await db.transactions.find_one({"id": transaction_id}, {"_id": 0})
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    asset_id = transaction['asset_id']
    
    result = await db.transactions.delete_one({"id": transaction_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    # Recalculate asset stats
    await recalculate_asset_stats(asset_id)
    
    return {"message": "Transaction deleted successfully"}

# Dividend endpoints
@api_router.post("/dividends", response_model=Dividend)
async def create_dividend(dividend_input: DividendCreate):
    dividend_dict = dividend_input.model_dump()
    
    if isinstance(dividend_dict['date'], date):
        dividend_dict['date'] = dividend_dict['date'].isoformat()
    
    dividend_obj = Dividend(**dividend_dict)
    
    doc = dividend_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.dividends.insert_one(doc)
    return dividend_obj

@api_router.get("/dividends", response_model=List[Dividend])
async def get_dividends(asset_id: Optional[str] = None, year: Optional[int] = None, start_date: Optional[str] = None, end_date: Optional[str] = None):
    query = {}
    if asset_id:
        query['asset_id'] = asset_id
    
    if year:
        query['date'] = {
            '$gte': f"{year}-01-01",
            '$lte': f"{year}-12-31"
        }
    elif start_date or end_date:
        date_filter = {}
        if start_date:
            date_filter["$gte"] = start_date
        if end_date:
            date_filter["$lte"] = end_date
        if date_filter:
            query['date'] = date_filter
    
    dividends = await db.dividends.find(query, {"_id": 0}).sort("date", -1).to_list(1000)
    
    for div in dividends:
        if isinstance(div['created_at'], str):
            div['created_at'] = datetime.fromisoformat(div['created_at'])
        if isinstance(div['date'], str):
            div['date'] = date.fromisoformat(div['date'])
    
    return dividends

@api_router.get("/dividends/summary")
async def get_dividends_summary(year: Optional[int] = None, start_date: Optional[str] = None, end_date: Optional[str] = None):
    """Get dividend summary by asset and type"""
    query = {}
    
    if year:
        query['date'] = {
            '$gte': f"{year}-01-01",
            '$lte': f"{year}-12-31"
        }
    elif start_date or end_date:
        date_filter = {}
        if start_date:
            date_filter["$gte"] = start_date
        if end_date:
            date_filter["$lte"] = end_date
        if date_filter:
            query['date'] = date_filter
    
    dividends = await db.dividends.find(query, {"_id": 0}).to_list(1000)
    
    by_asset = {}
    by_type = {}
    total = 0
    
    for div in dividends:
        asset_id = div['asset_id']
        div_type = div['dividend_type']
        amount = div['amount']
        
        if asset_id not in by_asset:
            by_asset[asset_id] = {
                'total': 0,
                'count': 0
            }
        by_asset[asset_id]['total'] += amount
        by_asset[asset_id]['count'] += 1
        
        if div_type not in by_type:
            by_type[div_type] = 0
        by_type[div_type] += amount
        
        total += amount
    
    return {
        'total': total,
        'by_asset': by_asset,
        'by_type': by_type,
        'count': len(dividends)
    }

@api_router.delete("/dividends/{dividend_id}")
async def delete_dividend(dividend_id: str):
    result = await db.dividends.delete_one({"id": dividend_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Dividend not found")
    return {"message": "Dividend deleted successfully"}

# Helper function to recalculate asset statistics
async def recalculate_asset_stats(asset_id: str):
    """Recalculate average price and quantity based on transactions"""
    transactions = await db.transactions.find({"asset_id": asset_id}, {"_id": 0}).sort("date", 1).to_list(1000)
    
    if not transactions:
        return
    
    total_qty = 0
    total_cost = 0
    
    for trans in transactions:
        if trans['transaction_type'] == 'compra':
            total_qty += trans['quantity']
            total_cost += trans['quantity'] * trans['price']
        else:
            # For sales, reduce quantity proportionally
            if total_qty > 0:
                avg_price_before = total_cost / total_qty
                total_qty -= trans['quantity']
                total_cost = total_qty * avg_price_before if total_qty > 0 else 0
    
    avg_price = total_cost / total_qty if total_qty > 0 else 0
    
    await db.assets.update_one(
        {"id": asset_id},
        {"$set": {
            "quantity": total_qty,
            "avg_price": avg_price,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )

# Monthly Snapshot endpoints
@api_router.post("/snapshots/create-monthly")
async def create_monthly_snapshots(year: int, month: int):
    """Create snapshots for all assets for a specific month"""
    assets = await db.assets.find({}, {"_id": 0}).to_list(1000)
    
    # Calculate total portfolio value
    total_portfolio = 0
    for asset in assets:
        current_price = asset.get('current_price') or asset['avg_price']
        total_value = asset['quantity'] * current_price
        total_portfolio += total_value
    
    # Create snapshots for each asset
    for asset in assets:
        current_price = asset.get('current_price') or asset['avg_price']
        total_value = asset['quantity'] * current_price
        percentage = (total_value / total_portfolio * 100) if total_portfolio > 0 else 0
        
        # Calculate avg price with dividends
        dividends = await db.dividends.find({
            "asset_id": asset['id'],
            "date": {
                "$gte": f"{year}-{month:02d}-01",
                "$lte": f"{year}-{month:02d}-31"
            }
        }, {"_id": 0}).to_list(1000)
        
        total_dividends = sum([d['amount'] for d in dividends])
        avg_price_with_dividends = asset['avg_price'] - (total_dividends / asset['quantity'] if asset['quantity'] > 0 else 0)
        
        snapshot_dict = {
            "year": year,
            "month": month,
            "asset_id": asset['id'],
            "quantity": asset['quantity'],
            "avg_price": asset['avg_price'],
            "avg_price_with_dividends": avg_price_with_dividends,
            "current_price": current_price,
            "total_value": total_value,
            "percentage_of_portfolio": percentage,
            "monthly_contribution": 0
        }
        
        snapshot_obj = MonthlySnapshot(**snapshot_dict)
        doc = snapshot_obj.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        
        # Check if snapshot already exists
        existing = await db.monthly_snapshots.find_one({
            "year": year,
            "month": month,
            "asset_id": asset['id']
        }, {"_id": 0})
        
        if existing:
            await db.monthly_snapshots.update_one(
                {"year": year, "month": month, "asset_id": asset['id']},
                {"$set": doc}
            )
        else:
            await db.monthly_snapshots.insert_one(doc)
    
    # Create portfolio snapshot
    summary = await get_dashboard_summary()
    
    # Calculate growth without contribution
    prev_month = month - 1 if month > 1 else 12
    prev_year = year if month > 1 else year - 1
    
    prev_snapshot = await db.portfolio_snapshots.find_one({
        "year": prev_year,
        "month": prev_month
    }, {"_id": 0})
    
    growth_without_contribution = 0
    if prev_snapshot:
        growth_without_contribution = summary['total_current'] - prev_snapshot['total_current'] - 0  # monthly_contribution would be added here
    
    portfolio_dict = {
        "year": year,
        "month": month,
        "total_invested": summary['total_invested'],
        "total_current": summary['total_current'],
        "total_gain": summary['total_gain'],
        "total_gain_percent": summary['total_gain_percent'],
        "monthly_contribution": 0,
        "growth_without_contribution": growth_without_contribution
    }
    
    portfolio_obj = PortfolioSnapshot(**portfolio_dict)
    doc = portfolio_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    existing_portfolio = await db.portfolio_snapshots.find_one({
        "year": year,
        "month": month
    }, {"_id": 0})
    
    if existing_portfolio:
        await db.portfolio_snapshots.update_one(
            {"year": year, "month": month},
            {"$set": doc}
        )
    else:
        await db.portfolio_snapshots.insert_one(doc)
    
    return {"message": f"Snapshots created for {year}-{month:02d}", "assets_count": len(assets)}

@api_router.get("/snapshots/monthly")
async def get_monthly_snapshots(year: int, month: Optional[int] = None):
    """Get monthly snapshots for a year or specific month"""
    query = {"year": year}
    if month:
        query["month"] = month
    
    snapshots = await db.monthly_snapshots.find(query, {"_id": 0}).sort("month", 1).to_list(1000)
    
    for snap in snapshots:
        if isinstance(snap['created_at'], str):
            snap['created_at'] = datetime.fromisoformat(snap['created_at'])
    
    return snapshots

@api_router.get("/history/monthly")
async def get_monthly_history(year: Optional[int] = None):
    """Get monthly portfolio history automatically calculated from transactions"""
    # Get all transactions
    query = {}
    if year:
        query['date'] = {
            '$gte': f"{year}-01-01",
            '$lte': f"{year}-12-31"
        }
    
    transactions = await db.transactions.find(query, {"_id": 0}).sort("date", 1).to_list(10000)
    
    if not transactions:
        return []
    
    # Get all assets
    assets = await db.assets.find({}, {"_id": 0}).to_list(1000)
    asset_map = {a['id']: a for a in assets}
    
    # Group transactions by year-month
    monthly_data = {}
    
    for trans in transactions:
        trans_date = trans['date'] if isinstance(trans['date'], str) else trans['date'].isoformat()
        year_month = trans_date[:7]  # "2025-10"
        
        if year_month not in monthly_data:
            monthly_data[year_month] = {
                'year': int(year_month[:4]),
                'month': int(year_month[5:7]),
                'total_invested': 0,
                'total_current': 0,
                'assets': {}
            }
        
        asset_id = trans['asset_id']
        if asset_id not in monthly_data[year_month]['assets']:
            monthly_data[year_month]['assets'][asset_id] = {
                'quantity': 0,
                'total_cost': 0,
                'transactions': []
            }
        
        if trans['transaction_type'] == 'compra':
            monthly_data[year_month]['assets'][asset_id]['quantity'] += trans['quantity']
            monthly_data[year_month]['assets'][asset_id]['total_cost'] += trans['quantity'] * trans['price']
            monthly_data[year_month]['total_invested'] += trans['quantity'] * trans['price']
        else:  # venda
            monthly_data[year_month]['assets'][asset_id]['quantity'] -= trans['quantity']
            # Ajustar custo proporcionalmente
            if monthly_data[year_month]['assets'][asset_id]['quantity'] > 0:
                avg_price = monthly_data[year_month]['assets'][asset_id]['total_cost'] / (monthly_data[year_month]['assets'][asset_id]['quantity'] + trans['quantity'])
                monthly_data[year_month]['assets'][asset_id]['total_cost'] = monthly_data[year_month]['assets'][asset_id]['quantity'] * avg_price
    
    # Calculate cumulative values
    cumulative_portfolio = {}
    sorted_months = sorted(monthly_data.keys())
    
    result = []
    for month_key in sorted_months:
        month_data = monthly_data[month_key]
        
        # Update cumulative portfolio
        for asset_id, asset_data in month_data['assets'].items():
            if asset_id not in cumulative_portfolio:
                cumulative_portfolio[asset_id] = {
                    'quantity': 0,
                    'total_cost': 0
                }
            cumulative_portfolio[asset_id]['quantity'] = asset_data['quantity']
            cumulative_portfolio[asset_id]['total_cost'] = asset_data['total_cost']
        
        # Calculate current values
        total_invested = sum(a['total_cost'] for a in cumulative_portfolio.values())
        total_current = 0
        
        assets_detail = []
        for asset_id, portfolio_data in cumulative_portfolio.items():
            if portfolio_data['quantity'] <= 0:
                continue
                
            asset = asset_map.get(asset_id)
            if not asset:
                continue
            
            avg_price = portfolio_data['total_cost'] / portfolio_data['quantity'] if portfolio_data['quantity'] > 0 else 0
            current_price = asset.get('current_price') or asset['avg_price']
            total_value = portfolio_data['quantity'] * current_price
            total_current += total_value
            
            # Get dividends for this asset up to this month
            dividends = await db.dividends.find({
                "asset_id": asset_id,
                "date": {"$lte": f"{month_key}-31"}
            }, {"_id": 0}).to_list(1000)
            
            total_dividends = sum([d['amount'] for d in dividends])
            avg_price_with_dividends = avg_price - (total_dividends / portfolio_data['quantity'] if portfolio_data['quantity'] > 0 else 0)
            
            percentage_of_portfolio = (total_value / total_current * 100) if total_current > 0 else 0
            
            assets_detail.append({
                'asset_id': asset_id,
                'asset_name': asset['name'],
                'category': asset['category'],
                'quantity': portfolio_data['quantity'],
                'avg_price': avg_price,
                'avg_price_with_dividends': avg_price_with_dividends,
                'current_price': current_price,
                'total_value': total_value,
                'percentage_of_portfolio': percentage_of_portfolio
            })
        
        result.append({
            'year': month_data['year'],
            'month': month_data['month'],
            'month_key': month_key,
            'total_invested': total_invested,
            'total_current': total_current,
            'total_gain': total_current - total_invested,
            'total_gain_percent': ((total_current - total_invested) / total_invested * 100) if total_invested > 0 else 0,
            'monthly_contribution': month_data['total_invested'],
            'assets': assets_detail
        })
    
    return result
async def get_portfolio_snapshots(year: Optional[int] = None):
    """Get portfolio snapshots for evolution tracking"""
    query = {}
    if year:
        query["year"] = year
    
    snapshots = await db.portfolio_snapshots.find(query, {"_id": 0}).sort([("year", 1), ("month", 1)]).to_list(1000)
    
    for snap in snapshots:
        if isinstance(snap['created_at'], str):
            snap['created_at'] = datetime.fromisoformat(snap['created_at'])
    
    return snapshots

@api_router.put("/snapshots/monthly-contribution")
async def update_monthly_contribution(year: int, month: int, contribution: float):
    """Update monthly contribution amount"""
    result = await db.portfolio_snapshots.update_one(
        {"year": year, "month": month},
        {"$set": {"monthly_contribution": contribution}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Snapshot not found")
    
    # Recalculate growth without contribution
    snapshot = await db.portfolio_snapshots.find_one({"year": year, "month": month}, {"_id": 0})
    
    prev_month = month - 1 if month > 1 else 12
    prev_year = year if month > 1 else year - 1
    
    prev_snapshot = await db.portfolio_snapshots.find_one({
        "year": prev_year,
        "month": prev_month
    }, {"_id": 0})
    
    if prev_snapshot:
        growth_without_contribution = snapshot['total_current'] - prev_snapshot['total_current'] - contribution
        await db.portfolio_snapshots.update_one(
            {"year": year, "month": month},
            {"$set": {"growth_without_contribution": growth_without_contribution}}
        )
    
    return {"message": "Contribution updated"}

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