from dataclasses import dataclass, field
from enum import Enum, auto
from threading import RLock


class WorkflowStatus(Enum):
    IN_PROGRESS = auto()
    APPROVED = auto()
    REJECTED = auto()


class StageStatus(Enum):
    PENDING = auto()
    ACTIVE = auto()
    APPROVED = auto()
    REJECTED = auto()


@dataclass(frozen=True)
class StageSpec:
    id: str
    approvers: frozenset
    quorum: int
    escalation_approver: str


@dataclass
class StageRuntime:
    spec: StageSpec
    status: StageStatus
    approved_by: set = field(default_factory=set)


class ApprovalWorkflow:
    def __init__(self, specs):
        if not specs:
            raise ValueError("workflow needs stages")
        self.stages = [
            StageRuntime(s, StageStatus.ACTIVE if i == 0 else StageStatus.PENDING)
            for i, s in enumerate(specs)
        ]
        self.active, self.status, self.lock = 0, WorkflowStatus.IN_PROGRESS, RLock()

    def decide(self, actor, approve):
        with self.lock:
            if self.status != WorkflowStatus.IN_PROGRESS:
                raise RuntimeError("workflow terminal")
            stage = self.stages[self.active]
            if actor not in stage.spec.approvers:
                raise PermissionError("unauthorized approver")
            if not approve:
                stage.status = StageStatus.REJECTED
                self.status = WorkflowStatus.REJECTED
            else:
                stage.approved_by.add(actor)
                if len(stage.approved_by) >= stage.spec.quorum:
                    stage.status = StageStatus.APPROVED
                    self.active += 1
                    if self.active == len(self.stages):
                        self.status = WorkflowStatus.APPROVED
                    else:
                        self.stages[self.active].status = StageStatus.ACTIVE
            return self.status

    def escalate_timeout(self):
        with self.lock:
            if self.status == WorkflowStatus.IN_PROGRESS:
                return self.stages[self.active].spec.escalation_approver
