from collections import defaultdict
from typing import List


class Solution:
    def subarraysWithKDistinct(self, nums: List[int], k: int) -> int:
        def at_most(limit: int) -> int:
            if limit < 0:
                return 0
            freq = defaultdict(int)
            left = total = 0
            for right, x in enumerate(nums):
                if freq[x] == 0:
                    limit -= 1
                freq[x] += 1
                while limit < 0:
                    freq[nums[left]] -= 1
                    if freq[nums[left]] == 0:
                        limit += 1
                    left += 1
                total += right - left + 1
            return total

        return at_most(k) - at_most(k - 1)
