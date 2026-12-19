// Reusable Binary Search on Answer Template (Min Feasible)
long long minFeasible(long long lo, long long hi, auto feasible) {
    while (lo < hi) {
        long long mid = lo + (hi - lo) / 2;
        if (feasible(mid))
            hi = mid;
        else
            lo = mid + 1;
    }
    return lo;
}
