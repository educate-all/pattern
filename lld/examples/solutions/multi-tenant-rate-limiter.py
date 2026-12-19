from threading import Lock
from time import monotonic
from math import ceil


class TokenBucket:
    def __init__(self, capacity, refill_per_second):
        self.capacity, self.rate, self.tokens = capacity, refill_per_second, float(capacity)
        self.last, self.lock = monotonic(), Lock()

    def acquire(self, cost=1):
        with self.lock:
            now = monotonic()
            self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)
            self.last = now
            if self.tokens >= cost:
                self.tokens -= cost
                return {"allowed": True, "remaining": int(self.tokens), "retry_after_ms": 0}
            return {
                "allowed": False,
                "remaining": int(self.tokens),
                "retry_after_ms": ceil((cost - self.tokens) / self.rate * 1000),
            }


class MultiTenantLimiter:
    def __init__(self, default_capacity=100, refill_per_second=10):
        self.default = TokenBucket(default_capacity, refill_per_second)
        self.policies = {}
        self.lock = Lock()

    def set_policy(self, tenant_id, strategy):
        with self.lock:
            self.policies[tenant_id] = strategy

    def check(self, tenant_id, cost=1):
        with self.lock:
            strategy = self.policies.get(tenant_id, self.default)
        return strategy.acquire(cost)
