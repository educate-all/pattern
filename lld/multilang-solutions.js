// Additional LLD implementations. Existing Java and TypeScript snippets stay
// in lld/index.html; these keyed variants keep the problem data readable.
window.LLD_LANGUAGE_PORTS = {
  'order-payment-lifecycle': {
    cpp: `#include <bits/stdc++.h>
using namespace std;

enum class State { Created, PaymentPending, Paid, Fulfilled, Cancelled, RefundPending, Refunded };
enum class Event { StartPayment, PaymentSucceeded, PaymentFailed, Fulfill, Cancel, RefundCompleted };
struct Order { State state = State::Created; uint64_t version = 0; unordered_set<string> keys; vector<string> audit; mutex lock; };
struct Rule { State next; string outboxEvent; };

class OrderLifecycleEngine {
    unordered_map<State, unordered_map<Event, Rule>> rules;
    mutex storeLock;
    unordered_map<string, shared_ptr<Order>> orders;
    shared_ptr<Order> get(const string& id) {
        lock_guard<mutex> g(storeLock);
        auto& p = orders[id]; if (!p) p = make_shared<Order>(); return p;
    }
public:
    OrderLifecycleEngine() {
        rules[State::Created][Event::StartPayment] = {State::PaymentPending, "PaymentRequested"};
        rules[State::Created][Event::Cancel] = {State::Cancelled, "OrderCancelled"};
        rules[State::PaymentPending][Event::PaymentSucceeded] = {State::Paid, "OrderPaid"};
        rules[State::PaymentPending][Event::PaymentFailed] = {State::Cancelled, "PaymentFailed"};
        rules[State::PaymentPending][Event::Cancel] = {State::Cancelled, "OrderCancelled"};
        rules[State::Paid][Event::Fulfill] = {State::Fulfilled, "OrderFulfilled"};
        rules[State::Paid][Event::Cancel] = {State::RefundPending, "RefundInitiated"};
        rules[State::RefundPending][Event::RefundCompleted] = {State::Refunded, "OrderRefunded"};
    }
    State apply(const string& id, Event event, const string& key) {
        auto order = get(id); lock_guard<mutex> g(order->lock);
        if (order->keys.count(key)) return order->state;
        auto from = rules.find(order->state);
        if (from == rules.end() || !from->second.count(event)) throw logic_error("invalid transition");
        State previous = order->state; const Rule& rule = from->second.at(event);
        order->state = rule.next; ++order->version; order->keys.insert(key);
        order->audit.push_back(to_string((int)previous) + " -> " + to_string((int)order->state));
        // Persist state, idempotency key, audit, and outbox event atomically.
        return order->state;
    }
};`,
    python: `from dataclasses import dataclass, field
from enum import Enum, auto
from threading import Lock

class State(Enum):
    CREATED = auto(); PAYMENT_PENDING = auto(); PAID = auto(); FULFILLED = auto()
    CANCELLED = auto(); REFUND_PENDING = auto(); REFUNDED = auto()

class Event(Enum):
    START_PAYMENT = auto(); PAYMENT_SUCCEEDED = auto(); PAYMENT_FAILED = auto()
    FULFILL = auto(); CANCEL = auto(); REFUND_COMPLETED = auto()

@dataclass
class Order:
    state: State = State.CREATED
    version: int = 0
    keys: set = field(default_factory=set)
    audit: list = field(default_factory=list)
    lock: Lock = field(default_factory=Lock)

class OrderLifecycleEngine:
    def __init__(self):
        self.orders, self.store_lock = {}, Lock()
        self.rules = {
            (State.CREATED, Event.START_PAYMENT): (State.PAYMENT_PENDING, "PaymentRequested"),
            (State.CREATED, Event.CANCEL): (State.CANCELLED, "OrderCancelled"),
            (State.PAYMENT_PENDING, Event.PAYMENT_SUCCEEDED): (State.PAID, "OrderPaid"),
            (State.PAYMENT_PENDING, Event.PAYMENT_FAILED): (State.CANCELLED, "PaymentFailed"),
            (State.PAYMENT_PENDING, Event.CANCEL): (State.CANCELLED, "OrderCancelled"),
            (State.PAID, Event.FULFILL): (State.FULFILLED, "OrderFulfilled"),
            (State.PAID, Event.CANCEL): (State.REFUND_PENDING, "RefundInitiated"),
            (State.REFUND_PENDING, Event.REFUND_COMPLETED): (State.REFUNDED, "OrderRefunded"),
        }
    def apply(self, order_id, event, key):
        with self.store_lock:
            order = self.orders.setdefault(order_id, Order())
        with order.lock:
            if key in order.keys: return order.state
            rule = self.rules.get((order.state, event))
            if rule is None: raise ValueError(f"invalid transition: {order.state} + {event}")
            previous, (order.state, outbox_event) = order.state, rule
            order.version += 1; order.keys.add(key)
            order.audit.append((previous, order.state, event))
            # Persist state and outbox event in the same database transaction.
            return order.state`
  },
  'multi-elevator-dispatch': {
    cpp: `#include <bits/stdc++.h>
using namespace std;
enum class CarState { Idle, Up, Down, DoorOpen, Maintenance, Emergency };
enum class Direction { Up, Down };
class ElevatorCar {
    int id, floor = 0; CarState state = CarState::Idle;
    set<int> up, down; mutable mutex lock;
public:
    explicit ElevatorCar(int id) : id(id) {}
    void addStop(int target) {
        lock_guard<mutex> g(lock);
        if (state == CarState::Maintenance || state == CarState::Emergency) throw logic_error("car unavailable");
        if (target > floor) up.insert(target); else if (target < floor) down.insert(target); else state = CarState::DoorOpen;
    }
    void step() {
        lock_guard<mutex> g(lock);
        if (state == CarState::Maintenance) return;
        if (state == CarState::Emergency) { if (floor > 0) --floor; else state = CarState::DoorOpen; return; }
        if (state == CarState::DoorOpen) { state = !up.empty() ? CarState::Up : !down.empty() ? CarState::Down : CarState::Idle; return; }
        if (!up.empty() && (state != CarState::Down || down.empty())) { state = CarState::Up; if (up.erase(++floor)) state = CarState::DoorOpen; }
        else if (!down.empty()) { state = CarState::Down; if (down.erase(--floor)) state = CarState::DoorOpen; }
        else state = CarState::Idle;
    }
    void emergency() { lock_guard<mutex> g(lock); up.clear(); down.clear(); state = CarState::Emergency; }
    int estimate(int requestedFloor, Direction dir) const {
        lock_guard<mutex> g(lock);
        if (state == CarState::Maintenance || state == CarState::Emergency) return INT_MAX;
        bool aligned = state == CarState::Idle || (state == CarState::Up && dir == Direction::Up && requestedFloor >= floor)
            || (state == CarState::Down && dir == Direction::Down && requestedFloor <= floor);
        return abs(floor - requestedFloor) + (aligned ? 0 : 20);
    }
};`,
    python: `from enum import Enum, auto
from threading import RLock

class CarState(Enum):
    IDLE = auto(); UP = auto(); DOWN = auto(); DOOR_OPEN = auto(); MAINTENANCE = auto(); EMERGENCY = auto()

class ElevatorCar:
    def __init__(self, car_id):
        self.id, self.floor, self.state = car_id, 0, CarState.IDLE
        self.up_stops, self.down_stops, self.lock = set(), set(), RLock()
    def add_stop(self, floor):
        with self.lock:
            if self.state in (CarState.MAINTENANCE, CarState.EMERGENCY): raise RuntimeError("car unavailable")
            if floor > self.floor: self.up_stops.add(floor)
            elif floor < self.floor: self.down_stops.add(floor)
            else: self.state = CarState.DOOR_OPEN
    def step(self):
        with self.lock:
            if self.state == CarState.MAINTENANCE: return
            if self.state == CarState.EMERGENCY:
                self.floor = max(0, self.floor - 1)
                if self.floor == 0: self.state = CarState.DOOR_OPEN
                return
            if self.state == CarState.DOOR_OPEN:
                self.state = CarState.UP if self.up_stops else CarState.DOWN if self.down_stops else CarState.IDLE
                return
            if self.up_stops and (self.state != CarState.DOWN or not self.down_stops):
                self.state = CarState.UP; self.floor += 1
                if self.floor in self.up_stops: self.up_stops.remove(self.floor); self.state = CarState.DOOR_OPEN
            elif self.down_stops:
                self.state = CarState.DOWN; self.floor -= 1
                if self.floor in self.down_stops: self.down_stops.remove(self.floor); self.state = CarState.DOOR_OPEN
            else: self.state = CarState.IDLE
    def trigger_emergency(self):
        with self.lock: self.up_stops.clear(); self.down_stops.clear(); self.state = CarState.EMERGENCY
    def estimate_cost(self, floor, direction):
        with self.lock:
            if self.state in (CarState.MAINTENANCE, CarState.EMERGENCY): return float('inf')
            aligned = self.state == CarState.IDLE or (self.state == CarState.UP and direction == 'UP' and floor >= self.floor) or (self.state == CarState.DOWN and direction == 'DOWN' and floor <= self.floor)
            return abs(self.floor - floor) + (0 if aligned else 20)`
  },
  'distributed-approval-workflow': {
    java: `import java.util.*;
import java.util.concurrent.locks.ReentrantLock;

enum WorkflowStatus { IN_PROGRESS, APPROVED, REJECTED }
enum StageStatus { PENDING, ACTIVE, APPROVED, REJECTED }
final class StageSpec {
    final String id, escalationApprover; final Set<String> approvers; final int quorum;
    StageSpec(String id, Set<String> approvers, int quorum, String escalationApprover) { this.id=id; this.approvers=Set.copyOf(approvers); this.quorum=quorum; this.escalationApprover=escalationApprover; }
}
final class StageRuntime {
    final StageSpec spec; StageStatus status; final Set<String> approvers = new HashSet<>(); final Set<String> approvedBy = new HashSet<>();
    StageRuntime(StageSpec spec, boolean active) { this.spec=spec; approvers.addAll(spec.approvers); status=active?StageStatus.ACTIVE:StageStatus.PENDING; }
}
class ApprovalWorkflowInstance {
    private final List<StageRuntime> stages = new ArrayList<>(); private final ReentrantLock lock = new ReentrantLock();
    private int active = 0; private WorkflowStatus status = WorkflowStatus.IN_PROGRESS;
    ApprovalWorkflowInstance(List<StageSpec> specs) { if (specs.isEmpty()) throw new IllegalArgumentException(); for (int i=0;i<specs.size();i++) stages.add(new StageRuntime(specs.get(i), i==0)); }
    public WorkflowStatus submitDecision(String actor, boolean approve) {
        lock.lock(); try {
            if (status != WorkflowStatus.IN_PROGRESS) throw new IllegalStateException("workflow terminal");
            StageRuntime stage=stages.get(active); if (!stage.approvers.contains(actor)) throw new SecurityException("unauthorized approver");
            if (!approve) { stage.status=StageStatus.REJECTED; status=WorkflowStatus.REJECTED; return status; }
            stage.approvedBy.add(actor); if (stage.approvedBy.size() >= stage.spec.quorum) advance(); return status;
        } finally { lock.unlock(); }
    }
    public void handleTimeoutEscalation() { lock.lock(); try { if (status==WorkflowStatus.IN_PROGRESS) stages.get(active).approvers.add(stages.get(active).spec.escalationApprover); } finally { lock.unlock(); } }
    private void advance() { stages.get(active).status=StageStatus.APPROVED; if (++active==stages.size()) status=WorkflowStatus.APPROVED; else stages.get(active).status=StageStatus.ACTIVE; }
}`,
    cpp: `#include <bits/stdc++.h>
using namespace std;
enum class WorkflowStatus { InProgress, Approved, Rejected };
enum class StageStatus { Pending, Active, Approved, Rejected };
struct StageSpec { string id, escalationApprover; unordered_set<string> approvers; size_t quorum; };
struct StageRuntime { StageSpec spec; StageStatus status; unordered_set<string> approvedBy; };
class ApprovalWorkflow {
    vector<StageRuntime> stages; size_t active = 0; WorkflowStatus status = WorkflowStatus::InProgress; mutex lock;
public:
    explicit ApprovalWorkflow(vector<StageSpec> specs) {
        if (specs.empty()) throw invalid_argument("empty workflow");
        for (size_t i=0;i<specs.size();++i) stages.push_back({move(specs[i]), i==0?StageStatus::Active:StageStatus::Pending,{}});
    }
    WorkflowStatus decide(const string& actor, bool approve) {
        lock_guard<mutex> g(lock); if (status!=WorkflowStatus::InProgress) throw logic_error("workflow terminal");
        auto& stage=stages[active]; if (!stage.spec.approvers.count(actor)) throw runtime_error("unauthorized approver");
        if (!approve) { stage.status=StageStatus::Rejected; return status=WorkflowStatus::Rejected; }
        stage.approvedBy.insert(actor); if (stage.approvedBy.size()>=stage.spec.quorum) {
            stage.status=StageStatus::Approved; if (++active==stages.size()) status=WorkflowStatus::Approved; else stages[active].status=StageStatus::Active;
        }
        return status;
    }
};`,
    python: `from dataclasses import dataclass, field
from enum import Enum, auto
from threading import RLock

class WorkflowStatus(Enum): IN_PROGRESS = auto(); APPROVED = auto(); REJECTED = auto()
class StageStatus(Enum): PENDING = auto(); ACTIVE = auto(); APPROVED = auto(); REJECTED = auto()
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
        if not specs: raise ValueError("workflow needs stages")
        self.stages = [StageRuntime(s, StageStatus.ACTIVE if i == 0 else StageStatus.PENDING) for i, s in enumerate(specs)]
        self.active, self.status, self.lock = 0, WorkflowStatus.IN_PROGRESS, RLock()
    def decide(self, actor, approve):
        with self.lock:
            if self.status != WorkflowStatus.IN_PROGRESS: raise RuntimeError("workflow terminal")
            stage = self.stages[self.active]
            if actor not in stage.spec.approvers: raise PermissionError("unauthorized approver")
            if not approve:
                stage.status = StageStatus.REJECTED; self.status = WorkflowStatus.REJECTED
            else:
                stage.approved_by.add(actor)
                if len(stage.approved_by) >= stage.spec.quorum:
                    stage.status = StageStatus.APPROVED; self.active += 1
                    if self.active == len(self.stages): self.status = WorkflowStatus.APPROVED
                    else: self.stages[self.active].status = StageStatus.ACTIVE
            return self.status
    def escalate_timeout(self):
        with self.lock:
            if self.status == WorkflowStatus.IN_PROGRESS: return self.stages[self.active].spec.escalation_approver`
  },
  'multi-tenant-rate-limiter': {
    cpp: `#include <bits/stdc++.h>
using namespace std;
struct Decision { bool allowed; long remaining; long retryAfterMs; };
class RateLimitStrategy { public: virtual ~RateLimitStrategy()=default; virtual Decision acquire(int cost)=0; };
class TokenBucket : public RateLimitStrategy {
    double capacity, rate, tokens; chrono::steady_clock::time_point last=chrono::steady_clock::now(); mutex lock;
public:
    TokenBucket(double capacity, double refillPerSecond):capacity(capacity),rate(refillPerSecond),tokens(capacity){}
    Decision acquire(int cost) override {
        lock_guard<mutex> g(lock); auto now=chrono::steady_clock::now();
        tokens=min(capacity,tokens+chrono::duration<double>(now-last).count()*rate); last=now;
        if (tokens>=cost) { tokens-=cost; return {true,(long)tokens,0}; }
        return {false,(long)tokens,(long)ceil((cost-tokens)/rate*1000)};
    }
};
class MultiTenantLimiter {
    unordered_map<string,shared_ptr<RateLimitStrategy>> policies; mutex lock;
    shared_ptr<RateLimitStrategy> fallback=make_shared<TokenBucket>(100,10);
public:
    void setPolicy(const string& tenant, shared_ptr<RateLimitStrategy> p) { lock_guard<mutex> g(lock); policies[tenant]=move(p); }
    Decision check(const string& tenant,int cost) { shared_ptr<RateLimitStrategy> p; { lock_guard<mutex> g(lock); auto i=policies.find(tenant); p=i==policies.end()?fallback:i->second; } return p->acquire(cost); }
};`,
    python: `from threading import Lock
from time import monotonic
from math import ceil

class TokenBucket:
    def __init__(self, capacity, refill_per_second):
        self.capacity, self.rate, self.tokens = capacity, refill_per_second, float(capacity)
        self.last, self.lock = monotonic(), Lock()
    def acquire(self, cost=1):
        with self.lock:
            now = monotonic(); self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate); self.last = now
            if self.tokens >= cost:
                self.tokens -= cost; return {"allowed": True, "remaining": int(self.tokens), "retry_after_ms": 0}
            return {"allowed": False, "remaining": int(self.tokens), "retry_after_ms": ceil((cost - self.tokens) / self.rate * 1000)}

class MultiTenantLimiter:
    def __init__(self, default_capacity=100, refill_per_second=10):
        self.default = TokenBucket(default_capacity, refill_per_second); self.policies = {}; self.lock = Lock()
    def set_policy(self, tenant_id, strategy):
        with self.lock: self.policies[tenant_id] = strategy
    def check(self, tenant_id, cost=1):
        with self.lock: strategy = self.policies.get(tenant_id, self.default)
        return strategy.acquire(cost)`
  },
  'dynamic-pricing-engine': {
    java: `import java.util.*;

record PricingContext(String sku, int baseCents, int demand, int inventory, String tier) {}
record PriceAdjustment(String rule, int deltaCents, String reason) {}
interface PricingRule { int priority(); String group(); boolean applies(PricingContext c); PriceAdjustment apply(PricingContext c); }
final class SurgeRule implements PricingRule {
    public int priority(){return 10;} public String group(){return "surge";}
    public boolean applies(PricingContext c){return c.demand()>c.inventory();}
    public PriceAdjustment apply(PricingContext c){int delta=(int)(c.baseCents()*0.20);return new PriceAdjustment("Surge",delta,"demand exceeds inventory");}
}
final class GoldDiscountRule implements PricingRule {
    public int priority(){return 20;} public String group(){return "loyalty";}
    public boolean applies(PricingContext c){return c.tier().equals("GOLD");}
    public PriceAdjustment apply(PricingContext c){return new PriceAdjustment("Gold",-(int)(c.baseCents()*0.10),"gold tier discount");}
}
class PricingEngine {
    private final List<PricingRule> rules;
    PricingEngine(List<PricingRule> rules){this.rules=new ArrayList<>(rules);this.rules.sort(Comparator.comparingInt(PricingRule::priority));}
    Map<String,Object> calculate(PricingContext c){int total=c.baseCents();List<PriceAdjustment> applied=new ArrayList<>();Set<String> groups=new HashSet<>();
        for(PricingRule r:rules)if(r.applies(c)&&groups.add(r.group())){PriceAdjustment a=r.apply(c);total+=a.deltaCents();applied.add(a);}
        total=Math.max(0,total);return Map.of("finalAmountCents",total,"breakdown",applied);}
}`,
    cpp: `#include <bits/stdc++.h>
using namespace std;
struct PricingContext { string sku,tier; int baseCents,demand,inventory; };
struct Adjustment { string rule,reason; int deltaCents; };
class PricingRule { public: virtual ~PricingRule()=default; virtual int priority()const=0; virtual string group()const=0; virtual bool applies(const PricingContext&)const=0; virtual Adjustment apply(const PricingContext&)const=0; };
class SurgeRule:public PricingRule { public: int priority()const override{return 10;} string group()const override{return "surge";} bool applies(const PricingContext&c)const override{return c.demand>c.inventory;} Adjustment apply(const PricingContext&c)const override{return {"Surge","demand exceeds inventory",int(c.baseCents*.20)};} };
class GoldDiscount:public PricingRule { public: int priority()const override{return 20;} string group()const override{return "loyalty";} bool applies(const PricingContext&c)const override{return c.tier=="GOLD";} Adjustment apply(const PricingContext&c)const override{return {"Gold","gold tier discount",-int(c.baseCents*.10)};} };
struct Price { int finalCents; vector<Adjustment> breakdown; };
class PricingEngine {
    vector<shared_ptr<PricingRule>> rules;
public:
    explicit PricingEngine(vector<shared_ptr<PricingRule>> rules):rules(move(rules)){sort(this->rules.begin(),this->rules.end(),[](auto&a,auto&b){return a->priority()<b->priority();});}
    Price calculate(const PricingContext& c)const {int total=c.baseCents; vector<Adjustment> rows; unordered_set<string> groups;
        for(auto&r:rules)if(r->applies(c)&&groups.insert(r->group()).second){auto a=r->apply(c);total+=a.deltaCents;rows.push_back(a);} return {max(0,total),rows};}
};`,
    python: `from dataclasses import dataclass

@dataclass(frozen=True)
class PricingContext:
    sku: str; base_cents: int; demand: int; inventory: int; tier: str
@dataclass(frozen=True)
class Adjustment:
    rule: str; delta_cents: int; reason: str
class PricingRule:
    priority = 100
    group = "default"
    def applies(self, ctx): raise NotImplementedError
    def apply(self, ctx): raise NotImplementedError
class SurgeRule(PricingRule):
    priority, group = 10, "surge"
    def applies(self, c): return c.demand > c.inventory
    def apply(self, c): return Adjustment("Surge", int(c.base_cents * .20), "demand exceeds inventory")
class GoldDiscountRule(PricingRule):
    priority, group = 20, "loyalty"
    def applies(self, c): return c.tier == "GOLD"
    def apply(self, c): return Adjustment("Gold", -int(c.base_cents * .10), "gold tier discount")
class PricingEngine:
    def __init__(self, rules): self.rules = sorted(rules, key=lambda r: r.priority)
    def calculate(self, ctx):
        total, rows, groups = ctx.base_cents, [], set()
        for rule in self.rules:
            if rule.group not in groups and rule.applies(ctx):
                groups.add(rule.group); row = rule.apply(ctx); rows.append(row); total += row.delta_cents
        return {"final_amount_cents": max(0, total), "breakdown": rows}`
  },
  'l7-load-balancer': {
    cpp: `#include <bits/stdc++.h>
using namespace std;
struct Backend { string id; int weight; atomic<int> inflight{0}; atomic<bool> healthy{true}; Backend(string i,int w):id(move(i)),weight(w){} };
class L7LoadBalancer {
    vector<shared_ptr<Backend>> nodes; mutable shared_mutex lock; mt19937 rng{random_device{}()};
public:
    void registerNode(shared_ptr<Backend> n){unique_lock<shared_mutex>g(lock);nodes.push_back(move(n));}
    void setHealthy(const string&id,bool healthy){unique_lock<shared_mutex>g(lock);for(auto&n:nodes)if(n->id==id)n->healthy=healthy;}
    shared_ptr<Backend> route(){vector<shared_ptr<Backend>> live;{shared_lock<shared_mutex>g(lock);for(auto&n:nodes)if(n->healthy)live.push_back(n);}
        if(live.empty())throw runtime_error("no healthy backends"); if(live.size()==1){++live[0]->inflight;return live[0];}
        uniform_int_distribution<size_t>d(0,live.size()-1);auto a=live[d(rng)],b=live[d(rng)];auto chosen=a->inflight<=b->inflight?a:b;++chosen->inflight;return chosen;}
    void release(const shared_ptr<Backend>&n){if(n&&n->inflight>0)--n->inflight;}
};`,
    python: `from dataclasses import dataclass, field
from random import sample
from threading import Lock

@dataclass
class Backend:
    id: str
    weight: int = 1
    healthy: bool = True
    inflight: int = 0
class LoadBalancer:
    def __init__(self): self.nodes, self.lock = [], Lock()
    def register(self, node):
        with self.lock: self.nodes.append(node)
    def mark_health(self, node_id, healthy):
        with self.lock:
            for node in self.nodes:
                if node.id == node_id: node.healthy = healthy
    def route(self):
        with self.lock:
            live = [n for n in self.nodes if n.healthy]
            if not live: raise RuntimeError("no healthy backends")
            a, b = (live[0], live[0]) if len(live) == 1 else sample(live, 2)
            chosen = min((a, b), key=lambda n: n.inflight); chosen.inflight += 1
            return chosen
    def release(self, node):
        with self.lock: node.inflight = max(0, node.inflight - 1)`
  },
  'concurrency-locking': {
    cpp: `#include <bits/stdc++.h>
using namespace std;
enum class SeatStatus { Available, Held, Booked };
struct Seat { SeatStatus status=SeatStatus::Available; string owner; chrono::steady_clock::time_point expires{}; mutex lock; };
class ReservationService {
    unordered_map<string,shared_ptr<Seat>> seats; mutex mapLock;
public:
    void registerSeat(const string&id){lock_guard<mutex>g(mapLock);seats.emplace(id,make_shared<Seat>());}
    bool hold(const string&user,vector<string> ids,chrono::milliseconds ttl){sort(ids.begin(),ids.end());vector<shared_ptr<Seat>> locked;
        {lock_guard<mutex>g(mapLock);for(auto&id:ids){auto i=seats.find(id);if(i==seats.end())return false;locked.push_back(i->second);}}
        vector<unique_lock<mutex>> guards;for(auto&s:locked)guards.emplace_back(s->lock);auto now=chrono::steady_clock::now();
        for(auto&s:locked)if(s->status==SeatStatus::Booked||(s->status==SeatStatus::Held&&s->expires>now&&s->owner!=user))return false;
        for(auto&s:locked){s->status=SeatStatus::Held;s->owner=user;s->expires=now+ttl;}return true;}
    bool confirm(const string&user,const vector<string>&ids){vector<shared_ptr<Seat>> list;{lock_guard<mutex>g(mapLock);for(auto&id:ids){auto i=seats.find(id);if(i==seats.end())return false;list.push_back(i->second);}}
        vector<unique_lock<mutex>> guards;for(auto&s:list)guards.emplace_back(s->lock);auto now=chrono::steady_clock::now();
        for(auto&s:list)if(s->status!=SeatStatus::Held||s->owner!=user||s->expires<=now)return false;
        for(auto&s:list)s->status=SeatStatus::Booked;return true;}
};`,
    python: `from dataclasses import dataclass
from threading import Lock
from time import monotonic

@dataclass
class Seat:
    status: str = "AVAILABLE"
    owner: str = ""
    expires_at: float = 0
    lock: Lock = None
    def __post_init__(self): self.lock = Lock()
class ReservationService:
    def __init__(self): self.seats, self.map_lock = {}, Lock()
    def register(self, seat_id):
        with self.map_lock: self.seats[seat_id] = Seat()
    def _lock_all(self, ids):
        ordered = sorted(ids)
        with self.map_lock:
            if any(i not in self.seats for i in ordered): return None
            seats = [self.seats[i] for i in ordered]
        for seat in seats: seat.lock.acquire()
        return seats
    def hold(self, user, ids, ttl_seconds):
        seats = self._lock_all(ids)
        if seats is None: return False
        try:
            now = monotonic()
            if any(s.status == "BOOKED" or (s.status == "HELD" and s.expires_at > now and s.owner != user) for s in seats): return False
            for s in seats: s.status, s.owner, s.expires_at = "HELD", user, now + ttl_seconds
            return True
        finally:
            for s in reversed(seats): s.lock.release()
    def confirm(self, user, ids):
        seats = self._lock_all(ids)
        if seats is None: return False
        try:
            now = monotonic()
            if any(s.status != "HELD" or s.owner != user or s.expires_at <= now for s in seats): return False
            for s in seats: s.status = "BOOKED"
            return True
        finally:
            for s in reversed(seats): s.lock.release()`
  },
  'thread-safe-lru-ttl': {
    cpp: `#include <bits/stdc++.h>
using namespace std;
template<class K,class V> class LruTtl {
    struct Entry { V value; chrono::steady_clock::time_point expiry; typename list<K>::iterator pos; };
    size_t capacity; list<K> lru; unordered_map<K,Entry> entries; mutex lock;
public:
    explicit LruTtl(size_t cap):capacity(cap){if(!cap)throw invalid_argument("capacity must be positive");}
    optional<V> get(const K&key){lock_guard<mutex>g(lock);auto i=entries.find(key);if(i==entries.end())return nullopt;
        if(i->second.expiry<=chrono::steady_clock::now()){lru.erase(i->second.pos);entries.erase(i);return nullopt;}
        lru.splice(lru.begin(),lru,i->second.pos);return i->second.value;}
    void put(const K&key,V value,chrono::milliseconds ttl){lock_guard<mutex>g(lock);auto expiry=chrono::steady_clock::now()+ttl;auto i=entries.find(key);
        if(i!=entries.end()){i->second.value=move(value);i->second.expiry=expiry;lru.splice(lru.begin(),lru,i->second.pos);return;}
        if(entries.size()==capacity){entries.erase(lru.back());lru.pop_back();}lru.push_front(key);entries.emplace(key,Entry{move(value),expiry,lru.begin()});}
};`,
    python: `from collections import OrderedDict
from threading import RLock
from time import monotonic

class LruTtlCache:
    def __init__(self, capacity):
        if capacity <= 0: raise ValueError("capacity must be positive")
        self.capacity, self.items, self.lock = capacity, OrderedDict(), RLock()
    def get(self, key):
        with self.lock:
            item = self.items.get(key)
            if item is None: return None
            value, expires = item
            if expires <= monotonic(): del self.items[key]; return None
            self.items.move_to_end(key, last=False); return value
    def put(self, key, value, ttl_seconds):
        with self.lock:
            self.items.pop(key, None); self.items[key] = (value, monotonic() + ttl_seconds)
            self.items.move_to_end(key, last=False)
            while len(self.items) > self.capacity: self.items.popitem(last=True)`
  },
  'in-memory-pubsub': {
    cpp: `#include <bits/stdc++.h>
using namespace std;
struct Message { uint64_t offset; string payload; };
class TopicLog {
    vector<Message> log; mutex lock; condition_variable changed;
public:
    uint64_t append(string payload){lock_guard<mutex>g(lock);auto id=log.size();log.push_back({id,move(payload)});changed.notify_all();return id;}
    Message await(uint64_t offset){unique_lock<mutex>g(lock);changed.wait(g,[&]{return offset<log.size();});return log[offset];}
};
class PubSub {
    unordered_map<string,shared_ptr<TopicLog>> topics; mutex lock;
    shared_ptr<TopicLog> topic(const string&name){lock_guard<mutex>g(lock);auto&p=topics[name];if(!p)p=make_shared<TopicLog>();return p;}
public:
    uint64_t publish(const string&name,string payload){return topic(name)->append(move(payload));}
    void subscribe(const string&name,function<void(const Message&)> handler){auto log=topic(name);thread([log,handler=move(handler)]{uint64_t offset=0;for(;;){auto m=log->await(offset++);handler(m);}}).detach();}
};`,
    python: `from dataclasses import dataclass
from threading import Condition, Thread, Lock

@dataclass(frozen=True)
class Message:
    offset: int
    payload: str
class TopicLog:
    def __init__(self): self.messages, self.condition = [], Condition()
    def append(self, payload):
        with self.condition:
            offset = len(self.messages); self.messages.append(Message(offset, payload)); self.condition.notify_all(); return offset
    def await_message(self, offset):
        with self.condition:
            self.condition.wait_for(lambda: offset < len(self.messages))
            return self.messages[offset]
class InMemoryPubSub:
    def __init__(self): self.topics, self.lock = {}, Lock()
    def _topic(self, name):
        with self.lock: return self.topics.setdefault(name, TopicLog())
    def publish(self, name, payload): return self._topic(name).append(payload)
    def subscribe(self, name, handler):
        log = self._topic(name)
        def consume():
            offset = 0
            while True: handler(log.await_message(offset)); offset += 1
        Thread(target=consume, daemon=True).start()`
  },
  'api-gateway-pipeline': {
    java: `import java.util.*;
import java.util.function.Consumer;

record GatewayRequest(String path, String token) {}
final class GatewayContext { final GatewayRequest request; int status=200; String user; final Map<String,Object> attributes=new HashMap<>(); GatewayContext(GatewayRequest r){request=r;} }
interface Next { void run() throws Exception; }
interface Middleware { void handle(GatewayContext context, Next next) throws Exception; }
class GatewayPipeline {
    private final List<Middleware> middleware=new ArrayList<>();
    public GatewayPipeline use(Middleware m){middleware.add(m);return this;}
    public GatewayContext execute(GatewayContext ctx, Runnable terminal) throws Exception { dispatch(ctx,0,terminal); return ctx; }
    private void dispatch(GatewayContext ctx,int i,Runnable terminal) throws Exception {
        if(i==middleware.size()){terminal.run();return;}
        middleware.get(i).handle(ctx,()->dispatch(ctx,i+1,terminal));
    }
}
// Example: pipeline.use((ctx,next)->{ if(ctx.request.token()==null) throw new SecurityException(); ctx.user="verified"; next.run(); });`,
    cpp: `#include <bits/stdc++.h>
using namespace std;
struct GatewayRequest { string path, token; };
struct GatewayContext { GatewayRequest request; int status=200; string user; unordered_map<string,string> attributes; };
using Next=function<void()>; using Middleware=function<void(GatewayContext&,Next)>;
class GatewayPipeline {
    vector<Middleware> middleware;
    void dispatch(size_t i,GatewayContext&ctx,const function<void(GatewayContext&)>&terminal){if(i==middleware.size()){terminal(ctx);return;}middleware[i](ctx,[&,i]{dispatch(i+1,ctx,terminal);});}
public:
    GatewayPipeline& use(Middleware m){middleware.push_back(move(m));return *this;}
    void execute(GatewayContext&ctx,const function<void(GatewayContext&)>&terminal){dispatch(0,ctx,terminal);}
};
// pipeline.use([](auto&ctx,auto next){ if(ctx.request.token.empty()) throw runtime_error("unauthorized"); ctx.user="verified"; next(); });`,
    python: `from dataclasses import dataclass, field

@dataclass
class GatewayRequest:
    path: str
    token: str = ""
@dataclass
class GatewayContext:
    request: GatewayRequest
    status: int = 200
    user: str = ""
    attributes: dict = field(default_factory=dict)
class GatewayPipeline:
    def __init__(self): self.middleware = []
    def use(self, middleware): self.middleware.append(middleware); return self
    def execute(self, context, terminal):
        def dispatch(index):
            if index == len(self.middleware): return terminal(context)
            return self.middleware[index](context, lambda: dispatch(index + 1))
        return dispatch(0)
# pipeline.use(lambda ctx, next_: (setattr(ctx, "user", "verified"), next_()) if ctx.request.token else (_ for _ in ()).throw(PermissionError("unauthorized")))`
  },
  'fraud-detection-pipeline': {
    cpp: `#include <bits/stdc++.h>
using namespace std;
enum class Action { Allow, Review, Block };
struct Context { string txId,userId,ip; long amountCents; };
struct RuleResult { string rule,reason; int scoreDelta; bool hardBlock; };
class FraudRule { public: virtual ~FraudRule()=default; virtual RuleResult evaluate(const Context&)const=0; };
struct Decision { Action action; int score; vector<RuleResult> audit; };
class FraudPipeline {
    vector<shared_ptr<FraudRule>> rules; int reviewAt,blockAt;
public:
    FraudPipeline(vector<shared_ptr<FraudRule>> r,int review,int block):rules(move(r)),reviewAt(review),blockAt(block){}
    Decision evaluate(const Context&ctx)const {int score=0;vector<RuleResult> audit;bool hard=false;
        for(auto&r:rules){auto x=r->evaluate(ctx);score+=x.scoreDelta;hard|=x.hardBlock;audit.push_back(move(x));if(hard)break;}
        return {hard||score>=blockAt?Action::Block:score>=reviewAt?Action::Review:Action::Allow,score,move(audit)};}
};`,
    python: `from dataclasses import dataclass
from enum import Enum

class Action(Enum): ALLOW = "ALLOW"; REVIEW = "REVIEW"; BLOCK = "BLOCK"
@dataclass(frozen=True)
class TransactionContext:
    tx_id: str; user_id: str; amount_cents: int; ip_address: str
@dataclass(frozen=True)
class RuleResult:
    rule_name: str; score_delta: int; hard_block: bool; reason: str
@dataclass(frozen=True)
class FraudDecision:
    action: Action; total_score: int; audit_trail: tuple
class FraudPipeline:
    def __init__(self, ordered_rules, review_threshold, block_threshold):
        self.rules, self.review_at, self.block_at = tuple(ordered_rules), review_threshold, block_threshold
    def evaluate(self, ctx):
        score, audit, hard = 0, [], False
        for rule in self.rules:
            result = rule.evaluate(ctx); audit.append(result); score += result.score_delta
            if result.hard_block: hard = True; break
        action = Action.BLOCK if hard or score >= self.block_at else Action.REVIEW if score >= self.review_at else Action.ALLOW
        return FraudDecision(action, score, tuple(audit))`
  },
  'reactive-spreadsheet': {
    java: `import java.util.*;

interface Command { void execute(); void undo(); }
final class Cell { String raw=""; double value; }
class SpreadsheetEngine {
    private final Map<String,Cell> cells=new HashMap<>();
    private final Map<String,Set<String>> dependents=new HashMap<>();
    private final Deque<Command> undo=new ArrayDeque<>(), redo=new ArrayDeque<>();
    public synchronized void setCell(String id,String raw){String previous=cells.containsKey(id)?cells.get(id).raw:"";Command c=new Command(){public void execute(){apply(id,raw);}public void undo(){apply(id,previous);}};c.execute();undo.push(c);redo.clear();}
    public synchronized void undo(){if(!undo.isEmpty()){Command c=undo.pop();c.undo();redo.push(c);}}
    public synchronized void redo(){if(!redo.isEmpty()){Command c=redo.pop();c.execute();undo.push(c);}}
    public synchronized double getValue(String id){return cells.getOrDefault(id,new Cell()).value;}
    private void apply(String id,String raw){Set<String> refs=extract(raw);for(String ref:refs)if(ref.equals(id)||reachable(ref,id,new HashSet<>()))throw new IllegalArgumentException("cycle");
        for(Set<String> ds:dependents.values())ds.remove(id);cells.computeIfAbsent(id,k->new Cell()).raw=raw;for(String r:refs)dependents.computeIfAbsent(r,k->new HashSet<>()).add(id);recompute(id,new HashSet<>());}
    private void recompute(String id,Set<String> seen){if(!seen.add(id))return;Cell c=cells.get(id);c.value=evaluate(c.raw);for(String d:dependents.getOrDefault(id,Set.of()))recompute(d,seen);}
    private boolean reachable(String from,String to,Set<String> seen){if(from.equals(to))return true;if(!seen.add(from))return false;for(String n:dependents.getOrDefault(from,Collections.emptySet()))if(reachable(n,to,seen))return true;return false;}
    private Set<String> extract(String raw){Set<String> out=new HashSet<>();java.util.regex.Matcher m=java.util.regex.Pattern.compile("[A-Z]+[0-9]+").matcher(raw);while(m.find())out.add(m.group());return out;}
    private double evaluate(String raw){if(!raw.startsWith("="))try{return Double.parseDouble(raw);}catch(Exception e){return 0;}double total=0;StringTokenizer terms=new StringTokenizer(raw.substring(1),"+");while(terms.hasMoreTokens()){String term=terms.nextToken().trim();try{total+=Double.parseDouble(term);}catch(NumberFormatException e){total+=getValue(term);}}return total;}
}`,
    cpp: `#include <bits/stdc++.h>
using namespace std;
struct Cell { string raw; double value=0; };
class Spreadsheet {
    unordered_map<string,Cell> cells; unordered_map<string,unordered_set<string>> dependents;
    vector<pair<string,string>> undo,redo; recursive_mutex lock;
    vector<string> refs(const string&s){regex re("[A-Z]+[0-9]+");vector<string> out;for(sregex_iterator i(s.begin(),s.end(),re),end;i!=end;++i)out.push_back(i->str());return out;}
    bool reaches(const string&from,const string&to,unordered_set<string>&seen){if(from==to)return true;if(!seen.insert(from).second)return false;for(auto&n:dependents[from])if(reaches(n,to,seen))return true;return false;}
    void apply(const string&id,const string&raw){auto rs=refs(raw);for(auto&r:rs){unordered_set<string>seen;if(r==id||reaches(id,r,seen))throw logic_error("formula cycle");}
        for(auto&[_,ds]:dependents)ds.erase(id);cells[id].raw=raw;for(auto&r:rs)dependents[r].insert(id);recompute(id);}
    void recompute(const string&id){auto&c=cells[id];c.value=rawValue(c.raw);for(auto&d:dependents[id])recompute(d);}
    double rawValue(const string&s){if(s.empty())return 0;if(s[0]!='=')return stod(s);double total=0;stringstream terms(s.substr(1));string term;while(getline(terms,term,'+')){term.erase(remove_if(term.begin(),term.end(),::isspace),term.end());try{total+=stod(term);}catch(...){if(cells.count(term))total+=cells[term].value;}}return total;}
public:
    void setCell(const string&id,const string&raw){lock_guard<recursive_mutex>g(lock);string old=cells[id].raw;apply(id,raw);undo.push_back({id,old});redo.clear();}
    void undoOne(){lock_guard<recursive_mutex>g(lock);if(undo.empty())return;auto c=undo.back();undo.pop_back();string current=cells[c.first].raw;apply(c.first,c.second);redo.push_back({c.first,current});}
    void redoOne(){lock_guard<recursive_mutex>g(lock);if(redo.empty())return;auto c=redo.back();redo.pop_back();string current=cells[c.first].raw;apply(c.first,c.second);undo.push_back({c.first,current});}
    double getValue(const string&id){lock_guard<recursive_mutex>g(lock);return cells[id].value;}
};`,
    python: `from dataclasses import dataclass
from threading import RLock
import re

@dataclass
class Cell: raw: str = ""; value: float = 0
class Spreadsheet:
    def __init__(self): self.cells, self.dependents, self.undo_stack, self.redo_stack, self.lock = {}, {}, [], [], RLock()
    def _refs(self, raw): return set(re.findall(r"[A-Z]+[0-9]+", raw))
    def _reaches(self, start, target, seen):
        if start == target: return True
        if start in seen: return False
        seen.add(start); return any(self._reaches(x, target, seen) for x in self.dependents.get(start, set()))
    def _apply(self, cell_id, raw):
        refs = self._refs(raw)
        if any(ref == cell_id or self._reaches(cell_id, ref, set()) for ref in refs): raise ValueError("formula cycle")
        for children in self.dependents.values(): children.discard(cell_id)
        self.cells.setdefault(cell_id, Cell()).raw = raw
        for ref in refs: self.dependents.setdefault(ref, set()).add(cell_id)
        self._recompute(cell_id, set())
    def _recompute(self, cell_id, seen):
        if cell_id in seen: return
        seen.add(cell_id); cell = self.cells.setdefault(cell_id, Cell())
        if cell.raw.startswith("="):
            ref = cell.raw[1:].strip(); cell.value = self.cells.get(ref, Cell()).value
        else:
            try: cell.value = float(cell.raw)
            except ValueError: cell.value = 0
        for child in self.dependents.get(cell_id, set()): self._recompute(child, seen)
    def set_cell(self, cell_id, raw):
        with self.lock:
            old = self.cells.get(cell_id, Cell()).raw; self._apply(cell_id, raw); self.undo_stack.append((cell_id, old)); self.redo_stack.clear()
    def undo(self):
        with self.lock:
            if self.undo_stack:
                cell_id, old = self.undo_stack.pop(); current = self.cells[cell_id].raw; self._apply(cell_id, old); self.redo_stack.append((cell_id, current))
    def redo(self):
        with self.lock:
            if self.redo_stack:
                cell_id, raw = self.redo_stack.pop(); old = self.cells[cell_id].raw; self._apply(cell_id, raw); self.undo_stack.append((cell_id, old))
    def get_value(self, cell_id):
        with self.lock: return self.cells.get(cell_id, Cell()).value`
  },
  'in-memory-filesystem': {
    cpp: `#include <bits/stdc++.h>
using namespace std;
enum class Permission { Read, Write };
struct Node {string name,content;bool directory;unordered_map<string,shared_ptr<Node>> children;unordered_map<string,set<Permission>> acl;Node(string n,bool d):name(move(n)),directory(d){} };
class FileSystem {
    shared_ptr<Node> root=make_shared<Node>("",true); mutable shared_mutex lock;
    vector<string> split(const string&p){stringstream ss(p);string x;vector<string>v;while(getline(ss,x,'/'))if(!x.empty())v.push_back(x);return v;}
    shared_ptr<Node> resolve(const vector<string>&parts,bool create,const string&user){auto n=root;for(size_t i=0;i<parts.size();++i){if(!n->directory)throw runtime_error("not a directory");if(!n->children.count(parts[i])){if(!create)throw runtime_error("not found");n->children[parts[i]]=make_shared<Node>(parts[i],i+1<parts.size());}n=n->children[parts[i]];}return n;}
public:
    void grant(const string&path,const string&user,Permission p){unique_lock<shared_mutex>g(lock);auto n=resolve(split(path),false,"root");n->acl[user].insert(p);}
    void writeFile(const string&path,const string&content,const string&user){unique_lock<shared_mutex>g(lock);auto parts=split(path);if(parts.empty())throw invalid_argument("file path required");auto n=resolve(vector<string>(parts.begin(),parts.end()-1),true,user);auto&f=n->children[parts.back()];if(!f)f=make_shared<Node>(parts.back(),false);if(user!="root"&&!f->acl[user].count(Permission::Write))throw runtime_error("permission denied");f->content=content;}
    string readFile(const string&path,const string&user){shared_lock<shared_mutex>g(lock);auto n=resolve(split(path),false,user);if(!n->acl[user].count(Permission::Read)&&user!="root")throw runtime_error("permission denied");return n->content;}
};`,
    python: `from dataclasses import dataclass, field
from threading import RLock

@dataclass
class Node:
    name: str
    directory: bool
    content: str = ""
    children: dict = field(default_factory=dict)
    acl: dict = field(default_factory=dict)
class InMemoryFileSystem:
    def __init__(self): self.root, self.lock = Node("/", True), RLock()
    def _parts(self, path): return [p for p in path.split("/") if p]
    def _resolve(self, path, user, create_dirs=False):
        node = self.root
        for part in self._parts(path):
            if not node.directory: raise NotADirectoryError(part)
            if part not in node.children:
                if not create_dirs: raise FileNotFoundError(path)
                node.children[part] = Node(part, True)
            node = node.children[part]
        return node
    def grant(self, path, user, permission):
        with self.lock: self._resolve(path, "root").acl.setdefault(user, set()).add(permission)
    def write_file(self, path, content, user):
        with self.lock:
            parts = self._parts(path)
            if not parts: raise ValueError("file path required")
            parent = self._resolve("/" + "/".join(parts[:-1]), user, create_dirs=True)
            if user != "root" and "WRITE" not in parent.acl.get(user, set()): raise PermissionError(path)
            node = parent.children.setdefault(parts[-1], Node(parts[-1], False))
            if user != "root" and "WRITE" not in node.acl.get(user, set()): raise PermissionError(path)
            node.content = content
    def read_file(self, path, user):
        with self.lock:
            node = self._resolve(path, user)
            if user != "root" and "READ" not in node.acl.get(user, set()): raise PermissionError(path)
            return node.content
    def search(self, start, user, predicate):
        with self.lock:
            root = self._resolve(start, user); result = []
            def visit(node, path):
                if user == "root" or "READ" in node.acl.get(user, set()):
                    if predicate(node): result.append(path)
                    if node.directory:
                        for child in node.children.values(): visit(child, path.rstrip("/") + "/" + child.name)
            visit(root, start); return result`
  },
  'object-pool': {
    cpp: `#include <bits/stdc++.h>
using namespace std;
class Connection { public: virtual ~Connection()=default; virtual bool valid()=0; virtual void execute(const string&sql)=0; virtual void closePhysical()=0; };
class ConnectionPool {
    size_t limit,total=0; bool stopped=false; function<unique_ptr<Connection>()> factory;
    deque<unique_ptr<Connection>> idle; mutex lock; condition_variable available;
public:
    class Lease { ConnectionPool* pool; unique_ptr<Connection> connection; atomic<bool> returned{false}; friend class ConnectionPool; Lease(ConnectionPool*p,unique_ptr<Connection>c):pool(p),connection(move(c)){}
    public: void execute(const string&s){if(returned)throw logic_error("lease closed");connection->execute(s);} ~Lease(){close();} void close(){if(!returned.exchange(true))pool->release(move(connection));} };
    ConnectionPool(size_t max,function<unique_ptr<Connection>()> f):limit(max),factory(move(f)){}
    unique_ptr<Lease> borrow(chrono::milliseconds timeout){unique_lock<mutex>g(lock);auto deadline=chrono::steady_clock::now()+timeout;
        while(true){if(stopped)throw runtime_error("pool stopped");if(!idle.empty()){auto c=move(idle.front());idle.pop_front();g.unlock();if(c->valid())return unique_ptr<Lease>(new Lease(this,move(c)));c->closePhysical();g.lock();--total;available.notify_one();continue;}
            if(total<limit){++total;g.unlock();try{return unique_ptr<Lease>(new Lease(this,factory()));}catch(...){g.lock();--total;available.notify_one();throw;}}
            if(available.wait_until(g,deadline)==cv_status::timeout)throw runtime_error("borrow timeout");}}
    void release(unique_ptr<Connection>c){lock_guard<mutex>g(lock);if(stopped||!c->valid()){c->closePhysical();--total;}else idle.push_front(move(c));available.notify_one();}
    void shutdown(){lock_guard<mutex>g(lock);stopped=true;while(!idle.empty()){idle.front()->closePhysical();idle.pop_front();--total;}available.notify_all();}
};`,
    python: `from collections import deque
from threading import Condition
from time import monotonic

class ConnectionPool:
    def __init__(self, max_size, factory):
        if max_size <= 0: raise ValueError("max_size must be positive")
        self.max_size, self.factory = max_size, factory
        self.idle, self.total, self.closed = deque(), 0, False
        self.condition = Condition()
    def borrow(self, timeout=None):
        deadline = None if timeout is None else monotonic() + timeout
        with self.condition:
            while True:
                if self.closed: raise RuntimeError("pool shut down")
                if self.idle:
                    connection = self.idle.popleft()
                    if connection.is_valid(): return Lease(self, connection)
                    connection.close_physical(); self.total -= 1
                elif self.total < self.max_size:
                    self.total += 1
                    try: return Lease(self, self.factory())
                    except Exception:
                        self.total -= 1; self.condition.notify(); raise
                else:
                    remaining = None if deadline is None else deadline - monotonic()
                    if remaining is not None and remaining <= 0: raise TimeoutError("borrow timed out")
                    self.condition.wait(remaining)
    def _release(self, connection):
        with self.condition:
            if self.closed or not connection.is_valid():
                connection.close_physical(); self.total -= 1
            else: self.idle.appendleft(connection)
            self.condition.notify()
    def shutdown(self):
        with self.condition:
            self.closed = True
            while self.idle: self.idle.popleft().close_physical(); self.total -= 1
            self.condition.notify_all()
class Lease:
    def __init__(self, pool, connection): self.pool, self.connection, self.closed = pool, connection, False
    def execute(self, sql):
        if self.closed: raise RuntimeError("lease already returned")
        self.connection.execute(sql)
    def close(self):
        if not self.closed: self.closed = True; self.pool._release(self.connection)
    def __enter__(self): return self
    def __exit__(self, *_): self.close()`
  }
};
