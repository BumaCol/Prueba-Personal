"""
Test suite for Inventory module new features:
1. DELETE /api/inventory/items/{item_id} - Only super_admin can delete items
2. GET /api/inventory/items - List items correctly
3. GET /api/inventory/movements/export - Export movements to Excel
4. GET /api/inventory/assignments/history - History with filters (event_id, item_id, staff_name, status)
5. GET /api/inventory/assignments/export - Export assignments history
"""

import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://stock-control-v2.preview.emergentagent.com').rstrip('/')

class TestInventoryAuth:
    """Test authentication and get token"""
    
    @pytest.fixture(scope="class")
    def super_admin_token(self):
        """Get super_admin token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@luup.com",
            "password": "adminpassword"
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        data = response.json()
        assert "access_token" in data, f"No access token in response: {data}"
        return data["access_token"]
    
    def test_login_super_admin(self, super_admin_token):
        """Test that super_admin can login"""
        assert super_admin_token is not None
        assert len(super_admin_token) > 0
        print(f"✓ Super admin login successful")


class TestInventoryItemsCRUD:
    """Test inventory items CRUD operations"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Get auth headers"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@luup.com",
            "password": "adminpassword"
        })
        token = response.json().get("access_token")
        return {"Authorization": f"Bearer {token}"}
    
    def test_list_items(self, auth_headers):
        """Test GET /api/inventory/items returns list"""
        response = requests.get(f"{BASE_URL}/api/inventory/items", headers=auth_headers)
        assert response.status_code == 200, f"List items failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), f"Response should be a list, got: {type(data)}"
        print(f"✓ List items successful - {len(data)} items found")
    
    def test_create_item(self, auth_headers):
        """Test POST /api/inventory/items"""
        test_code = f"TEST-{uuid.uuid4().hex[:8].upper()}"
        item_data = {
            "code": test_code,
            "name": f"Test Item {test_code}",
            "description": "Test item for automated testing",
            "category": "otros",
            "unit": "unidad",
            "unit_cost": 10.5,
            "current_stock": 100,
            "min_stock": 5,
            "location": "Test Location"
        }
        
        response = requests.post(f"{BASE_URL}/api/inventory/items", json=item_data, headers=auth_headers)
        assert response.status_code == 200, f"Create item failed: {response.text}"
        data = response.json()
        assert data.get("code") == test_code
        assert data.get("name") == item_data["name"]
        assert "id" in data
        print(f"✓ Create item successful - ID: {data.get('id')}")
        return data.get("id")
    
    def test_create_and_delete_item_super_admin(self, auth_headers):
        """Test DELETE /api/inventory/items/{item_id} - Only super_admin can delete"""
        # First create an item to delete
        test_code = f"DEL-{uuid.uuid4().hex[:8].upper()}"
        item_data = {
            "code": test_code,
            "name": f"Item To Delete {test_code}",
            "category": "otros",
            "unit": "unidad",
            "unit_cost": 5.0,
            "current_stock": 10,
            "min_stock": 1,
            "location": "Test"
        }
        
        create_response = requests.post(f"{BASE_URL}/api/inventory/items", json=item_data, headers=auth_headers)
        assert create_response.status_code == 200, f"Create failed: {create_response.text}"
        created_item = create_response.json()
        item_id = created_item.get("id")
        
        # Now delete it (as super_admin)
        delete_response = requests.delete(f"{BASE_URL}/api/inventory/items/{item_id}", headers=auth_headers)
        assert delete_response.status_code == 200, f"Delete failed: {delete_response.text}"
        delete_data = delete_response.json()
        assert "message" in delete_data
        assert "eliminado" in delete_data.get("message", "").lower() or "deleted" in delete_data.get("message", "").lower()
        print(f"✓ Delete item successful - {delete_data.get('message')}")
        
        # Verify item is deleted
        get_response = requests.get(f"{BASE_URL}/api/inventory/items/{item_id}", headers=auth_headers)
        assert get_response.status_code == 404, f"Item should be deleted but still exists"
        print(f"✓ Verified item no longer exists")
    
    def test_delete_nonexistent_item(self, auth_headers):
        """Test DELETE on non-existent item returns 404"""
        fake_id = "nonexistent-item-id-12345"
        response = requests.delete(f"{BASE_URL}/api/inventory/items/{fake_id}", headers=auth_headers)
        assert response.status_code == 404, f"Should return 404 for non-existent item: {response.status_code}"
        print(f"✓ Delete non-existent item returns 404 as expected")


class TestInventoryMovementsExport:
    """Test inventory movements export functionality"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Get auth headers"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@luup.com",
            "password": "adminpassword"
        })
        token = response.json().get("access_token")
        return {"Authorization": f"Bearer {token}"}
    
    def test_export_movements_excel(self, auth_headers):
        """Test GET /api/inventory/movements/export returns Excel file"""
        response = requests.get(f"{BASE_URL}/api/inventory/movements/export", headers=auth_headers)
        assert response.status_code == 200, f"Export movements failed: {response.text}"
        
        # Check content type is Excel
        content_type = response.headers.get("Content-Type", "")
        assert "spreadsheet" in content_type or "excel" in content_type.lower(), f"Expected Excel content type, got: {content_type}"
        
        # Check content disposition has filename
        content_disposition = response.headers.get("Content-Disposition", "")
        assert "filename" in content_disposition, f"Expected filename in response: {content_disposition}"
        assert ".xlsx" in content_disposition, f"Expected .xlsx file: {content_disposition}"
        
        # Check we got actual data
        assert len(response.content) > 0, "Export file is empty"
        print(f"✓ Export movements successful - {len(response.content)} bytes, filename in: {content_disposition}")
    
    def test_export_movements_with_filters(self, auth_headers):
        """Test export movements with item_id and event_id filters"""
        # First get an item ID to filter by
        items_response = requests.get(f"{BASE_URL}/api/inventory/items", headers=auth_headers)
        items = items_response.json() if items_response.status_code == 200 else []
        
        if items:
            item_id = items[0].get("id")
            response = requests.get(f"{BASE_URL}/api/inventory/movements/export?item_id={item_id}", headers=auth_headers)
            assert response.status_code == 200, f"Export with filter failed: {response.text}"
            print(f"✓ Export movements with item_id filter successful")
        else:
            pytest.skip("No items available to test filter")


class TestInventoryAssignmentsHistory:
    """Test inventory assignments history with filters"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Get auth headers"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@luup.com",
            "password": "adminpassword"
        })
        token = response.json().get("access_token")
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_assignments_history_no_filter(self, auth_headers):
        """Test GET /api/inventory/assignments/history without filters"""
        response = requests.get(f"{BASE_URL}/api/inventory/assignments/history", headers=auth_headers)
        assert response.status_code == 200, f"Get history failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), f"Expected list response, got: {type(data)}"
        print(f"✓ Get assignments history successful - {len(data)} records")
    
    def test_get_assignments_history_with_status_filter(self, auth_headers):
        """Test history with status filter"""
        for status in ["returned", "used", "damaged", "lost", "in_use"]:
            response = requests.get(f"{BASE_URL}/api/inventory/assignments/history?status={status}", headers=auth_headers)
            assert response.status_code == 200, f"Get history with status={status} failed: {response.text}"
            data = response.json()
            assert isinstance(data, list), f"Expected list for status={status}"
            # Verify all returned items have matching status
            for item in data:
                assert item.get("status") == status, f"Expected status {status}, got {item.get('status')}"
            print(f"✓ History filter by status '{status}' works - {len(data)} records")
    
    def test_get_assignments_history_with_item_id_filter(self, auth_headers):
        """Test history with item_id filter (new feature)"""
        # First get an item ID
        items_response = requests.get(f"{BASE_URL}/api/inventory/items", headers=auth_headers)
        items = items_response.json() if items_response.status_code == 200 else []
        
        if items:
            item_id = items[0].get("id")
            response = requests.get(f"{BASE_URL}/api/inventory/assignments/history?item_id={item_id}", headers=auth_headers)
            assert response.status_code == 200, f"Get history with item_id failed: {response.text}"
            data = response.json()
            assert isinstance(data, list), "Expected list response"
            # Verify all returned items have matching item_id
            for record in data:
                assert record.get("item_id") == item_id, f"Expected item_id {item_id}, got {record.get('item_id')}"
            print(f"✓ History filter by item_id works - {len(data)} records for item {item_id}")
        else:
            pytest.skip("No items available to test item_id filter")
    
    def test_get_assignments_history_with_staff_name_filter(self, auth_headers):
        """Test history with staff_name filter"""
        response = requests.get(f"{BASE_URL}/api/inventory/assignments/history?staff_name=test", headers=auth_headers)
        assert response.status_code == 200, f"Get history with staff_name filter failed: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Expected list response"
        print(f"✓ History filter by staff_name works - {len(data)} records")
    
    def test_get_assignments_history_with_event_filter(self, auth_headers):
        """Test history with event_id filter"""
        # First get an event ID
        events_response = requests.get(f"{BASE_URL}/api/events", headers=auth_headers)
        events = events_response.json() if events_response.status_code == 200 else []
        
        if events:
            event_id = events[0].get("id")
            response = requests.get(f"{BASE_URL}/api/inventory/assignments/history?event_id={event_id}", headers=auth_headers)
            assert response.status_code == 200, f"Get history with event_id failed: {response.text}"
            data = response.json()
            assert isinstance(data, list), "Expected list response"
            print(f"✓ History filter by event_id works - {len(data)} records")
        else:
            pytest.skip("No events available to test event_id filter")


class TestInventoryAssignmentsExport:
    """Test inventory assignments export functionality"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Get auth headers"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@luup.com",
            "password": "adminpassword"
        })
        token = response.json().get("access_token")
        return {"Authorization": f"Bearer {token}"}
    
    def test_export_assignments_excel(self, auth_headers):
        """Test GET /api/inventory/assignments/export returns Excel file"""
        response = requests.get(f"{BASE_URL}/api/inventory/assignments/export", headers=auth_headers)
        assert response.status_code == 200, f"Export assignments failed: {response.text}"
        
        # Check content type is Excel
        content_type = response.headers.get("Content-Type", "")
        assert "spreadsheet" in content_type or "excel" in content_type.lower(), f"Expected Excel content type, got: {content_type}"
        
        # Check content disposition has filename
        content_disposition = response.headers.get("Content-Disposition", "")
        assert "filename" in content_disposition, f"Expected filename in response"
        assert ".xlsx" in content_disposition, f"Expected .xlsx file"
        
        print(f"✓ Export assignments successful - {len(response.content)} bytes")
    
    def test_export_assignments_with_filters(self, auth_headers):
        """Test export assignments with various filters"""
        # Test with status filter
        response = requests.get(f"{BASE_URL}/api/inventory/assignments/export?status=returned", headers=auth_headers)
        assert response.status_code == 200, f"Export with status filter failed"
        print(f"✓ Export assignments with status filter works")
        
        # Test with item_id filter (new feature)
        items_response = requests.get(f"{BASE_URL}/api/inventory/items", headers=auth_headers)
        items = items_response.json() if items_response.status_code == 200 else []
        
        if items:
            item_id = items[0].get("id")
            response = requests.get(f"{BASE_URL}/api/inventory/assignments/export?item_id={item_id}", headers=auth_headers)
            assert response.status_code == 200, f"Export with item_id filter failed"
            print(f"✓ Export assignments with item_id filter works")


class TestInventoryDashboardEndpoints:
    """Test inventory dashboard related endpoints"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Get auth headers"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@luup.com",
            "password": "adminpassword"
        })
        token = response.json().get("access_token")
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_dashboard(self, auth_headers):
        """Test GET /api/inventory/dashboard"""
        response = requests.get(f"{BASE_URL}/api/inventory/dashboard", headers=auth_headers)
        assert response.status_code == 200, f"Get dashboard failed: {response.text}"
        data = response.json()
        assert "summary" in data, "Dashboard should have summary"
        assert "total_items" in data.get("summary", {}), "Summary should have total_items"
        print(f"✓ Dashboard endpoint works - {data.get('summary', {}).get('total_items')} total items")
    
    def test_get_valuation(self, auth_headers):
        """Test GET /api/inventory/valuation"""
        response = requests.get(f"{BASE_URL}/api/inventory/valuation", headers=auth_headers)
        assert response.status_code == 200, f"Get valuation failed: {response.text}"
        data = response.json()
        assert "items" in data, "Valuation should have items"
        assert "total_value" in data, "Valuation should have total_value"
        print(f"✓ Valuation endpoint works - Total value: ${data.get('total_value', 0)}")
    
    def test_get_assignments_summary(self, auth_headers):
        """Test GET /api/inventory/assignments/summary"""
        response = requests.get(f"{BASE_URL}/api/inventory/assignments/summary", headers=auth_headers)
        assert response.status_code == 200, f"Get assignments summary failed: {response.text}"
        data = response.json()
        assert "summary" in data, "Should have summary"
        assert "by_item" in data, "Should have by_item breakdown"
        print(f"✓ Assignments summary endpoint works")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
