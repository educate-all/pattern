from collections import deque
from typing import List


class Solution:
    def minimumTime(self, n: int, relations: List[List[int]], time: List[int]) -> int:
        adj = [[] for _ in range(n)]
        indeg = [0] * n
        for u, v in relations:
            adj[u - 1].append(v - 1)
            indeg[v - 1] += 1

        finish = [0] * n
        q = deque()
        for i in range(n):
            if indeg[i] == 0:
                q.append(i)
                finish[i] = time[i]

        while q:
            u = q.popleft()
            for v in adj[u]:
                finish[v] = max(finish[v], finish[u] + time[v])
                indeg[v] -= 1
                if indeg[v] == 0:
                    q.append(v)
        return max(finish)
