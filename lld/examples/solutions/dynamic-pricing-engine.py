from dataclasses import dataclass


@dataclass(frozen=True)
class PricingContext:
    sku: str
    base_cents: int
    demand: int
    inventory: int
    tier: str


@dataclass(frozen=True)
class Adjustment:
    rule: str
    delta_cents: int
    reason: str


class PricingRule:
    priority = 100
    group = "default"

    def applies(self, ctx):
        raise NotImplementedError

    def apply(self, ctx):
        raise NotImplementedError


class SurgeRule(PricingRule):
    priority, group = 10, "surge"

    def applies(self, c):
        return c.demand > c.inventory

    def apply(self, c):
        return Adjustment("Surge", int(c.base_cents * 0.20), "demand exceeds inventory")


class GoldDiscountRule(PricingRule):
    priority, group = 20, "loyalty"

    def applies(self, c):
        return c.tier == "GOLD"

    def apply(self, c):
        return Adjustment("Gold", -int(c.base_cents * 0.10), "gold tier discount")


class PricingEngine:
    def __init__(self, rules):
        self.rules = sorted(rules, key=lambda r: r.priority)

    def calculate(self, ctx):
        total, rows, groups = ctx.base_cents, [], set()
        for rule in self.rules:
            if rule.group not in groups and rule.applies(ctx):
                groups.add(rule.group)
                row = rule.apply(ctx)
                rows.append(row)
                total += row.delta_cents
        return {"final_amount_cents": max(0, total), "breakdown": rows}
