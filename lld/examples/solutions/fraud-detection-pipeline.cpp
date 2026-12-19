#include <bits/stdc++.h>
using namespace std;
enum class Action { Allow, Review, Block };
struct Context {
    string txId, userId, ip;
    long amountCents;
};
struct RuleResult {
    string rule, reason;
    int scoreDelta;
    bool hardBlock;
};
class FraudRule {
   public:
    virtual ~FraudRule() = default;
    virtual RuleResult evaluate(const Context&) const = 0;
};
struct Decision {
    Action action;
    int score;
    vector<RuleResult> audit;
};
class FraudPipeline {
    vector<shared_ptr<FraudRule>> rules;
    int reviewAt, blockAt;

   public:
    FraudPipeline(vector<shared_ptr<FraudRule>> r, int review, int block)
        : rules(move(r)), reviewAt(review), blockAt(block) {
    }
    Decision evaluate(const Context& ctx) const {
        int score = 0;
        vector<RuleResult> audit;
        bool hard = false;
        for (auto& r : rules) {
            auto x = r->evaluate(ctx);
            score += x.scoreDelta;
            hard |= x.hardBlock;
            audit.push_back(move(x));
            if (hard)
                break;
        }
        return {hard || score >= blockAt ? Action::Block
                : score >= reviewAt      ? Action::Review
                                         : Action::Allow,
                score, move(audit)};
    }
};
