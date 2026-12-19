from typing import List


class Solution:
    def shipWithinDays(self, weights: List[int], days: int) -> int:
        lo, hi = max(weights), sum(weights)

        def can_ship(cap: int) -> bool:
            d, load = 1, 0
            for w in weights:
                if load + w > cap:
                    d += 1
                    load = w
                    if d > days:
                        return False
                else:
                    load += w
            return True

        while lo < hi:
            mid = lo + (hi - lo) // 2
            if can_ship(mid):
                hi = mid
            else:
                lo = mid + 1
        return lo
