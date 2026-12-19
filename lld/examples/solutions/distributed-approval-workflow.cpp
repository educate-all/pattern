#include <bits/stdc++.h>
using namespace std;
enum class WorkflowStatus { InProgress, Approved, Rejected };
enum class StageStatus { Pending, Active, Approved, Rejected };
struct StageSpec {
    string id, escalationApprover;
    unordered_set<string> approvers;
    size_t quorum;
};
struct StageRuntime {
    StageSpec spec;
    StageStatus status;
    unordered_set<string> approvedBy;
};
class ApprovalWorkflow {
    vector<StageRuntime> stages;
    size_t active = 0;
    WorkflowStatus status = WorkflowStatus::InProgress;
    mutex lock;

   public:
    explicit ApprovalWorkflow(vector<StageSpec> specs) {
        if (specs.empty())
            throw invalid_argument("empty workflow");
        for (size_t i = 0; i < specs.size(); ++i)
            stages.push_back(
                {move(specs[i]), i == 0 ? StageStatus::Active : StageStatus::Pending, {}});
    }
    WorkflowStatus decide(const string& actor, bool approve) {
        lock_guard<mutex> g(lock);
        if (status != WorkflowStatus::InProgress)
            throw logic_error("workflow terminal");
        auto& stage = stages[active];
        if (!stage.spec.approvers.count(actor))
            throw runtime_error("unauthorized approver");
        if (!approve) {
            stage.status = StageStatus::Rejected;
            return status = WorkflowStatus::Rejected;
        }
        stage.approvedBy.insert(actor);
        if (stage.approvedBy.size() >= stage.spec.quorum) {
            stage.status = StageStatus::Approved;
            if (++active == stages.size())
                status = WorkflowStatus::Approved;
            else
                stages[active].status = StageStatus::Active;
        }
        return status;
    }
};
