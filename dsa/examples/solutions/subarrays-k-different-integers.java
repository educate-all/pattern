import java.util.*;

class Solution {
    private int atMost(int[] nums, int k) {
        if (k < 0)
            return 0;
        Map<Integer, Integer> freq = new HashMap<>();
        int left = 0, total = 0;
        for (int right = 0; right < nums.length; right++) {
            if (freq.getOrDefault(nums[right], 0) == 0)
                k--;
            freq.put(nums[right], freq.getOrDefault(nums[right], 0) + 1);
            while (k < 0) {
                int x = nums[left++], count = freq.get(x) - 1;
                if (count == 0) {
                    freq.remove(x);
                    k++;
                } else
                    freq.put(x, count);
            }
            total += right - left + 1;
        }
        return total;
    }
    public int subarraysWithKDistinct(int[] nums, int k) {
        return atMost(nums, k) - atMost(nums, k - 1);
    }
}
