import requests
import sys
import json
from datetime import datetime

class AnimeAPITester:
    def __init__(self, base_url="https://6a0f4859-392f-44b7-8dd7-2d70e5ea1fda.preview.emergentagent.com"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.test_anime_data = None
        self.test_list_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, params=params)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {json.dumps(response_data, indent=2)[:200]}...")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test health endpoint"""
        return self.run_test("Health Check", "GET", "api/health", 200)

    def test_anime_search(self):
        """Test anime search functionality"""
        search_data = {
            "query": "naruto",
            "page": 1,
            "per_page": 5
        }
        success, response = self.run_test(
            "Anime Search", "POST", "api/anime/search", 200, data=search_data
        )
        
        if success and response.get('results'):
            self.test_anime_data = response['results'][0]  # Store first anime for later tests
            print(f"   Found {len(response['results'])} anime results")
            print(f"   First anime: {self.test_anime_data.get('title', 'Unknown')}")
        
        return success

    def test_anime_details(self):
        """Test getting anime details"""
        if not self.test_anime_data:
            print("❌ Skipping anime details test - no test anime available")
            return False
            
        anime_id = self.test_anime_data['id']
        return self.run_test(
            f"Anime Details (ID: {anime_id})", "GET", f"api/anime/{anime_id}", 200
        )

    def test_watchlist_operations(self):
        """Test watchlist CRUD operations"""
        if not self.test_anime_data:
            print("❌ Skipping watchlist tests - no test anime available")
            return False

        # Get empty watchlist
        success1, _ = self.run_test("Get Empty Watchlist", "GET", "api/watchlist", 200)
        
        # Add to watchlist
        success2, _ = self.run_test(
            "Add to Watchlist", "POST", "api/watchlist", 200, data=self.test_anime_data
        )
        
        # Get watchlist with item
        success3, response = self.run_test("Get Watchlist with Item", "GET", "api/watchlist", 200)
        
        # Verify item was added
        if success3 and response.get('watchlist'):
            print(f"   Watchlist contains {len(response['watchlist'])} items")
        
        # Try to add duplicate (should fail)
        success4, _ = self.run_test(
            "Add Duplicate to Watchlist", "POST", "api/watchlist", 400, data=self.test_anime_data
        )
        
        # Remove from watchlist
        anime_id = self.test_anime_data['id']
        success5, _ = self.run_test(
            "Remove from Watchlist", "DELETE", f"api/watchlist/{anime_id}", 200
        )
        
        return all([success1, success2, success3, success4, success5])

    def test_custom_lists_operations(self):
        """Test custom lists CRUD operations"""
        if not self.test_anime_data:
            print("❌ Skipping custom lists tests - no test anime available")
            return False

        # Get empty lists
        success1, _ = self.run_test("Get Empty Custom Lists", "GET", "api/lists", 200)
        
        # Create custom list
        list_name = f"Test List {datetime.now().strftime('%H%M%S')}"
        success2, response = self.run_test(
            "Create Custom List", "POST", f"api/lists?name={list_name}", 200
        )
        
        if success2 and response.get('list'):
            self.test_list_id = response['list']['id']
            print(f"   Created list with ID: {self.test_list_id}")
        
        # Get lists with new list
        success3, _ = self.run_test("Get Custom Lists with Item", "GET", "api/lists", 200)
        
        if not self.test_list_id:
            print("❌ Cannot continue custom list tests - no list ID")
            return False
        
        # Add anime to custom list
        success4, _ = self.run_test(
            "Add Anime to Custom List", "POST", 
            f"api/lists/{self.test_list_id}/anime", 200, data=self.test_anime_data
        )
        
        # Try to add duplicate (should fail)
        success5, _ = self.run_test(
            "Add Duplicate to Custom List", "POST", 
            f"api/lists/{self.test_list_id}/anime", 400, data=self.test_anime_data
        )
        
        # Remove anime from custom list
        anime_id = self.test_anime_data['id']
        success6, _ = self.run_test(
            "Remove Anime from Custom List", "DELETE", 
            f"api/lists/{self.test_list_id}/anime/{anime_id}", 200
        )
        
        # Test reorder functionality
        success7, _ = self.run_test(
            "Reorder Custom List", "PUT", 
            f"api/lists/{self.test_list_id}/reorder", 200, data=[anime_id]
        )
        
        # Delete custom list
        success8, _ = self.run_test(
            "Delete Custom List", "DELETE", f"api/lists/{self.test_list_id}", 200
        )
        
        return all([success1, success2, success3, success4, success5, success6, success7, success8])

    def test_error_handling(self):
        """Test error handling for invalid requests"""
        # Test invalid anime ID
        success1, _ = self.run_test("Invalid Anime ID", "GET", "api/anime/999999999", 500)
        
        # Test invalid list ID
        success2, _ = self.run_test("Invalid List ID", "GET", "api/lists/invalid-id/anime", 404)
        
        # Test empty search
        success3, _ = self.run_test(
            "Empty Search Query", "POST", "api/anime/search", 200, 
            data={"query": "", "page": 1, "per_page": 5}
        )
        
        return True  # Error handling tests are informational

def main():
    print("🚀 Starting Anime List API Tests")
    print("=" * 50)
    
    tester = AnimeAPITester()
    
    # Run all tests
    tests = [
        ("Health Check", tester.test_health_check),
        ("Anime Search", tester.test_anime_search),
        ("Anime Details", tester.test_anime_details),
        ("Watchlist Operations", tester.test_watchlist_operations),
        ("Custom Lists Operations", tester.test_custom_lists_operations),
        ("Error Handling", tester.test_error_handling),
    ]
    
    for test_name, test_func in tests:
        print(f"\n{'='*20} {test_name} {'='*20}")
        try:
            test_func()
        except Exception as e:
            print(f"❌ Test suite '{test_name}' failed with error: {str(e)}")
    
    # Print final results
    print(f"\n{'='*50}")
    print(f"📊 Final Results:")
    print(f"   Tests Run: {tester.tests_run}")
    print(f"   Tests Passed: {tester.tests_passed}")
    print(f"   Success Rate: {(tester.tests_passed/tester.tests_run*100):.1f}%" if tester.tests_run > 0 else "No tests run")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed! Backend API is working correctly.")
        return 0
    else:
        print("⚠️  Some tests failed. Check the output above for details.")
        return 1

if __name__ == "__main__":
    sys.exit(main())