#include <bits/stdc++.h>
using namespace std;
struct Decision {
    bool allowed;
    long remaining;
    long retryAfterMs;
};
class RateLimitStrategy {
   public:
    virtual ~RateLimitStrategy() = default;
    virtual Decision acquire(int cost) = 0;
};
class TokenBucket : public RateLimitStrategy {
    double capacity, rate, tokens;
    chrono::steady_clock::time_point last = chrono::steady_clock::now();
    mutex lock;

   public:
    TokenBucket(double capacity, double refillPerSecond)
        : capacity(capacity), rate(refillPerSecond), tokens(capacity) {
    }
    Decision acquire(int cost) override {
        lock_guard<mutex> g(lock);
        auto now = chrono::steady_clock::now();
        tokens = min(capacity, tokens + chrono::duration<double>(now - last).count() * rate);
        last = now;
        if (tokens >= cost) {
            tokens -= cost;
            return {true, (long)tokens, 0};
        }
        return {false, (long)tokens, (long)ceil((cost - tokens) / rate * 1000)};
    }
};
class MultiTenantLimiter {
    unordered_map<string, shared_ptr<RateLimitStrategy>> policies;
    mutex lock;
    shared_ptr<RateLimitStrategy> fallback = make_shared<TokenBucket>(100, 10);

   public:
    void setPolicy(const string& tenant, shared_ptr<RateLimitStrategy> p) {
        lock_guard<mutex> g(lock);
        policies[tenant] = move(p);
    }
    Decision check(const string& tenant, int cost) {
        shared_ptr<RateLimitStrategy> p;
        {
            lock_guard<mutex> g(lock);
            auto i = policies.find(tenant);
            p = i == policies.end() ? fallback : i->second;
        }
        return p->acquire(cost);
    }
};
