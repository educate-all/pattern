from typing import List


class Solution:
    def minMeetingRooms(self, intervals: List[List[int]]) -> int:
        events = []
        for s, e in intervals:
            events.append((s, 1))
            events.append((e, -1))
        events.sort()
        active = peak = 0
        for _, d in events:
            active += d
            if active > peak:
                peak = active
        return peak
