import java.util.*;

enum DecisionAction { ALLOW, REVIEW, BLOCK }

final class TransactionContext {
    final String txId;
    final String userId;
    final long amountCents;
    final String ipAddress;

    TransactionContext(String txId, String userId, long amountCents, String ipAddress) {
        this.txId = txId;
        this.userId = userId;
        this.amountCents = amountCents;
        this.ipAddress = ipAddress;
    }
}

final class RuleResult {
    final String ruleName;
    final int scoreDelta;
    final boolean hardBlock;
    final String reason;

    RuleResult(String ruleName, int scoreDelta, boolean hardBlock, String reason) {
        this.ruleName = ruleName;
        this.scoreDelta = scoreDelta;
        this.hardBlock = hardBlock;
        this.reason = reason;
    }
}

interface FraudRule {
    RuleResult evaluate(TransactionContext ctx);
}

final class FraudDecision {
    final DecisionAction action;
    final int totalScore;
    final List<RuleResult> auditTrail;

    FraudDecision(DecisionAction action, int totalScore, List<RuleResult> auditTrail) {
        this.action = action;
        this.totalScore = totalScore;
        this.auditTrail = auditTrail;
    }
}

public class FraudDetectionPipeline {
    private final List<FraudRule> orderedRules;
    private final int reviewThreshold;
    private final int blockThreshold;

    public FraudDetectionPipeline(
        List<FraudRule> orderedRules, int reviewThreshold, int blockThreshold) {
        this.orderedRules = List.copyOf(orderedRules);
        this.reviewThreshold = reviewThreshold;
        this.blockThreshold = blockThreshold;
    }

    public FraudDecision evaluate(TransactionContext ctx) {
        int score = 0;
        List<RuleResult> trail = new ArrayList<>();

        for (FraudRule rule : orderedRules) {
            RuleResult res = rule.evaluate(ctx);
            trail.add(res);
            score += res.scoreDelta;

            if (res.hardBlock || score >= blockThreshold) {
                return new FraudDecision(DecisionAction.BLOCK, score, trail);
            }
        }

        DecisionAction action =
            (score >= reviewThreshold) ? DecisionAction.REVIEW : DecisionAction.ALLOW;
        return new FraudDecision(action, score, trail);
    }
}
