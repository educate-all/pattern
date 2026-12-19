interface PricingContext {
  readonly baseAmount: number;
  readonly demandRatio: number;
  readonly userTier: 'STANDARD' | 'GOLD';
  readonly couponCode?: string;
}

interface PriceAdjustment {
  ruleId: string;
  delta: number;
  reason: string;
}

interface PricingRule {
  readonly id: string;
  readonly priority: number; // Lower runs first
  readonly exclusiveGroup?: string;
  matches(ctx: PricingContext): boolean;
  computeDelta(currentAmount: number, ctx: PricingContext): PriceAdjustment;
}

class SurgePricingRule implements PricingRule {
  readonly id = 'SURGE_MULTIPLIER';
  readonly priority = 10;
  matches(ctx: PricingContext): boolean {
    return ctx.demandRatio > 1.5;
  }
  computeDelta(currentAmount: number, ctx: PricingContext): PriceAdjustment {
    const multiplier = Math.min(2.5, 1 + (ctx.demandRatio - 1.5) * 0.5);
    const delta = Number((currentAmount * (multiplier - 1)).toFixed(2));
    return { ruleId: this.id, delta, reason: 'High demand surge x' + multiplier.toFixed(2) };
  }
}

class GoldLoyaltyDiscountRule implements PricingRule {
  readonly id = 'GOLD_10_PCT';
  readonly priority = 20;
  readonly exclusiveGroup = 'DISCOUNT';
  matches(ctx: PricingContext): boolean {
    return ctx.userTier === 'GOLD';
  }
  computeDelta(currentAmount: number): PriceAdjustment {
    const delta = -Number((currentAmount * 0.1).toFixed(2));
    return { ruleId: this.id, delta, reason: 'Gold member 10% discount' };
  }
}

class PricingEngine {
  constructor(private readonly rules: PricingRule[]) {}

  public calculate(ctx: PricingContext): { finalAmount: number; breakdown: PriceAdjustment[] } {
    const matched = this.rules
      .filter((r) => r.matches(ctx))
      .sort((a, b) => a.priority - b.priority);

    let amount = ctx.baseAmount;
    const breakdown: PriceAdjustment[] = [];
    const grouped = new Map<string, PricingRule[]>();

    for (const rule of matched) {
      if (!rule.exclusiveGroup) {
        const adj = rule.computeDelta(amount, ctx);
        amount = Math.max(0, Number((amount + adj.delta).toFixed(2)));
        breakdown.push(adj);
      } else {
        const list = grouped.get(rule.exclusiveGroup) || [];
        list.push(rule);
        grouped.set(rule.exclusiveGroup, list);
      }
    }

    // Resolve each exclusive group by picking the lowest delta (best discount for user)
    for (const groupRules of grouped.values()) {
      let bestAdj: PriceAdjustment | null = null;
      for (const r of groupRules) {
        const adj = r.computeDelta(amount, ctx);
        if (!bestAdj || adj.delta < bestAdj.delta) bestAdj = adj;
      }
      if (bestAdj) {
        amount = Math.max(0, Number((amount + bestAdj.delta).toFixed(2)));
        breakdown.push(bestAdj);
      }
    }

    return { finalAmount: amount, breakdown };
  }
}
