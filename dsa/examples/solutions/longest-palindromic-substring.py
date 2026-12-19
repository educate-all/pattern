class Solution:
    def longestPalindrome(self, s: str) -> str:
        n = len(s)
        start, best = 0, 1

        def expand(l: int, r: int) -> None:
            nonlocal start, best
            while l >= 0 and r < n and s[l] == s[r]:
                l -= 1
                r += 1
            if r - l - 1 > best:
                best = r - l - 1
                start = l + 1

        for i in range(n):
            expand(i, i)
            expand(i, i + 1)
        return s[start : start + best]
