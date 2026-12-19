import java.util.*;
import java.util.concurrent.locks.ReentrantLock;

enum WorkflowStatus { IN_PROGRESS, APPROVED, REJECTED }
enum StageStatus { PENDING, ACTIVE, APPROVED, REJECTED }
final class StageSpec {
    final String id, escalationApprover;
    final Set<String> approvers;
    final int quorum;
    StageSpec(String id, Set<String> approvers, int quorum, String escalationApprover) {
        this.id = id;
        this.approvers = Set.copyOf(approvers);
        this.quorum = quorum;
        this.escalationApprover = escalationApprover;
    }
}
final class StageRuntime {
    final StageSpec spec;
    StageStatus status;
    final Set<String> approvers = new HashSet<>();
    final Set<String> approvedBy = new HashSet<>();
    StageRuntime(StageSpec spec, boolean active) {
        this.spec = spec;
        approvers.addAll(spec.approvers);
        status = active ? StageStatus.ACTIVE : StageStatus.PENDING;
    }
}
class ApprovalWorkflowInstance {
    private final List<StageRuntime> stages = new ArrayList<>();
    private final ReentrantLock lock = new ReentrantLock();
    private int active = 0;
    private WorkflowStatus status = WorkflowStatus.IN_PROGRESS;
    ApprovalWorkflowInstance(List<StageSpec> specs) {
        if (specs.isEmpty())
            throw new IllegalArgumentException();
        for (int i = 0; i < specs.size(); i++)
            stages.add(new StageRuntime(specs.get(i), i == 0));
    }
    public WorkflowStatus submitDecision(String actor, boolean approve) {
        lock.lock();
        try {
            if (status != WorkflowStatus.IN_PROGRESS)
                throw new IllegalStateException("workflow terminal");
            StageRuntime stage = stages.get(active);
            if (!stage.approvers.contains(actor))
                throw new SecurityException("unauthorized approver");
            if (!approve) {
                stage.status = StageStatus.REJECTED;
                status = WorkflowStatus.REJECTED;
                return status;
            }
            stage.approvedBy.add(actor);
            if (stage.approvedBy.size() >= stage.spec.quorum)
                advance();
            return status;
        } finally {
            lock.unlock();
        }
    }
    public void handleTimeoutEscalation() {
        lock.lock();
        try {
            if (status == WorkflowStatus.IN_PROGRESS)
                stages.get(active).approvers.add(stages.get(active).spec.escalationApprover);
        } finally {
            lock.unlock();
        }
    }
    private void advance() {
        stages.get(active).status = StageStatus.APPROVED;
        if (++active == stages.size())
            status = WorkflowStatus.APPROVED;
        else
            stages.get(active).status = StageStatus.ACTIVE;
    }
}
