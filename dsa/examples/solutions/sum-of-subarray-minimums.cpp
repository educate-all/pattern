#include <vector>
#include <stack>
using namespace std;

class Solution {
   public:
    int sumSubarrayMins(vector<int>& arr) {
        const long long MOD = 1e9 + 7;
        int n = arr.size();
        stack<int> st;
        long long ans = 0;
        for (int i = 0; i <= n; ++i) {
            while (!st.empty() && (i == n || arr[st.top()] >= arr[i])) {
                int mid = st.top();
                st.pop();
                int left = st.empty() ? -1 : st.top();
                long long cnt = (long long)(mid - left) * (i - mid) % MOD;
                ans = (ans + cnt * arr[mid]) % MOD;
            }
            st.push(i);
        }
        return (int)ans;
    }
};
