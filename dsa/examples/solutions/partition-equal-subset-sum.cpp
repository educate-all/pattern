#include <vector>
#include <numeric>
using namespace std;

class Solution {
   public:
    bool canPartition(vector<int>& nums) {
        int sum = accumulate(nums.begin(), nums.end(), 0);
        if (sum % 2 != 0)
            return false;
        int target = sum / 2;
        vector<bool> dp(target + 1, false);
        dp[0] = true;
        for (int x : nums) {
            for (int s = target; s >= x; --s) {
                if (dp[s - x])
                    dp[s] = true;
            }
        }
        return dp[target];
    }
};
