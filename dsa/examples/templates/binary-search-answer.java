import java.util.function.LongPredicate;

long minFeasible(long lo, long hi, LongPredicate feasible) {
    while (lo < hi) {
        long mid = lo + (hi - lo) / 2;
        if (feasible.test(mid))
            hi = mid;
        else
            lo = mid + 1;
    }
    return lo;
