from typing import List


class Solution:
    def minCostConnectPoints(self, points: List[List[int]]) -> int:
        n = len(points)
        min_dist = [float('inf')] * n
        in_mst = [False] * n
        min_dist[0] = 0
        total = 0

        for _ in range(n):
            u = -1
            for j in range(n):
                if not in_mst[j] and (u == -1 or min_dist[j] < min_dist[u]):
                    u = j
            in_mst[u] = True
            total += min_dist[u]
            for v in range(n):
                if not in_mst[v]:
                    d = abs(points[u][0] - points[v][0]) + abs(points[u][1] - points[v][1])
                    if d < min_dist[v]:
                        min_dist[v] = d
        return int(total)
