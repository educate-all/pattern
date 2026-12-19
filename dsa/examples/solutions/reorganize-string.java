import java.util.*;

class Solution {
    public String reorganizeString(String s) {
        int[] count = new int[26];
        for (char c : s.toCharArray())
            count[c - 'a']++;
        PriorityQueue<int[]> pq = new PriorityQueue<>((a, b) -> b[1] - a[1]);
        for (int i = 0; i < 26; i++)
            if (count[i] > 0)
                pq.offer(new int[] {i, count[i]});
        StringBuilder out = new StringBuilder();
        while (pq.size() > 1) {
            int[] a = pq.poll(), b = pq.poll();
            out.append((char) ('a' + a[0])).append((char) ('a' + b[0]));
            if (--a[1] > 0)
                pq.offer(a);
            if (--b[1] > 0)
                pq.offer(b);
        }
        if (!pq.isEmpty()) {
            int[] last = pq.poll();
            if (last[1] > 1)
                return "";
            out.append((char) ('a' + last[0]));
        }
        return out.toString();
    }
}
