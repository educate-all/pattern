from collections import Counter
from typing import List


class Solution:
    def leastInterval(self, tasks: List[str], n: int) -> int:
        freq = Counter(tasks)
        max_f = max(freq.values())
        max_cnt = sum(1 for v in freq.values() if v == max_f)
        return max(len(tasks), (max_f - 1) * (n + 1) + max_cnt)
