#include <vector>
#include <algorithm>
using namespace std;

class Solution {
   public:
    int maxCoins(vector<int>& nums) {
        int n = nums.size(), m = n + 2;
        vector<int> a(m, 1);
        for (int i = 0; i < n; ++i)
            a[i + 1] = nums[i];
        vector<vector<int>> dp(m, vector<int>(m, 0));

        for (int len = 2; len < m; ++len) {
            for (int l = 0; l + len < m; ++l) {
                int r = l + len;
                for (int k = l + 1; k < r; ++k) {
                    dp[l][r] = max(dp[l][r], a[l] * a[k] * a[r] + dp[l][k] + dp[k][r]);
                }
            }
        }
        return dp[0][m - 1];
    }
};
