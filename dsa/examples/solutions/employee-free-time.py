class Interval:
    def __init__(self, start: int = 0, end: int = 0):
        self.start = start
        self.end = end


class Solution:
    def employeeFreeTime(self, schedule: list[list[Interval]]) -> list[Interval]:
        all_ivs = sorted((iv for emp in schedule for iv in emp), key=lambda x: x.start)
        free_time = []
        max_end = all_ivs[0].end
        for iv in all_ivs[1:]:
            if iv.start > max_end:
                free_time.append(Interval(max_end, iv.start))
            if iv.end > max_end:
                max_end = iv.end
        return free_time
