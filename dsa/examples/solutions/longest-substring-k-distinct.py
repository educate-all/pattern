from collections import defaultdict


class Solution:
    def lengthOfLongestSubstringKDistinct(self, s: str, k: int) -> int:
        if k == 0:
            return 0
        freq = defaultdict(int)
        left = best = 0

        for right, ch in enumerate(s):
            freq[ch] += 1
            while len(freq) > k:
                freq[s[left]] -= 1
                if freq[s[left]] == 0:
                    del freq[s[left]]
                left += 1
            best = max(best, right - left + 1)
        return best
