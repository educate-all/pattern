from typing import List


class Solution:
    def canPartition(self, nums: List[int]) -> bool:
        total = sum(nums)
        if total % 2 != 0:
            return False
        target = total // 2
        bits = 1
        for x in nums:
            bits |= bits << x
        return bool(bits & (1 << target))
