import java.util.*;

class Solution {
    public int minMeetingRooms(int[][] intervals) {
        Arrays.sort(intervals, Comparator.comparingInt(a -> a[0]));
        PriorityQueue<Integer> ends = new PriorityQueue<>();
        int best = 0;
        for (int[] meeting : intervals) {
            while (!ends.isEmpty() && ends.peek() <= meeting[0])
                ends.poll();
            ends.offer(meeting[1]);
            best = Math.max(best, ends.size());
        }
        return best;
    }
}
