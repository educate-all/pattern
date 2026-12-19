import heapq
from typing import List


class Solution:
    def swimInWater(self, grid: List[List[int]]) -> int:
        n = len(grid)
        vis = [[False] * n for _ in range(n)]
        vis[0][0] = True
        pq = [(grid[0][0], 0, 0)]
        while pq:
            t, r, c = heapq.heappop(pq)
            if r == n - 1 and c == n - 1:
                return t
            for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nr, nc = r + dr, c + dc
                if 0 <= nr < n and 0 <= nc < n and not vis[nr][nc]:
                    vis[nr][nc] = True
                    heapq.heappush(pq, (max(t, grid[nr][nc]), nr, nc))
        return -1
