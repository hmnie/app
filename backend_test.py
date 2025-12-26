#!/usr/bin/env python3
"""
Backend API Testing for سمسم للتوصيل (Simsim Delivery)
Tests all API endpoints with proper authentication and data validation
"""

import requests
import sys
import json
from datetime import datetime

class DeliveryAPITester:
    def __init__(self, base_url="https://deliveryflow-10.preview.emergentagent.com"):
        self.base_url = base_url
        self.admin_token = None
        self.dispatcher_token = None
        self.test_driver_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def log_result(self, test_name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {test_name}")
        else:
            print(f"❌ {test_name} - {details}")
            self.failed_tests.append({"test": test_name, "error": details})

    def make_request(self, method, endpoint, data=None, token=None, expected_status=200):
        """Make HTTP request with proper headers"""
        url = f"{self.base_url}/api/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)

            success = response.status_code == expected_status
            return success, response.json() if response.content else {}, response.status_code

        except requests.exceptions.RequestException as e:
            return False, {"error": str(e)}, 0
        except json.JSONDecodeError:
            return False, {"error": "Invalid JSON response"}, response.status_code

    def test_seed_data(self):
        """Test seeding initial data"""
        success, response, status = self.make_request('POST', 'seed', expected_status=200)
        self.log_result("Seed initial data", success, 
                       f"Status: {status}, Response: {response}")
        return success

    def test_admin_login(self):
        """Test admin login"""
        login_data = {"username": "admin", "password": "admin123"}
        success, response, status = self.make_request('POST', 'auth/login', login_data)
        
        if success and 'token' in response:
            self.admin_token = response['token']
            self.log_result("Admin login", True)
            return True
        else:
            self.log_result("Admin login", False, f"Status: {status}, Response: {response}")
            return False

    def test_dispatcher_login(self):
        """Test dispatcher login"""
        login_data = {"username": "dispatcher", "password": "dispatcher123"}
        success, response, status = self.make_request('POST', 'auth/login', login_data)
        
        if success and 'token' in response:
            self.dispatcher_token = response['token']
            self.log_result("Dispatcher login", True)
            return True
        else:
            self.log_result("Dispatcher login", False, f"Status: {status}, Response: {response}")
            return False

    def test_get_current_user(self):
        """Test getting current user info"""
        success, response, status = self.make_request('GET', 'auth/me', token=self.admin_token)
        
        if success and response.get('role') == 'admin':
            self.log_result("Get current user", True)
            return True
        else:
            self.log_result("Get current user", False, f"Status: {status}, Response: {response}")
            return False

    def test_dashboard_stats(self):
        """Test dashboard statistics"""
        success, response, status = self.make_request('GET', 'dashboard/stats', token=self.admin_token)
        
        expected_fields = ['total_drivers', 'active_drivers', 'today_points', 'today_amount', 
                          'total_company_earnings', 'total_expenses', 'net_profit']
        
        if success and all(field in response for field in expected_fields):
            self.log_result("Dashboard stats", True)
            return True
        else:
            self.log_result("Dashboard stats", False, f"Status: {status}, Missing fields in response")
            return False

    def test_create_driver(self):
        """Test creating a new driver"""
        driver_data = {
            "name": "أحمد محمد",
            "phone": "07901234567",
            "address": "بغداد - الكرادة",
            "bike_details": "هوندا 150cc",
            "notes": "سائق تجريبي للاختبار"
        }
        
        success, response, status = self.make_request('POST', 'drivers', driver_data, 
                                                     token=self.admin_token, expected_status=200)
        
        if success and 'id' in response:
            self.test_driver_id = response['id']
            self.log_result("Create driver", True)
            return True
        else:
            self.log_result("Create driver", False, f"Status: {status}, Response: {response}")
            return False

    def test_get_drivers(self):
        """Test getting all drivers"""
        success, response, status = self.make_request('GET', 'drivers', token=self.admin_token)
        
        if success and isinstance(response, list):
            self.log_result("Get drivers", True)
            return True
        else:
            self.log_result("Get drivers", False, f"Status: {status}, Response type: {type(response)}")
            return False

    def test_get_single_driver(self):
        """Test getting a single driver"""
        if not self.test_driver_id:
            self.log_result("Get single driver", False, "No test driver ID available")
            return False
            
        success, response, status = self.make_request('GET', f'drivers/{self.test_driver_id}', 
                                                     token=self.admin_token)
        
        if success and response.get('id') == self.test_driver_id:
            self.log_result("Get single driver", True)
            return True
        else:
            self.log_result("Get single driver", False, f"Status: {status}, Response: {response}")
            return False

    def test_update_driver(self):
        """Test updating driver information"""
        if not self.test_driver_id:
            self.log_result("Update driver", False, "No test driver ID available")
            return False
            
        update_data = {
            "name": "أحمد محمد المحدث",
            "notes": "تم تحديث البيانات"
        }
        
        success, response, status = self.make_request('PUT', f'drivers/{self.test_driver_id}', 
                                                     update_data, token=self.admin_token)
        
        if success and response.get('name') == update_data['name']:
            self.log_result("Update driver", True)
            return True
        else:
            self.log_result("Update driver", False, f"Status: {status}, Response: {response}")
            return False

    def test_add_points(self):
        """Test adding points to driver"""
        if not self.test_driver_id:
            self.log_result("Add points", False, "No test driver ID available")
            return False
            
        points_data = {
            "driver_id": self.test_driver_id,
            "order_points": 5,
            "daily_tax_points": 4,
            "reason": "اختبار إضافة النقاط"
        }
        
        success, response, status = self.make_request('POST', 'points', points_data, 
                                                     token=self.admin_token)
        
        if success and 'points_added' in response:
            self.log_result("Add points", True)
            return True
        else:
            self.log_result("Add points", False, f"Status: {status}, Response: {response}")
            return False

    def test_get_points(self):
        """Test getting all points"""
        success, response, status = self.make_request('GET', 'points', token=self.admin_token)
        
        if success and isinstance(response, list):
            self.log_result("Get points", True)
            return True
        else:
            self.log_result("Get points", False, f"Status: {status}, Response type: {type(response)}")
            return False

    def test_add_finance(self):
        """Test adding bonus/fine to driver"""
        if not self.test_driver_id:
            self.log_result("Add finance", False, "No test driver ID available")
            return False
            
        finance_data = {
            "driver_id": self.test_driver_id,
            "amount": 5000,
            "type": "bonus",
            "reason": "مكافأة اختبار"
        }
        
        success, response, status = self.make_request('POST', 'finance', finance_data, 
                                                     token=self.admin_token)
        
        if success and 'message' in response:
            self.log_result("Add finance (bonus)", True)
            return True
        else:
            self.log_result("Add finance (bonus)", False, f"Status: {status}, Response: {response}")
            return False

    def test_add_fine(self):
        """Test adding fine to driver"""
        if not self.test_driver_id:
            self.log_result("Add fine", False, "No test driver ID available")
            return False
            
        finance_data = {
            "driver_id": self.test_driver_id,
            "amount": 2000,
            "type": "fine",
            "reason": "خصم اختبار"
        }
        
        success, response, status = self.make_request('POST', 'finance', finance_data, 
                                                     token=self.admin_token)
        
        if success and 'message' in response:
            self.log_result("Add finance (fine)", True)
            return True
        else:
            self.log_result("Add finance (fine)", False, f"Status: {status}, Response: {response}")
            return False

    def test_get_finance(self):
        """Test getting all finance records"""
        success, response, status = self.make_request('GET', 'finance', token=self.admin_token)
        
        if success and isinstance(response, list):
            self.log_result("Get finance records", True)
            return True
        else:
            self.log_result("Get finance records", False, f"Status: {status}, Response type: {type(response)}")
            return False

    def test_add_payment(self):
        """Test adding payment to driver"""
        if not self.test_driver_id:
            self.log_result("Add payment", False, "No test driver ID available")
            return False
            
        payment_data = {
            "driver_id": self.test_driver_id,
            "amount": 10000,
            "notes": "تسديد اختبار"
        }
        
        success, response, status = self.make_request('POST', 'payments', payment_data, 
                                                     token=self.admin_token)
        
        if success and 'message' in response:
            self.log_result("Add payment", True)
            return True
        else:
            self.log_result("Add payment", False, f"Status: {status}, Response: {response}")
            return False

    def test_get_payments(self):
        """Test getting all payments"""
        success, response, status = self.make_request('GET', 'payments', token=self.admin_token)
        
        if success and isinstance(response, list):
            self.log_result("Get payments", True)
            return True
        else:
            self.log_result("Get payments", False, f"Status: {status}, Response type: {type(response)}")
            return False

    def test_add_expense(self):
        """Test adding expense (admin only)"""
        expense_data = {
            "amount": 50000,
            "description": "وقود للشهر",
            "category": "fuel"
        }
        
        success, response, status = self.make_request('POST', 'expenses', expense_data, 
                                                     token=self.admin_token)
        
        if success and 'message' in response:
            self.log_result("Add expense (admin)", True)
            return True
        else:
            self.log_result("Add expense (admin)", False, f"Status: {status}, Response: {response}")
            return False

    def test_get_expenses(self):
        """Test getting all expenses"""
        success, response, status = self.make_request('GET', 'expenses', token=self.admin_token)
        
        if success and isinstance(response, list):
            self.log_result("Get expenses", True)
            return True
        else:
            self.log_result("Get expenses", False, f"Status: {status}, Response type: {type(response)}")
            return False

    def test_dispatcher_expense_access(self):
        """Test that dispatcher cannot add expenses"""
        expense_data = {
            "amount": 10000,
            "description": "اختبار صلاحيات",
            "category": "other"
        }
        
        success, response, status = self.make_request('POST', 'expenses', expense_data, 
                                                     token=self.dispatcher_token, expected_status=403)
        
        if success:  # Should fail with 403
            self.log_result("Dispatcher expense access restriction", True)
            return True
        else:
            self.log_result("Dispatcher expense access restriction", False, 
                           f"Expected 403, got {status}")
            return False

    def test_get_ranking(self):
        """Test getting driver ranking"""
        success, response, status = self.make_request('GET', 'dashboard/ranking', token=self.admin_token)
        
        if success and isinstance(response, list):
            self.log_result("Get driver ranking", True)
            return True
        else:
            self.log_result("Get driver ranking", False, f"Status: {status}, Response type: {type(response)}")
            return False

    def test_get_debts(self):
        """Test getting driver debts"""
        success, response, status = self.make_request('GET', 'dashboard/debts', token=self.admin_token)
        
        if success and isinstance(response, list):
            self.log_result("Get driver debts", True)
            return True
        else:
            self.log_result("Get driver debts", False, f"Status: {status}, Response type: {type(response)}")
            return False

    def test_get_audit_logs(self):
        """Test getting audit logs (admin only)"""
        success, response, status = self.make_request('GET', 'audit-logs', token=self.admin_token)
        
        if success and isinstance(response, list):
            self.log_result("Get audit logs (admin)", True)
            return True
        else:
            self.log_result("Get audit logs (admin)", False, f"Status: {status}, Response type: {type(response)}")
            return False

    def test_dispatcher_audit_access(self):
        """Test that dispatcher cannot access audit logs"""
        success, response, status = self.make_request('GET', 'audit-logs', 
                                                     token=self.dispatcher_token, expected_status=403)
        
        if success:  # Should fail with 403
            self.log_result("Dispatcher audit access restriction", True)
            return True
        else:
            self.log_result("Dispatcher audit access restriction", False, 
                           f"Expected 403, got {status}")
            return False

    def test_daily_tax_cron(self):
        """Test daily tax addition (admin only)"""
        success, response, status = self.make_request('POST', 'cron/daily-tax', 
                                                     token=self.admin_token)
        
        if success and 'message' in response:
            self.log_result("Daily tax cron (admin)", True)
            return True
        else:
            self.log_result("Daily tax cron (admin)", False, f"Status: {status}, Response: {response}")
            return False

    def test_update_attendance(self):
        """Test updating driver attendance"""
        if not self.test_driver_id:
            self.log_result("Update attendance", False, "No test driver ID available")
            return False
            
        attendance_data = {
            "driver_id": self.test_driver_id,
            "status": "vacation"
        }
        
        success, response, status = self.make_request('PUT', f'drivers/{self.test_driver_id}/attendance', 
                                                     attendance_data, token=self.admin_token)
        
        if success and 'message' in response:
            self.log_result("Update attendance", True)
            return True
        else:
            self.log_result("Update attendance", False, f"Status: {status}, Response: {response}")
            return False

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting Backend API Tests for سمسم للتوصيل")
        print("=" * 60)
        
        # Basic setup tests
        self.test_seed_data()
        
        # Authentication tests
        if not self.test_admin_login():
            print("❌ Admin login failed - stopping tests")
            return False
            
        if not self.test_dispatcher_login():
            print("❌ Dispatcher login failed - stopping tests")
            return False
            
        self.test_get_current_user()
        
        # Dashboard tests
        self.test_dashboard_stats()
        self.test_get_ranking()
        self.test_get_debts()
        
        # Driver management tests
        self.test_create_driver()
        self.test_get_drivers()
        self.test_get_single_driver()
        self.test_update_driver()
        self.test_update_attendance()
        
        # Points system tests
        self.test_add_points()
        self.test_get_points()
        
        # Finance tests
        self.test_add_finance()
        self.test_add_fine()
        self.test_get_finance()
        
        # Payment tests
        self.test_add_payment()
        self.test_get_payments()
        
        # Expense tests (admin only)
        self.test_add_expense()
        self.test_get_expenses()
        self.test_dispatcher_expense_access()
        
        # Audit tests (admin only)
        self.test_get_audit_logs()
        self.test_dispatcher_audit_access()
        
        # Cron tests
        self.test_daily_tax_cron()
        
        # Print summary
        print("\n" + "=" * 60)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} passed")
        
        if self.failed_tests:
            print("\n❌ Failed Tests:")
            for test in self.failed_tests:
                print(f"  - {test['test']}: {test['error']}")
        
        success_rate = (self.tests_passed / self.tests_run) * 100 if self.tests_run > 0 else 0
        print(f"✅ Success Rate: {success_rate:.1f}%")
        
        return success_rate > 80  # Consider successful if >80% pass

def main():
    tester = DeliveryAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())