import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

final class RateLimitDecision {
    final boolean allowed;
    final long remaining;
    final long retryAfterMs;

    RateLimitDecision(boolean allowed, long remaining, long retryAfterMs) {
        this.allowed = allowed;
        this.remaining = remaining;
        this.retryAfterMs = retryAfterMs;
    }
}

interface RateLimitStrategy {
    RateLimitDecision tryAcquire(int cost);
}

final class TokenBucketStrategy implements RateLimitStrategy {
    private final double capacity;
    private final double refillTokensPerNano;
    private double availableTokens;
    private long lastRefillNanos;
    private final ReentrantLock lock = new ReentrantLock();

    TokenBucketStrategy(long capacity, double refillPerSecond) {
        this.capacity = capacity;
        this.refillTokensPerNano = refillPerSecond / 1_000_000_000.0;
        this.availableTokens = capacity;
        this.lastRefillNanos = System.nanoTime();
    }

    @Override
    public RateLimitDecision tryAcquire(int cost) {
        lock.lock();
        try {
            refill();
            if (availableTokens >= cost) {
                availableTokens -= cost;
                return new RateLimitDecision(true, (long) availableTokens, 0);
            }
            double deficit = cost - availableTokens;
            long waitMs = (long) Math.ceil((deficit / refillTokensPerNano) / 1_000_000.0);
            return new RateLimitDecision(false, 0, waitMs);
        } finally {
            lock.unlock();
        }
    }

    private void refill() {
        long now = System.nanoTime();
        long elapsed = now - lastRefillNanos;
        if (elapsed > 0) {
            availableTokens = Math.min(capacity, availableTokens + elapsed * refillTokensPerNano);
            lastRefillNanos = now;
        }
    }
}

public class MultiTenantRateLimiter {
    private final ConcurrentHashMap<String, RateLimitStrategy> tenantStrategies =
        new ConcurrentHashMap<>();
    private volatile long defaultCapacity = 100;
    private volatile double defaultRefillPerSec = 10.0;

    public void updateTenantPolicy(String tenantId, RateLimitStrategy newStrategy) {
        // Atomic swap: zero torn reads for concurrent callers
        tenantStrategies.put(tenantId, newStrategy);
    }

    public RateLimitDecision check(String tenantId, int cost) {
        RateLimitStrategy strategy = tenantStrategies.computeIfAbsent(
            tenantId, k -> new TokenBucketStrategy(defaultCapacity, defaultRefillPerSec));
        return strategy.tryAcquire(cost);
    }
}
