import java.util.*;

class Solution {
    public int[][] merge(int[][] intervals) {
        if (intervals.length == 0)
            return new int[0][2];
        Arrays.sort(intervals, Comparator.comparingInt(a -> a[0]));
        List<int[]> out = new ArrayList<>();
        for (int[] interval : intervals) {
            if (out.isEmpty() || out.get(out.size() - 1)[1] < interval[0])
                out.add(interval.clone());
            else
                out.get(out.size() - 1)[1] = Math.max(out.get(out.size() - 1)[1], interval[1]);
        }
        return out.toArray(new int[out.size()][]);
    }
}
