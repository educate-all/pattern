import java.util.*;

record PricingContext(String sku, int baseCents, int demand, int inventory, String tier) {
}
record PriceAdjustment(String rule, int deltaCents, String reason) {
}
interface PricingRule {
    int priority();
    String group();
    boolean applies(PricingContext c);
    PriceAdjustment apply(PricingContext c);
}
final class SurgeRule implements PricingRule {
    public int priority() {
        return 10;
    }
    public String group() {
        return "surge";
    }
    public boolean applies(PricingContext c) {
        return c.demand() > c.inventory();
    }
    public PriceAdjustment apply(PricingContext c) {
        int delta = (int) (c.baseCents() * 0.20);
        return new PriceAdjustment("Surge", delta, "demand exceeds inventory");
    }
}
final class GoldDiscountRule implements PricingRule {
    public int priority() {
        return 20;
    }
    public String group() {
        return "loyalty";
    }
    public boolean applies(PricingContext c) {
        return c.tier().equals("GOLD");
    }
    public PriceAdjustment apply(PricingContext c) {
        return new PriceAdjustment("Gold", -(int) (c.baseCents() * 0.10), "gold tier discount");
    }
}
class PricingEngine {
    private final List<PricingRule> rules;
    PricingEngine(List<PricingRule> rules) {
        this.rules = new ArrayList<>(rules);
        this.rules.sort(Comparator.comparingInt(PricingRule::priority));
    }
    Map<String, Object> calculate(PricingContext c) {
        int total = c.baseCents();
        List<PriceAdjustment> applied = new ArrayList<>();
        Set<String> groups = new HashSet<>();
        for (PricingRule r : rules)
            if (r.applies(c) && groups.add(r.group())) {
                PriceAdjustment a = r.apply(c);
                total += a.deltaCents();
                applied.add(a);
            }
        total = Math.max(0, total);
        return Map.of("finalAmountCents", total, "breakdown", applied);
    }
}
