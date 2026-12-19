interface Gain {
    int apply(int left, int split, int right);
}

int intervalDP(int n, Gain gain) {
    int[][] dp = new int[n][n];
    for (int len = 2; len < n; len++) {
        for (int left = 0; left + len < n; left++) {
            int right = left + len;
            for (int split = left + 1; split < right; split++) {
                dp[left][right] = Math.max(dp[left][right],
                    dp[left][split] + dp[split][right] + gain.apply(left, split, right));
            }
        }
    }
    return dp[0][n - 1];
}
