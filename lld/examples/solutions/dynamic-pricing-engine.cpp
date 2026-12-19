#include <bits/stdc++.h>
using namespace std;
struct PricingContext {
    string sku, tier;
    int baseCents, demand, inventory;
};
struct Adjustment {
    string rule, reason;
    int deltaCents;
};
class PricingRule {
   public:
    virtual ~PricingRule() = default;
    virtual int priority() const = 0;
    virtual string group() const = 0;
    virtual bool applies(const PricingContext&) const = 0;
    virtual Adjustment apply(const PricingContext&) const = 0;
};
class SurgeRule : public PricingRule {
   public:
    int priority() const override {
        return 10;
    }
    string group() const override {
        return "surge";
    }
    bool applies(const PricingContext& c) const override {
        return c.demand > c.inventory;
    }
    Adjustment apply(const PricingContext& c) const override {
        return {"Surge", "demand exceeds inventory", int(c.baseCents * .20)};
    }
};
class GoldDiscount : public PricingRule {
   public:
    int priority() const override {
        return 20;
    }
    string group() const override {
        return "loyalty";
    }
    bool applies(const PricingContext& c) const override {
        return c.tier == "GOLD";
    }
    Adjustment apply(const PricingContext& c) const override {
        return {"Gold", "gold tier discount", -int(c.baseCents * .10)};
    }
};
struct Price {
    int finalCents;
    vector<Adjustment> breakdown;
};
class PricingEngine {
    vector<shared_ptr<PricingRule>> rules;

   public:
    explicit PricingEngine(vector<shared_ptr<PricingRule>> rules) : rules(move(rules)) {
        sort(this->rules.begin(), this->rules.end(),
             [](auto& a, auto& b) { return a->priority() < b->priority(); });
    }
    Price calculate(const PricingContext& c) const {
        int total = c.baseCents;
        vector<Adjustment> rows;
        unordered_set<string> groups;
        for (auto& r : rules)
            if (r->applies(c) && groups.insert(r->group()).second) {
                auto a = r->apply(c);
                total += a.deltaCents;
                rows.push_back(a);
            }
        return {max(0, total), rows};
    }
};
