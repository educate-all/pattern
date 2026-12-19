import java.util.*;

class Solution {
    public int leastInterval(char[] tasks, int n) {
        int[] freq = new int[26];
        for (char task : tasks)
            freq[task - 'A']++;
        Arrays.sort(freq);
        int max = freq[25], idle = (max - 1) * n;
        for (int i = 24; i >= 0 && idle > 0; i--)
            idle -= Math.min(max - 1, freq[i]);
        return tasks.length + Math.max(0, idle);
    }
}
