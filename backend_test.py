import requests
import sys
from datetime import datetime
import json

class InvestTrackAPITester:
    def __init__(self, base_url="https://invest-dashboard-139.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.created_assets = []

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}" if endpoint else self.base_url
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    if method == 'POST' and 'id' in response_data:
                        self.created_assets.append(response_data['id'])
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Response: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_api_root(self):
        """Test API root endpoint"""
        return self.run_test("API Root", "GET", "", 200)

    def test_get_all_assets(self):
        """Test getting all assets"""
        success, data = self.run_test("Get All Assets", "GET", "assets", 200)
        if success:
            print(f"   Found {len(data)} assets")
        return success, data

    def test_dashboard_summary(self):
        """Test dashboard summary endpoint"""
        success, data = self.run_test("Dashboard Summary", "GET", "dashboard/summary", 200)
        if success:
            print(f"   Total Assets: {data.get('total_assets', 0)}")
            print(f"   Total Invested: R$ {data.get('total_invested', 0):.2f}")
            print(f"   Total Current: R$ {data.get('total_current', 0):.2f}")
        return success, data

    def test_create_renda_fixa_asset(self):
        """Test creating a renda fixa asset"""
        asset_data = {
            "name": "CDB Banco XYZ",
            "category": "renda_fixa",
            "quantity": 500,
            "avg_price": 200,
            "current_price": 210,
            "notes": "Test asset created by automated test"
        }
        return self.run_test("Create Renda Fixa Asset", "POST", "assets", 201, asset_data)

    def test_create_stock_asset(self):
        """Test creating a stock asset"""
        asset_data = {
            "name": "Vale",
            "category": "acoes",
            "ticker": "VALE3",
            "quantity": 50,
            "avg_price": 60,
            "notes": "Test stock created by automated test"
        }
        return self.run_test("Create Stock Asset", "POST", "assets", 201, asset_data)

    def test_create_crypto_asset(self):
        """Test creating a crypto asset"""
        asset_data = {
            "name": "Bitcoin",
            "category": "criptomoedas",
            "ticker": "BTC",
            "quantity": 0.01,
            "avg_price": 300000,
            "notes": "Test crypto created by automated test"
        }
        return self.run_test("Create Crypto Asset", "POST", "assets", 201, asset_data)

    def test_get_assets_by_category(self, category):
        """Test getting assets by category"""
        return self.run_test(f"Get {category} Assets", "GET", "assets", 200, params={"category": category})

    def test_update_asset(self, asset_id):
        """Test updating an asset"""
        update_data = {
            "current_price": 220,
            "notes": "Updated by automated test"
        }
        return self.run_test("Update Asset", "PUT", f"assets/{asset_id}", 200, update_data)

    def test_refresh_asset_price(self, asset_id):
        """Test refreshing asset price"""
        return self.run_test("Refresh Asset Price", "POST", f"assets/{asset_id}/refresh-price", 200)

    def test_refresh_all_prices(self):
        """Test refreshing all asset prices"""
        return self.run_test("Refresh All Prices", "POST", "assets/refresh-all-prices", 200)

    def test_delete_asset(self, asset_id):
        """Test deleting an asset"""
        return self.run_test("Delete Asset", "DELETE", f"assets/{asset_id}", 200)

    def cleanup_created_assets(self):
        """Clean up assets created during testing"""
        print(f"\n🧹 Cleaning up {len(self.created_assets)} created assets...")
        for asset_id in self.created_assets:
            self.test_delete_asset(asset_id)

def main():
    print("🚀 Starting InvestTrack API Tests")
    print("=" * 50)
    
    tester = InvestTrackAPITester()
    
    # Test basic endpoints
    tester.test_api_root()
    
    # Test getting existing data
    success, existing_assets = tester.test_get_all_assets()
    tester.test_dashboard_summary()
    
    # Test creating new assets
    tester.test_create_renda_fixa_asset()
    tester.test_create_stock_asset()
    tester.test_create_crypto_asset()
    
    # Test category filtering
    tester.test_get_assets_by_category("renda_fixa")
    tester.test_get_assets_by_category("acoes")
    tester.test_get_assets_by_category("criptomoedas")
    
    # Test update functionality if we created assets
    if tester.created_assets:
        first_asset_id = tester.created_assets[0]
        tester.test_update_asset(first_asset_id)
        
        # Test price refresh (may fail if external APIs are down)
        print("\n⚠️  Note: Price refresh tests may fail if external APIs are unavailable")
        tester.test_refresh_asset_price(first_asset_id)
    
    # Test refresh all prices
    tester.test_refresh_all_prices()
    
    # Test dashboard summary after changes
    print("\n📊 Final dashboard summary:")
    tester.test_dashboard_summary()
    
    # Cleanup
    tester.cleanup_created_assets()
    
    # Print results
    print("\n" + "=" * 50)
    print(f"📊 Test Results: {tester.tests_passed}/{tester.tests_run} passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print("❌ Some tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())