class Solution {
    public int shipWithinDays(int[] weights, int days) {
        int lo = 0, hi = 0;
        for (int w : weights) {
            lo = Math.max(lo, w);
            hi += w;
        }
        while (lo < hi) {
            int cap = lo + (hi - lo) / 2, usedDays = 1, load = 0;
            for (int w : weights) {
                if (load + w > cap) {
                    usedDays++;
                    load = w;
                } else
                    load += w;
            }
            if (usedDays <= days)
                hi = cap;
            else
                lo = cap + 1;
        }
        return lo;
    }
}
