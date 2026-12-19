import heapq
from collections import Counter


class Solution:
    def reorganizeString(self, s: str) -> str:
        pq = [(-cnt, ch) for ch, cnt in Counter(s).items()]
        heapq.heapify(pq)
        res = []
        prev_cnt, prev_ch = 0, ''
        while pq:
            cnt, ch = heapq.heappop(pq)
            res.append(ch)
            if prev_cnt < 0:
                heapq.heappush(pq, (prev_cnt, prev_ch))
            prev_cnt, prev_ch = cnt + 1, ch
        ans = "".join(res)
        return ans if len(ans) == len(s) else ""
