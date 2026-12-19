from dataclasses import dataclass
from enum import Enum


class Action(Enum):
    ALLOW = "ALLOW"
    REVIEW = "REVIEW"
    BLOCK = "BLOCK"


@dataclass(frozen=True)
class TransactionContext:
    tx_id: str
    user_id: str
    amount_cents: int
    ip_address: str


@dataclass(frozen=True)
class RuleResult:
    rule_name: str
    score_delta: int
    hard_block: bool
    reason: str


@dataclass(frozen=True)
class FraudDecision:
    action: Action
    total_score: int
    audit_trail: tuple


class FraudPipeline:
    def __init__(self, ordered_rules, review_threshold, block_threshold):
        self.rules, self.review_at, self.block_at = (
            tuple(ordered_rules),
            review_threshold,
            block_threshold,
        )

    def evaluate(self, ctx):
        score, audit, hard = 0, [], False
        for rule in self.rules:
            result = rule.evaluate(ctx)
            audit.append(result)
            score += result.score_delta
            if result.hard_block:
                hard = True
                break
        action = (
            Action.BLOCK
            if hard or score >= self.block_at
            else Action.REVIEW
            if score >= self.review_at
            else Action.ALLOW
        )
        return FraudDecision(action, score, tuple(audit))
