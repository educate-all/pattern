from typing import List


class Solution:
    def maxCoins(self, nums: List[int]) -> int:
        a = [1] + nums + [1]
        m = len(a)
        dp = [[0] * m for _ in range(m)]
        for length in range(2, m):
            for l in range(m - length):
                r = l + length
                best = 0
                for k in range(l + 1, r):
                    val = a[l] * a[k] * a[r] + dp[l][k] + dp[k][r]
                    if val > best:
                        best = val
                dp[l][r] = best
        return dp[0][m - 1]
