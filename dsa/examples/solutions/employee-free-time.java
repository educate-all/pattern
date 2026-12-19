import java.util.*;

class Solution {
    public List<Interval> employeeFreeTime(List<List<Interval>> schedule) {
        List<Interval> all = new ArrayList<>();
        for (List<Interval> row : schedule)
            all.addAll(row);
        all.sort(Comparator.comparingInt(a -> a.start));
        List<Interval> free = new ArrayList<>();
        int end = all.get(0).end;
        for (int i = 1; i < all.size(); i++) {
            Interval cur = all.get(i);
            if (cur.start > end)
                free.add(new Interval(end, cur.start));
            end = Math.max(end, cur.end);
        }
        return free;
    }
}
