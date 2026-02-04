import requests
import sys
import json
from datetime import datetime
from pathlib import Path

class CPPLogAnalyzerTester:
    def __init__(self, base_url="https://rca-engine.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.analysis_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        headers = {}
        
        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                if files:
                    response = requests.post(url, files=files, headers=headers)
                else:
                    headers['Content-Type'] = 'application/json'
                    response = requests.post(url, json=data, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    return success, response_data
                except:
                    return success, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"   Error: {error_detail}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_single_file_upload(self):
        """Test single log file upload and analysis"""
        sample_log_path = Path("/tmp/sample_cpp.log")
        if not sample_log_path.exists():
            print("❌ Sample log file not found")
            return False
            
        with open(sample_log_path, 'rb') as f:
            files = {'file': ('sample_cpp.log', f, 'text/plain')}
            success, response = self.run_test(
                "Single File Upload",
                "POST",
                "upload",
                200,
                files=files
            )
            
        if success and 'analysis_id' in response:
            self.analysis_id = response['analysis_id']
            print(f"   Analysis ID: {self.analysis_id}")
            
            # Verify RCA findings
            rca_findings = response.get('rca_findings', [])
            print(f"   RCA Findings: {len(rca_findings)}")
            
            expected_categories = ['Segmentation Fault', 'Null Pointer Dereference', 'Memory Leak', 'Deadlock', 'Database Timeout', 'Assertion Failure']
            found_categories = [f['category'] for f in rca_findings]
            
            for category in expected_categories:
                if category in found_categories:
                    print(f"   ✅ Detected: {category}")
                else:
                    print(f"   ⚠️  Not detected: {category}")
            
            # Verify log parsing
            log_entries = response.get('log_entries', [])
            error_count = response.get('error_count', 0)
            warn_count = response.get('warn_count', 0)
            info_count = response.get('info_count', 0)
            
            print(f"   Log Entries: {len(log_entries)}")
            print(f"   Errors: {error_count}, Warnings: {warn_count}, Info: {info_count}")
            
            return True
        return False

    def test_batch_file_upload(self):
        """Test batch file upload"""
        sample_log_path = Path("/tmp/sample_cpp.log")
        if not sample_log_path.exists():
            print("❌ Sample log file not found")
            return False
            
        # Create a second test file
        test_log_content = """[11:00:01] INFO [TestService] Service started
[11:00:02] ERROR [TestService] Segmentation fault detected
[11:00:03] ERROR [TestService] Memory leak in buffer allocation
[11:00:04] WARN [TestService] High memory usage detected
"""
        
        with open('/tmp/test2.log', 'w') as f:
            f.write(test_log_content)
            
        try:
            with open(sample_log_path, 'rb') as f1, open('/tmp/test2.log', 'rb') as f2:
                files = [
                    ('files', ('sample_cpp.log', f1, 'text/plain')),
                    ('files', ('test2.log', f2, 'text/plain'))
                ]
                success, response = self.run_test(
                    "Batch File Upload",
                    "POST",
                    "upload-batch",
                    200,
                    files=files
                )
                
            if success:
                count = response.get('count', 0)
                analyses = response.get('analyses', [])
                print(f"   Processed {count} files")
                print(f"   Analyses returned: {len(analyses)}")
                return count == 2
            return False
        finally:
            # Cleanup
            Path('/tmp/test2.log').unlink(missing_ok=True)

    def test_get_analysis(self):
        """Test retrieving analysis by ID"""
        if not self.analysis_id:
            print("❌ No analysis ID available")
            return False
            
        success, response = self.run_test(
            "Get Analysis by ID",
            "GET",
            f"analysis/{self.analysis_id}",
            200
        )
        
        if success:
            print(f"   Retrieved analysis for: {response.get('filename', 'unknown')}")
            return True
        return False

    def test_get_analyses_list(self):
        """Test retrieving list of analyses"""
        success, response = self.run_test(
            "Get Analyses List",
            "GET",
            "analyses",
            200
        )
        
        if success:
            analyses_count = len(response) if isinstance(response, list) else 0
            print(f"   Found {analyses_count} analyses")
            return True
        return False

    def test_export_analysis(self):
        """Test exporting analysis as JSON"""
        if not self.analysis_id:
            print("❌ No analysis ID available")
            return False
            
        success, response = self.run_test(
            "Export Analysis",
            "GET",
            f"export/{self.analysis_id}",
            200
        )
        
        if success:
            print(f"   Export successful")
            return True
        return False

    def test_invalid_endpoints(self):
        """Test error handling for invalid requests"""
        # Test non-existent analysis
        success, _ = self.run_test(
            "Invalid Analysis ID",
            "GET",
            "analysis/invalid-id",
            404
        )
        
        return success

def main():
    print("🚀 Starting C++ Log Analyzer Backend Tests")
    print("=" * 60)
    
    tester = CPPLogAnalyzerTester()
    
    # Run all tests
    tests = [
        tester.test_single_file_upload,
        tester.test_get_analysis,
        tester.test_get_analyses_list,
        tester.test_export_analysis,
        tester.test_batch_file_upload,
        tester.test_invalid_endpoints,
    ]
    
    for test in tests:
        try:
            test()
        except Exception as e:
            print(f"❌ Test failed with exception: {str(e)}")
    
    # Print results
    print("\n" + "=" * 60)
    print(f"📊 Tests Results: {tester.tests_passed}/{tester.tests_run} passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All backend tests passed!")
        return 0
    else:
        print("⚠️  Some backend tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())