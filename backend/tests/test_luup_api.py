"""
LUUP Operations Hub - Backend API Tests
Tests for authentication, events, shifts, attendance, and staff endpoints
"""

import pytest
import requests
import os
from datetime import datetime, timedelta

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
TEST_EMAIL = "admin@luup.com"
TEST_PASSWORD = "adminpassword"


class TestAuth:
    """Authentication endpoint tests"""
    
    def test_login_success(self):
        """Test successful login with admin credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        
        assert response.status_code == 200, f"Login failed: {response.text}"
        
        data = response.json()
        assert "access_token" in data, "No access_token in response"
        assert "user" in data, "No user in response"
        assert data["user"]["email"] == TEST_EMAIL
        assert len(data["access_token"]) > 0
        
    def test_login_invalid_credentials(self):
        """Test login with invalid credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "wrong@example.com",
            "password": "wrongpass"
        })
        
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        
    def test_get_current_user(self, auth_headers):
        """Test getting current user info"""
        response = requests.get(f"{BASE_URL}/api/auth/me", headers=auth_headers)
        
        assert response.status_code == 200, f"Get user failed: {response.text}"
        
        data = response.json()
        assert "email" in data
        assert "full_name" in data
        assert "role" in data


class TestEvents:
    """Events module tests"""
    
    def test_get_events_list(self, auth_headers):
        """Test getting events list"""
        response = requests.get(f"{BASE_URL}/api/events/", headers=auth_headers)
        
        assert response.status_code == 200, f"Get events failed: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Events should be a list"
        
    def test_get_single_event(self, auth_headers):
        """Test getting a single event"""
        # First get the events list
        list_response = requests.get(f"{BASE_URL}/api/events/", headers=auth_headers)
        assert list_response.status_code == 200
        
        events = list_response.json()
        if len(events) > 0:
            event_id = events[0]["id"]
            
            response = requests.get(f"{BASE_URL}/api/events/{event_id}", headers=auth_headers)
            assert response.status_code == 200, f"Get event failed: {response.text}"
            
            data = response.json()
            assert "id" in data
            assert "name" in data
            assert "client" in data
            assert "location" in data
        else:
            pytest.skip("No events available to test")
            
    def test_create_event(self, auth_headers):
        """Test creating a new event"""
        event_data = {
            "name": "TEST_Event_" + datetime.now().strftime("%Y%m%d%H%M%S"),
            "client": "Test Client",
            "location": "Test Location",
            "start_date": (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%d"),
            "end_date": (datetime.now() + timedelta(days=8)).strftime("%Y-%m-%d"),
            "estimated_attendance": 100,
            "budget": 5000,
            "status": "planning"
        }
        
        response = requests.post(f"{BASE_URL}/api/events/", json=event_data, headers=auth_headers)
        
        assert response.status_code == 200, f"Create event failed: {response.text}"
        
        data = response.json()
        assert data["name"] == event_data["name"]
        assert data["client"] == event_data["client"]
        
        # Cleanup - store for later tests
        return data["id"]


class TestChecklists:
    """Checklist functionality tests for events"""
    
    @pytest.fixture
    def event_id(self, auth_headers):
        """Get an event ID for testing"""
        response = requests.get(f"{BASE_URL}/api/events/", headers=auth_headers)
        events = response.json()
        if len(events) > 0:
            return events[0]["id"]
        pytest.skip("No events available")
        
    def test_add_checklist_item(self, auth_headers, event_id):
        """Test adding a checklist item to an event"""
        item_data = {
            "description": "TEST_Checklist_Item_" + datetime.now().strftime("%Y%m%d%H%M%S"),
            "phase": "pre_event"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/events/{event_id}/checklist", 
            json=item_data, 
            headers=auth_headers
        )
        
        assert response.status_code == 200, f"Add checklist failed: {response.text}"
        
        data = response.json()
        assert "item" in data
        assert "id" in data["item"]
        assert data["item"]["description"] == item_data["description"]
        
        return data["item"]["id"]
        
    def test_update_checklist_item(self, auth_headers, event_id):
        """Test marking checklist item as completed"""
        # First add an item
        item_data = {
            "description": "TEST_Update_Item_" + datetime.now().strftime("%Y%m%d%H%M%S"),
            "phase": "during_event"
        }
        
        add_response = requests.post(
            f"{BASE_URL}/api/events/{event_id}/checklist",
            json=item_data,
            headers=auth_headers
        )
        assert add_response.status_code == 200
        item_id = add_response.json()["item"]["id"]
        
        # Update item
        update_data = {"completed": True}
        update_response = requests.put(
            f"{BASE_URL}/api/events/{event_id}/checklist/{item_id}",
            json=update_data,
            headers=auth_headers
        )
        
        assert update_response.status_code == 200, f"Update checklist failed: {update_response.text}"
        
    def test_delete_checklist_item(self, auth_headers, event_id):
        """Test deleting a checklist item"""
        # First add an item
        item_data = {
            "description": "TEST_Delete_Item_" + datetime.now().strftime("%Y%m%d%H%M%S"),
            "phase": "post_event"
        }
        
        add_response = requests.post(
            f"{BASE_URL}/api/events/{event_id}/checklist",
            json=item_data,
            headers=auth_headers
        )
        assert add_response.status_code == 200
        item_id = add_response.json()["item"]["id"]
        
        # Delete item
        delete_response = requests.delete(
            f"{BASE_URL}/api/events/{event_id}/checklist/{item_id}",
            headers=auth_headers
        )
        
        assert delete_response.status_code == 200, f"Delete checklist failed: {delete_response.text}"


class TestShifts:
    """Shifts module tests"""
    
    @pytest.fixture
    def event_id(self, auth_headers):
        """Get an event ID for testing"""
        response = requests.get(f"{BASE_URL}/api/events/", headers=auth_headers)
        events = response.json()
        if len(events) > 0:
            return events[0]["id"]
        pytest.skip("No events available")
    
    def test_get_shifts(self, auth_headers, event_id):
        """Test getting shifts for an event"""
        response = requests.get(
            f"{BASE_URL}/api/staff/shifts", 
            params={"event_id": event_id},
            headers=auth_headers
        )
        
        assert response.status_code == 200, f"Get shifts failed: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Shifts should be a list"
        
    def test_create_shift(self, auth_headers, event_id):
        """Test creating a new shift"""
        shift_data = {
            "event_id": event_id,
            "name": "TEST_Shift_" + datetime.now().strftime("%Y%m%d%H%M%S"),
            "date": (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d"),
            "start_time": "09:00",
            "end_time": "17:00",
            "capacity": 5,
            "role_required": "general"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/staff/shifts",
            json=shift_data,
            headers=auth_headers
        )
        
        assert response.status_code == 200, f"Create shift failed: {response.text}"
        
        data = response.json()
        assert "id" in data
        assert data["name"] == shift_data["name"]
        assert data["capacity"] == shift_data["capacity"]


class TestAttendance:
    """Attendance module tests"""
    
    @pytest.fixture
    def event_id(self, auth_headers):
        """Get an event ID for testing"""
        response = requests.get(f"{BASE_URL}/api/events/", headers=auth_headers)
        events = response.json()
        if len(events) > 0:
            return events[0]["id"]
        pytest.skip("No events available")
        
    @pytest.fixture
    def staff_id(self, auth_headers):
        """Get a staff ID for testing"""
        response = requests.get(f"{BASE_URL}/api/staff/", headers=auth_headers)
        staff_list = response.json()
        if len(staff_list) > 0:
            return staff_list[0]["id"]
        pytest.skip("No staff available")
        
    def test_get_attendance(self, auth_headers, event_id):
        """Test getting attendance for an event"""
        response = requests.get(
            f"{BASE_URL}/api/staff/attendance/{event_id}",
            headers=auth_headers
        )
        
        assert response.status_code == 200, f"Get attendance failed: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Attendance should be a list"
        
    def test_mark_attendance_present(self, auth_headers, event_id, staff_id):
        """Test marking staff as present"""
        attendance_data = {
            "event_id": event_id,
            "staff_id": staff_id,
            "date": datetime.now().strftime("%Y-%m-%d"),
            "status": "present",
            "notes": "TEST_Marked present via API test"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/staff/attendance",
            json=attendance_data,
            headers=auth_headers
        )
        
        assert response.status_code == 200, f"Mark attendance failed: {response.text}"
        
        data = response.json()
        assert data["status"] == "present"
        
    def test_mark_attendance_late(self, auth_headers, event_id, staff_id):
        """Test marking staff as late"""
        attendance_data = {
            "event_id": event_id,
            "staff_id": staff_id,
            "date": datetime.now().strftime("%Y-%m-%d"),
            "status": "late",
            "notes": "TEST_Marked late via API test"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/staff/attendance",
            json=attendance_data,
            headers=auth_headers
        )
        
        assert response.status_code == 200, f"Mark attendance failed: {response.text}"
        
        data = response.json()
        assert data["status"] == "late"
        
    def test_mark_attendance_absent(self, auth_headers, event_id, staff_id):
        """Test marking staff as absent"""
        attendance_data = {
            "event_id": event_id,
            "staff_id": staff_id,
            "date": datetime.now().strftime("%Y-%m-%d"),
            "status": "absent",
            "notes": "TEST_Marked absent via API test"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/staff/attendance",
            json=attendance_data,
            headers=auth_headers
        )
        
        assert response.status_code == 200, f"Mark attendance failed: {response.text}"
        
        data = response.json()
        assert data["status"] == "absent"


class TestStaff:
    """Staff module tests"""
    
    def test_get_staff_list(self, auth_headers):
        """Test getting staff list"""
        response = requests.get(f"{BASE_URL}/api/staff/", headers=auth_headers)
        
        assert response.status_code == 200, f"Get staff failed: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Staff should be a list"
        
    def test_export_staff_excel(self, auth_headers):
        """Test exporting staff to Excel/CSV"""
        response = requests.get(
            f"{BASE_URL}/api/staff/export/excel",
            headers=auth_headers
        )
        
        assert response.status_code == 200, f"Export failed: {response.text}"
        assert "text/csv" in response.headers.get("content-type", ""), "Response should be CSV"


class TestDashboard:
    """Dashboard endpoint tests"""
    
    def test_get_dashboard_stats(self, auth_headers):
        """Test getting dashboard statistics"""
        response = requests.get(f"{BASE_URL}/api/dashboard/stats", headers=auth_headers)
        
        assert response.status_code == 200, f"Get stats failed: {response.text}"
        
        data = response.json()
        # Dashboard stats should have some data fields
        assert isinstance(data, dict), "Dashboard stats should be a dictionary"


# ========================================
# FIXTURES
# ========================================

@pytest.fixture(scope="session")
def auth_headers():
    """Get authentication headers for tests"""
    response = requests.post(f"{BASE_URL}/api/auth/login", json={
        "email": TEST_EMAIL,
        "password": TEST_PASSWORD
    })
    
    if response.status_code != 200:
        pytest.fail(f"Authentication failed: {response.text}")
    
    token = response.json().get("access_token")
    return {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }
