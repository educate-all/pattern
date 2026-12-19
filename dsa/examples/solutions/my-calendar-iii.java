import java.util.*;

class MyCalendarThree {
    private final TreeMap<Integer, Integer> delta = new TreeMap<>();
    public int book(int startTime, int endTime) {
        delta.merge(startTime, 1, Integer::sum);
        delta.merge(endTime, -1, Integer::sum);
        int active = 0, best = 0;
        for (int change : delta.values()) {
            active += change;
            best = Math.max(best, active);
        }
        return best;
    }
}
