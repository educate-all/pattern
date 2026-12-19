import java.util.*;

class Solution {
    public int lengthOfLongestSubstringKDistinct(String s, int k) {
        if (k == 0)
            return 0;
        Map<Character, Integer> freq = new HashMap<>();
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            freq.put(c, freq.getOrDefault(c, 0) + 1);
            while (freq.size() > k) {
                char drop = s.charAt(left++);
                int count = freq.get(drop) - 1;
                if (count == 0)
                    freq.remove(drop);
                else
                    freq.put(drop, count);
            }
            best = Math.max(best, right - left + 1);
        }
        return best;
    }
}
