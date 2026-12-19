type WorkflowStatus = 'PENDING' | 'IN_PROGRESS' | 'APPROVED' | 'REJECTED';
type StageStatus = 'PENDING' | 'ACTIVE' | 'APPROVED' | 'REJECTED';

interface StageSpec {
  id: string;
  approvers: Set<string>;
  requiredApprovals: number;
  escalationApprover: string;
}

interface StageRuntime {
  spec: StageSpec;
  status: StageStatus;
  approvedBy: Set<string>;
  rejectedBy?: string;
}

class ApprovalWorkflowInstance {
  status: WorkflowStatus = 'IN_PROGRESS';
  activeStageIndex = 0;
  readonly stages: StageRuntime[];

  constructor(specs: StageSpec[]) {
    if (specs.length === 0) throw new Error('Workflow must have at least one stage');
    this.stages = specs.map((spec, idx) => ({
      spec,
      status: idx === 0 ? 'ACTIVE' : 'PENDING',
      approvedBy: new Set<string>(),
    }));
  }

  public submitDecision(actorId: string, decision: 'APPROVE' | 'REJECT'): WorkflowStatus {
    if (this.status !== 'IN_PROGRESS') {
      throw new Error('Workflow already terminal: ' + this.status);
    }

    const stage = this.stages[this.activeStageIndex];
    if (!stage.spec.approvers.has(actorId)) {
      throw new Error('Unauthorized approver: ' + actorId);
    }

    if (decision === 'REJECT') {
      stage.status = 'REJECTED';
      stage.rejectedBy = actorId;
      this.status = 'REJECTED';
      return this.status;
    }

    // Idempotent approval per actor
    stage.approvedBy.add(actorId);
    if (stage.approvedBy.size >= stage.spec.requiredApprovals) {
      stage.status = 'APPROVED';
      this.advanceStage();
    }
    return this.status;
  }

  public handleTimeoutEscalation(): void {
    if (this.status !== 'IN_PROGRESS') return;
    const stage = this.stages[this.activeStageIndex];
    stage.spec.approvers.add(stage.spec.escalationApprover);
  }

  private advanceStage(): void {
    this.activeStageIndex++;
    if (this.activeStageIndex >= this.stages.length) {
      this.status = 'APPROVED';
    } else {
      this.stages[this.activeStageIndex].status = 'ACTIVE';
    }
  }
}
