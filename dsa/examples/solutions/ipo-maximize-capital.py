import heapq
from typing import List


class Solution:
    def findMaximizedCapital(self, k: int, w: int, profits: List[int], capital: List[int]) -> int:
        proj = sorted(zip(capital, profits))
        max_profit = []
        idx, n = 0, len(proj)
        for _ in range(k):
            while idx < n and proj[idx][0] <= w:
                heapq.heappush(max_profit, -proj[idx][1])
                idx += 1
            if not max_profit:
                break
            w += -heapq.heappop(max_profit)
        return w
