#!/usr/bin/env python3
"""
LUUP Backend API Testing Suite
Tests all API endpoints for authentication, events, staff, inventory, and dashboard
"""

import requests
import sys
import json
from datetime import datetime, timedelta
from typing import Dict, Any, Optional

class LUUPAPITester:
    def __init__(self, base_url: str = "https://workforce-attendance.preview.emergentagent.com"):
        self.base_url = base_url
        self.token = None
        self.user_data = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        
        # Test data storage
        self.created_event_id = None
        self.created_staff_id = None
        self.created_item_id = None

    def log_test(self, name: str, success: bool, details: str = "", response_data: Any = None):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        self.test_results.append({
            "name": name,
            "success": success,
            "details": details,
            "response_data": response_data
        })

    def make_request(self, method: str, endpoint: str, data: Optional[Dict] = None, expected_status: int = 200) -> tuple[bool, Dict]:
        """Make HTTP request with proper headers"""
        url = f"{self.base_url}/api/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=30)
            else:
                return False, {"error": f"Unsupported method: {method}"}

            success = response.status_code == expected_status
            
            try:
                response_data = response.json()
            except:
                response_data = {"status_code": response.status_code, "text": response.text}

            if not success:
                print(f"   Status: {response.status_code}, Expected: {expected_status}")
                if response_data:
                    print(f"   Response: {json.dumps(response_data, indent=2)}")

            return success, response_data

        except requests.exceptions.RequestException as e:
            return False, {"error": str(e)}

    def test_auth_register(self):
        """Test user registration"""
        test_email = f"test_user_{datetime.now().strftime('%H%M%S')}@luup.com"
        data = {
            "email": test_email,
            "password": "TestPass123!",
            "full_name": "Test User LUUP",
            "role": "admin"
        }
        
        success, response = self.make_request("POST", "auth/register", data, 200)
        self.log_test("User Registration", success, 
                     "" if success else f"Failed to register user: {response.get('detail', 'Unknown error')}")
        return success

    def test_auth_login(self):
        """Test user login with existing admin user"""
        data = {
            "email": "admin@luup.com",
            "password": "admin123"
        }
        
        success, response = self.make_request("POST", "auth/login", data, 200)
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_data = response.get('user', {})
            self.log_test("User Login", True)
            return True
        else:
            self.log_test("User Login", False, f"Login failed: {response.get('detail', 'No access token')}")
            return False

    def test_auth_me(self):
        """Test get current user info"""
        if not self.token:
            self.log_test("Get Current User", False, "No authentication token")
            return False
            
        success, response = self.make_request("GET", "auth/me", expected_status=200)
        self.log_test("Get Current User", success, 
                     "" if success else f"Failed to get user info: {response.get('detail', 'Unknown error')}")
        return success

    def test_dashboard_stats(self):
        """Test dashboard statistics"""
        if not self.token:
            self.log_test("Dashboard Stats", False, "No authentication token")
            return False
            
        success, response = self.make_request("GET", "dashboard/stats", expected_status=200)
        
        if success:
            # Verify response structure
            required_keys = ['events', 'staff', 'inventory']
            has_structure = all(key in response for key in required_keys)
            if has_structure:
                self.log_test("Dashboard Stats", True)
            else:
                self.log_test("Dashboard Stats", False, f"Missing required keys in response: {required_keys}")
        else:
            self.log_test("Dashboard Stats", False, f"Failed to get stats: {response.get('detail', 'Unknown error')}")
        
        return success

    def test_events_create(self):
        """Test event creation"""
        if not self.token:
            self.log_test("Create Event", False, "No authentication token")
            return False
            
        tomorrow = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
        next_week = (datetime.now() + timedelta(days=7)).strftime('%Y-%m-%d')
        
        data = {
            "name": "Festival de Sostenibilidad LUUP",
            "client": "Alcaldía de Bogotá",
            "location": "Parque Simón Bolívar",
            "start_date": tomorrow,
            "end_date": next_week,
            "estimated_attendance": 5000,
            "event_type": "Festival",
            "budget": 150000.00,
            "responsible": "Juan Pérez",
            "status": "planning"
        }
        
        success, response = self.make_request("POST", "events/", data, 200)
        
        if success and 'id' in response:
            self.created_event_id = response['id']
            self.log_test("Create Event", True)
        else:
            self.log_test("Create Event", False, f"Failed to create event: {response.get('detail', 'Unknown error')}")
        
        return success

    def test_events_list(self):
        """Test events listing"""
        if not self.token:
            self.log_test("List Events", False, "No authentication token")
            return False
            
        success, response = self.make_request("GET", "events/", expected_status=200)
        
        if success and isinstance(response, list):
            self.log_test("List Events", True)
        else:
            self.log_test("List Events", False, f"Failed to list events: {response.get('detail', 'Invalid response format')}")
        
        return success

    def test_events_get(self):
        """Test get specific event"""
        if not self.token or not self.created_event_id:
            self.log_test("Get Event", False, "No authentication token or event ID")
            return False
            
        success, response = self.make_request("GET", f"events/{self.created_event_id}", expected_status=200)
        self.log_test("Get Event", success, 
                     "" if success else f"Failed to get event: {response.get('detail', 'Unknown error')}")
        return success

    def test_staff_create(self):
        """Test staff creation"""
        if not self.token:
            self.log_test("Create Staff", False, "No authentication token")
            return False
            
        data = {
            "full_name": "María González",
            "email": f"maria.gonzalez.{datetime.now().strftime('%H%M%S')}@luup.com",
            "phone": "+57 300 123 4567",
            "city": "Bogotá",
            "experience_years": 3,
            "uniform_size": "M",
            "status": "active"
        }
        
        success, response = self.make_request("POST", "staff/", data, 200)
        
        if success and 'id' in response:
            self.created_staff_id = response['id']
            self.log_test("Create Staff", True)
        else:
            self.log_test("Create Staff", False, f"Failed to create staff: {response.get('detail', 'Unknown error')}")
        
        return success

    def test_staff_list(self):
        """Test staff listing"""
        if not self.token:
            self.log_test("List Staff", False, "No authentication token")
            return False
            
        success, response = self.make_request("GET", "staff/", expected_status=200)
        
        if success and isinstance(response, list):
            self.log_test("List Staff", True)
        else:
            self.log_test("List Staff", False, f"Failed to list staff: {response.get('detail', 'Invalid response format')}")
        
        return success

    def test_inventory_create_item(self):
        """Test inventory item creation"""
        if not self.token:
            self.log_test("Create Inventory Item", False, "No authentication token")
            return False
            
        data = {
            "code": f"LUUP-{datetime.now().strftime('%H%M%S')}",
            "name": "Bolsas Biodegradables",
            "description": "Bolsas compostables para residuos orgánicos",
            "category": "bags",
            "unit": "unidad",
            "unit_cost": 0.50,
            "current_stock": 1000,
            "min_stock": 100,
            "location": "Bodega Principal"
        }
        
        success, response = self.make_request("POST", "inventory/items", data, 200)
        
        if success and 'id' in response:
            self.created_item_id = response['id']
            self.log_test("Create Inventory Item", True)
        else:
            self.log_test("Create Inventory Item", False, f"Failed to create item: {response.get('detail', 'Unknown error')}")
        
        return success

    def test_inventory_list_items(self):
        """Test inventory items listing"""
        if not self.token:
            self.log_test("List Inventory Items", False, "No authentication token")
            return False
            
        success, response = self.make_request("GET", "inventory/items", expected_status=200)
        
        if success and isinstance(response, list):
            self.log_test("List Inventory Items", True)
        else:
            self.log_test("List Inventory Items", False, f"Failed to list items: {response.get('detail', 'Invalid response format')}")
        
        return success

    def test_inventory_low_stock(self):
        """Test low stock alerts"""
        if not self.token:
            self.log_test("Low Stock Alerts", False, "No authentication token")
            return False
            
        success, response = self.make_request("GET", "inventory/items/alerts/low-stock", expected_status=200)
        
        if success and 'count' in response and 'items' in response:
            self.log_test("Low Stock Alerts", True)
        else:
            self.log_test("Low Stock Alerts", False, f"Failed to get low stock alerts: {response.get('detail', 'Invalid response format')}")
        
        return success

    def test_inventory_create_movement(self):
        """Test inventory movement creation"""
        if not self.token or not self.created_item_id:
            self.log_test("Create Inventory Movement", False, "No authentication token or item ID")
            return False
            
        data = {
            "item_id": self.created_item_id,
            "movement_type": "out",
            "quantity": 50,
            "reason": "Evento Festival Sostenibilidad",
            "notes": "Entrega para evento de prueba"
        }
        
        success, response = self.make_request("POST", "inventory/movements", data, 200)
        self.log_test("Create Inventory Movement", success, 
                     "" if success else f"Failed to create movement: {response.get('detail', 'Unknown error')}")
        return success

    def test_inventory_list_movements(self):
        """Test inventory movements listing"""
        if not self.token:
            self.log_test("List Inventory Movements", False, "No authentication token")
            return False
            
        success, response = self.make_request("GET", "inventory/movements", expected_status=200)
        
        if success and isinstance(response, list):
            self.log_test("List Inventory Movements", True)
        else:
            self.log_test("List Inventory Movements", False, f"Failed to list movements: {response.get('detail', 'Invalid response format')}")
        
        return success

    def run_all_tests(self):
        """Run complete test suite"""
        print("🚀 Starting LUUP Backend API Tests")
        print(f"📍 Base URL: {self.base_url}")
        print("=" * 60)
        
        # Authentication Tests
        print("\n🔐 AUTHENTICATION TESTS")
        self.test_auth_register()
        login_success = self.test_auth_login()
        
        if not login_success:
            print("❌ Cannot proceed without authentication")
            return False
            
        self.test_auth_me()
        
        # Dashboard Tests
        print("\n📊 DASHBOARD TESTS")
        self.test_dashboard_stats()
        
        # Events Tests
        print("\n📅 EVENTS TESTS")
        self.test_events_create()
        self.test_events_list()
        self.test_events_get()
        
        # Staff Tests
        print("\n👥 STAFF TESTS")
        self.test_staff_create()
        self.test_staff_list()
        
        # Inventory Tests
        print("\n📦 INVENTORY TESTS")
        self.test_inventory_create_item()
        self.test_inventory_list_items()
        self.test_inventory_low_stock()
        self.test_inventory_create_movement()
        self.test_inventory_list_movements()
        
        # Summary
        print("\n" + "=" * 60)
        print(f"📋 TEST SUMMARY")
        print(f"✅ Passed: {self.tests_passed}/{self.tests_run}")
        print(f"❌ Failed: {self.tests_run - self.tests_passed}/{self.tests_run}")
        
        success_rate = (self.tests_passed / self.tests_run) * 100 if self.tests_run > 0 else 0
        print(f"📈 Success Rate: {success_rate:.1f}%")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return True
        else:
            print("⚠️  Some tests failed. Check the details above.")
            return False

def main():
    """Main test execution"""
    tester = LUUPAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())