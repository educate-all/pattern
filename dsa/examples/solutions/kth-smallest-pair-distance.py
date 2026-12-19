from typing import List


class Solution:
    def smallestDistancePair(self, nums: List[int], k: int) -> int:
        nums.sort()
        n = len(nums)
        lo, hi = 0, nums[-1] - nums[0]

        def count_pairs(max_dist: int) -> int:
            cnt = l = 0
            for r in range(n):
                while nums[r] - nums[l] > max_dist:
                    l += 1
                cnt += r - l
            return cnt

        while lo < hi:
            mid = lo + (hi - lo) // 2
            if count_pairs(mid) >= k:
                hi = mid
            else:
                lo = mid + 1
        return lo
