// Reusable 0/1 Knapsack (1D Reverse Loop) Template
bool canPartition(const vector<int>& nums, int target) {
    vector<bool> dp(target + 1, false);
    dp[0] = true;
    for (int x : nums) {
        for (int s = target; s >= x; --s) {
            dp[s] = dp[s] || dp[s - x];
        }
    }
    return dp[target];
}
