from collections import deque
from typing import List


class Solution:
    def shortestPath(self, grid: List[List[int]], k: int) -> int:
        m, n = len(grid), len(grid[0])
        if k >= m + n - 2:
            return m + n - 2
        best_k = [[-1] * n for _ in range(m)]
        best_k[0][0] = k
        q = deque([(0, 0, k, 0)])
        while q:
            r, c, rem, steps = q.popleft()
            if r == m - 1 and c == n - 1:
                return steps
            for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nr, nc = r + dr, c + dc
                if 0 <= nr < m and 0 <= nc < n:
                    nk = rem - grid[nr][nc]
                    if nk >= 0 and nk > best_k[nr][nc]:
                        best_k[nr][nc] = nk
                        q.append((nr, nc, nk, steps + 1))
        return -1
