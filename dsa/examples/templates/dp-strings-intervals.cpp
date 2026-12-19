// Reusable Interval DP Template (Bottom-Up by Length)
int intervalDP(int n) {
    vector<vector<int>> dp(n, vector<int>(n, 0));
    for (int len = 2; len < n; ++len) {
        for (int l = 0; l + len < n; ++l) {
            int r = l + len;
            for (int k = l + 1; k < r; ++k) {
                dp[l][r] = max(dp[l][r], dp[l][k] + dp[k][r] + gain(l, k, r));
            }
        }
    }
    return dp[0][n - 1];
}
