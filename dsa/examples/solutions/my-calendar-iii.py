from bisect import insort


class MyCalendarThree:
    def __init__(self):
        self.events = []

    def book(self, startTime: int, endTime: int) -> int:
        insort(self.events, (startTime, 1))
        insort(self.events, (endTime, -1))
        active = peak = 0
        for _, d in self.events:
            active += d
            if active > peak:
                peak = active
        return peak
