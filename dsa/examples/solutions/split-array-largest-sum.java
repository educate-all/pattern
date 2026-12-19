class Solution {
    public int splitArray(int[] nums, int k) {
        long lo = 0, hi = 0;
        for (int x : nums) {
            lo = Math.max(lo, x);
            hi += x;
        }
        while (lo < hi) {
            long mid = lo + (hi - lo) / 2, sum = 0;
            int parts = 1;
            for (int x : nums) {
                if (sum + x > mid) {
                    parts++;
                    sum = x;
                } else
                    sum += x;
            }
            if (parts <= k)
                hi = mid;
            else
                lo = mid + 1;
        }
        return (int) lo;
    }
}
