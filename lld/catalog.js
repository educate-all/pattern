// =========================================================================
// Low-level design patterns and problems
// =========================================================================
const LLD_DATA = [
  {
    id: 'state-machine',
    title: 'State Machine Pattern',
    subtitle: 'Lifecycle & Determinism',
    category: 'Behavioral',
    coreIdea: 'Models an entity whose behavior and valid operations strictly depend on its current lifecycle state. In production systems, a State Machine is not just an OOP enum switch—it is a deterministic, auditable transition engine that guarantees invariants under concurrent mutations, idempotent retries, and partial failures.',
    whenToUse: [
      'Entities with strict lifecycle rules (orders, payments, workflows, jobs, elevators).',
      'When invalid transitions must be rejected deterministically with clear error semantics.',
      'When side effects (notifications, refunds, webhooks) must be tied cleanly to state transitions.',
      'When auditability and replay of state history are required.'
    ],
    antiPatterns: [
      'Scattering nested if/else state checks across multiple service classes.',
      'Performing external network I/O (e.g., payment gateway calls) while holding an entity lock.',
      'Allowing direct setter mutations like order.setStatus(SHIPPED) that bypass transition validation.',
      'Ignoring idempotency keys when duplicate events arrive out of order.'
    ],
    interviewSignals: [
      'Explicit transition table (State + Event -> NextState + Guard + SideEffect) rather than ad-hoc conditionals.',
      'Optimistic concurrency control (version / CAS) to prevent lost updates on concurrent transitions.',
      'Idempotent event handling: duplicate events for an already-applied transition return success safely.',
      'Separation of state persistence from asynchronous side effects via the Transactional Outbox pattern.'
    ],
    problems: [
      {
        id: 'order-payment-lifecycle',
        title: 'Order & Payment Lifecycle Engine',
        level: 'Advanced',
        tags: ['Idempotency', 'CAS / Versioning', 'Compensating States', 'Outbox'],
        statement: 'Design an Order & Payment Lifecycle Engine that manages transitions from CREATED -> PAYMENT_PENDING -> PAID -> FULFILLED, including cancellations, timeouts, and refunds under concurrent webhook callbacks and retries.',
        functionalReqs: [
          'Support deterministic transitions triggered by domain events (InitiatePayment, PaymentSucceeded, PaymentFailed, Cancel, Refund).',
          'Guarantee idempotency when payment gateway webhooks are delivered multiple times.',
          'Support compensating transitions (e.g., refund if cancellation races with payment capture).',
          'Record an immutable audit trail of every state change.'
        ],
        nonFunctionalReqs: [
          'Thread-safe under concurrent API calls and webhook deliveries for the same order.',
          'Zero external I/O inside critical sections.',
          'Extensible to add new states (e.g., PARTIALLY_REFUNDED) without modifying existing transition handlers.'
        ],
        coreIdea: 'Model transitions as a declarative table keyed by (CurrentState, EventType) with guard predicates and versioned optimistic locking (CAS). Persist the new state, idempotency key, and outbox event atomically so duplicate webhooks become safe no-ops and side effects execute reliably outside locks.',
        components: [
          { name: 'OrderState / OrderEvent', role: 'Enums defining valid finite states and incoming domain triggers.' },
          { name: 'TransitionRule', role: 'Encapsulates target state, guard predicate, and post-transition domain event.' },
          { name: 'OrderStateMachine', role: 'Stateless engine validating transitions via an immutable Map<State, Map<Event, TransitionRule>>.' },
          { name: 'OrderRepository (CAS)', role: 'Persists state changes using expected version numbers and records processed idempotency keys.' }
        ],
        languages: ["java","cpp","python"],
        tradeoffs: [
          {
            q: 'What if a CANCEL API call races with a PAYMENT_SUCCEEDED webhook?',
            a: 'With CAS/row locking, one wins first. If PAYMENT_SUCCEEDED wins, the order is PAID and CANCEL transitions it to REFUND_PENDING (compensating action). If CANCEL wins, the late PAYMENT_SUCCEEDED webhook detects CANCELLED state and triggers an automatic refund workflow.'
          },
          {
            q: 'Why not call the payment gateway inside the synchronized/transaction block?',
            a: 'Holding locks or DB transactions across external network calls exhausts connection pools and risks split-brain states on timeouts. Instead, commit the state + outbox record first, then invoke external APIs asynchronously.'
          }
        ]
      },
      {
        id: 'multi-elevator-dispatch',
        title: 'Multi-Elevator Dispatch & Control System',
        level: 'Intermediate',
        tags: ['State Machine', 'LOOK Scheduling', 'Emergency Override', 'Concurrency'],
        statement: 'Design a multi-elevator control system for a high-rise building supporting hall calls, cabin requests, direction-aware scheduling, maintenance mode, and fire emergency overrides.',
        functionalReqs: [
          'Handle external hall calls (floor + UP/DOWN) and internal cabin destination requests.',
          'Prevent illegal operations (e.g., moving while doors are open, accepting calls in MAINTENANCE mode).',
          'Support pluggable dispatch strategies (Nearest-Car, LOOK/SCAN, Zone-Based).',
          'Allow immediate EMERGENCY override that sends all cars to the ground floor.'
        ],
        nonFunctionalReqs: [
          'Concurrent hall calls from multiple floors must not starve any floor.',
          'Clean separation between car physical state machine and fleet-level dispatcher.'
        ],
        coreIdea: 'Decouple each ElevatorCar (an independent finite state machine: IDLE, MOVING_UP, MOVING_DOWN, DOOR_OPEN, MAINTENANCE, EMERGENCY) from the ElevatorDispatcher (a Strategy-backed fleet coordinator). Each car maintains two sorted TreeSets (upStops ascending, downStops descending) to execute the LOOK algorithm cleanly.',
        components: [
          { name: 'ElevatorCar', role: 'Encapsulates current floor, state enum, and up/down TreeSet queues.' },
          { name: 'DispatchStrategy', role: 'Scores candidate cars based on distance, direction alignment, and current load.' },
          { name: 'ElevatorController', role: 'Receives hall calls, delegates selection to DispatchStrategy, and broadcasts emergency overrides.' }
        ],
        languages: ["java","cpp","python"],
        tradeoffs: [
          {
            q: 'Why use LOOK (two TreeSets) instead of a simple FIFO queue?',
            a: 'FIFO causes thrashing between top and bottom floors. LOOK services all requests in the current direction before reversing, reducing average wait time while preventing starvation.'
          },
          {
            q: 'How do you handle a sudden weight-overload sensor event?',
            a: 'Add a guard on the DOOR_OPEN -> MOVING transition: if currentLoadKg > maxCapacityKg, remain in DOOR_OPEN and emit an OverloadAlert event rather than transitioning to MOVING.'
          }
        ]
      },
      {
        id: 'distributed-approval-workflow',
        title: 'Distributed Approval Workflow Engine',
        level: 'Advanced',
        tags: ['Workflow DAG', 'Timeouts', 'Escalation', 'Rollback'],
        statement: 'Design an enterprise approval workflow engine (e.g., expense or deployment approvals) supporting sequential and parallel approval stages, SLA timeouts with auto-escalation, and rejection rollbacks.',
        functionalReqs: [
          'Support multi-stage definitions: single approver, M-of-N quorum, and sequential stages.',
          'Handle APPROVE, REJECT, REQUEST_CHANGES, and TIMEOUT_ESCALATE events.',
          'Prevent unauthorized users from approving stages they are not assigned to.'
        ],
        nonFunctionalReqs: [
          'Deterministic state resolution when parallel approvers act simultaneously.',
          'Clear separation of workflow template (definition) and workflow instance (runtime state).'
        ],
        coreIdea: 'Separate the immutable WorkflowDefinition (ordered list of StageSpecs with quorum rules) from the mutable WorkflowInstance. Each stage runs its own mini state machine (PENDING -> IN_PROGRESS -> APPROVED/REJECTED/ESCALATED), and the parent workflow advances only when the active stage reaches a terminal state.',
        components: [
          { name: 'StageSpec', role: 'Immutable blueprint defining approver pool, required quorum, and SLA timeout.' },
          { name: 'StageExecution', role: 'Runtime state tracking votes per approver and stage status.' },
          { name: 'WorkflowEngine', role: 'Validates actor permissions, applies vote, evaluates quorum, and advances or terminates the workflow.' }
        ],
        languages: ["typescript","java","cpp","python"],
        tradeoffs: [
          {
            q: 'How should SLA timeouts be scheduled without polling every workflow row?',
            a: 'Insert a delayed timer job (e.g., Redis ZSET / Kafka delayed topic / DB scheduled_at index) when a stage enters ACTIVE. When the timer fires, check if the stage is still ACTIVE before escalating.'
          },
          {
            q: 'What if an approver is removed from the org mid-workflow?',
            a: 'Decouple approvers by Role/Group IDs instead of hardcoded user IDs, resolving group membership dynamically at decision time.'
          }
        ]
      }
    ]
  },
  {
    id: 'strategy-policy',
    title: 'Strategy & Policy Engine',
    subtitle: 'Extensibility & Rules',
    category: 'Behavioral',
    coreIdea: 'Encapsulates interchangeable algorithms or business policies behind a uniform interface so behavior can be selected, composed, or hot-swapped at runtime. In production systems, this evolves into a Policy Engine supporting per-tenant configuration, dynamic rule prioritization, and zero-downtime strategy rollouts.',
    whenToUse: [
      'Multiple interchangeable algorithms (rate limiting, routing, pricing, eviction, sorting).',
      'Per-tenant or per-route configurable behavior that changes without redeployment.',
      'Complex business rules that need prioritization, composability, and audit explainability.'
    ],
    antiPatterns: [
      'Giant switch statements checking algorithm type enums in every caller.',
      'Leaking strategy-specific state or parameters into the shared interface.',
      'Mutating shared configuration objects without atomic reference swaps, causing torn reads.'
    ],
    interviewSignals: [
      'Open/Closed Principle: new strategies register via a factory/registry without editing core orchestration.',
      'Lock-free hot-swapping of policies using immutable config snapshots and AtomicReference.',
      'Returning rich decision objects (e.g., allowed + retryAfter + appliedRules) instead of bare booleans.',
      'Clear conflict resolution when multiple policies apply (stackable vs. mutually exclusive vs. highest priority).'
    ],
    problems: [
      {
        id: 'multi-tenant-rate-limiter',
        title: 'Multi-Tenant Rate Limiter',
        level: 'Advanced',
        tags: ['Token Bucket', 'Sliding Window', 'Hot-Swap Config', 'Thread Safety'],
        statement: 'Design an in-process Multi-Tenant Rate Limiter supporting different algorithms per tenant (Token Bucket, Sliding Window Log), hot-swappable quotas at runtime, and rich rate-limit headers.',
        functionalReqs: [
          'Evaluate allowRequest(tenantId, cost) returning allowed, remaining, and retryAfterMs.',
          'Support per-tenant algorithm selection and quota updates without restarting.',
          'Provide a default fallback policy for unknown tenants.'
        ],
        nonFunctionalReqs: [
          'Sub-millisecond latency with per-tenant lock granularity (no global lock contention).',
          'Memory-safe cleanup of inactive tenant buckets.'
        ],
        coreIdea: 'Define a clean RateLimitStrategy interface returning a RateLimitDecision. Store per-tenant strategy instances in a ConcurrentHashMap and swap entire immutable policy instances via compute() on config updates so in-flight requests never observe half-updated quotas.',
        components: [
          { name: 'RateLimitStrategy', role: 'Uniform interface with tryAcquire(int cost) returning RateLimitDecision.' },
          { name: 'TokenBucketStrategy', role: 'Lazy refill on demand using monotonic System.nanoTime()—no background timer threads needed.' },
          { name: 'RateLimiterRegistry', role: 'Maps tenantId to strategy instance and supports atomic policy hot-swapping.' }
        ],
        languages: ["java","cpp","python"],
        tradeoffs: [
          {
            q: 'Why use System.nanoTime() instead of System.currentTimeMillis()?',
            a: 'currentTimeMillis() is wall-clock time and can jump backwards on NTP syncs, breaking refill math. nanoTime() is strictly monotonic.'
          },
          {
            q: 'How does lazy refill compare to a scheduled background refill thread?',
            a: 'Lazy refill calculates elapsed tokens on request arrival in O(1) time with zero background thread overhead, easily scaling to millions of tenant buckets.'
          }
        ]
      },
      {
        id: 'dynamic-pricing-engine',
        title: 'Dynamic Surge Pricing & Discount Rules Engine',
        level: 'Intermediate',
        tags: ['Policy Engine', 'Rule Composition', 'Conflict Resolution', 'Explainability'],
        statement: 'Design a pricing engine for a ride-hailing or e-commerce platform that computes final prices by composing base fare, surge multipliers, loyalty discounts, and promo codes with full price breakdown explainability.',
        functionalReqs: [
          'Evaluate multiple pricing rules in deterministic priority order.',
          'Support both stackable rules and mutually exclusive promotions (e.g., best discount wins).',
          'Enforce price floor/ceiling invariants (price never goes negative).',
          'Return an itemized breakdown explaining every adjustment applied.'
        ],
        nonFunctionalReqs: [
          'Adding a new rule must not require modifying the core PricingEngine.',
          'Pure, stateless rule evaluation for easy unit testing and replay.'
        ],
        coreIdea: 'Model each PricingRule as a pure Strategy with a priority, exclusivity group, and apply(PricingContext) function. The PricingEngine sorts applicable rules, resolves exclusive groups by selecting the best customer discount, accumulates an immutable ledger of LineItems, and clamps the final total.',
        components: [
          { name: 'PricingContext', role: 'Immutable input snapshot (baseAmount, demandRatio, userTier, couponCode).' },
          { name: 'PricingRule', role: 'Interface with id, priority, group, matches(ctx), and evaluate(currentAmount, ctx).' },
          { name: 'PricingResult', role: 'Final clamped amount plus ordered list of applied rule adjustments for receipts/debugging.' }
        ],
        languages: ["typescript","java","cpp","python"],
        tradeoffs: [
          {
            q: 'Why separate surge rules (priority 10) from discount rules (priority 20)?',
            a: 'Percentage discounts depend on the running total. Explicit priority phases make it deterministic whether discounts apply before or after surge.'
          },
          {
            q: 'How do you avoid floating-point rounding bugs in production pricing?',
            a: 'Represent all currency values as integer minor units (e.g., cents/paise) or BigDecimal rather than IEEE-754 floating point.'
          }
        ]
      },
      {
        id: 'l7-load-balancer',
        title: 'Layer-7 Load Balancer & Router',
        level: 'Advanced',
        tags: ['Weighted Round Robin', 'Least Connections', 'Circuit Breaker', 'Health Checks'],
        statement: 'Design a Layer-7 Load Balancer that routes incoming HTTP requests across backend service pools using pluggable routing strategies, active health checks, and per-backend circuit breakers.',
        functionalReqs: [
          'Register/deregister backend nodes dynamically with weights.',
          'Support routing strategies: Weighted Round Robin, Least Connections, and Power-of-Two-Choices (P2C).',
          'Automatically exclude unhealthy or circuit-open backends from selection.'
        ],
        nonFunctionalReqs: [
          'Lock-free read path using immutable healthy-node snapshots (CopyOnWrite / AtomicReference).',
          'Thread-safe active connection counters per backend.'
        ],
        coreIdea: 'Separate the RoutingStrategy from backend pool membership. Maintain an AtomicReference<List<BackendNode>> of currently healthy nodes updated only by background health checks or circuit-breaker trips, enabling zero-lock O(1) routing on the hot path.',
        components: [
          { name: 'BackendNode', role: 'Tracks host, weight, AtomicInteger activeConnections, and health/circuit state.' },
          { name: 'RoutingStrategy', role: 'Selects one BackendNode from an immutable snapshot of healthy candidates.' },
          { name: 'LoadBalancer', role: 'Manages pool registration, delegates selection, and wraps request execution with connection tracking.' }
        ],
        languages: ["java","cpp","python"],
        tradeoffs: [
          {
            q: 'What is "Power of Two Choices" (P2C) and why is it preferred in high-throughput systems?',
            a: 'Scanning all N nodes for Least Connections is O(N) and suffers from herd behavior under concurrent bursts. P2C randomly picks 2 healthy nodes and chooses the one with fewer active connections—O(1) time with near-optimal load distribution.'
          },
          {
            q: 'How do you handle a panic scenario where ALL backends fail health checks?',
            a: 'Implement a "panic threshold" (like Envoy): if healthy nodes drop below e.g. 20% of the pool, disregard health status and route across all nodes to avoid cascading overload on the last surviving server.'
          }
        ]
      }
    ]
  },
  {
    id: 'concurrency-locking',
    title: 'Concurrency & Resource Locking',
    subtitle: 'Safety & Contention',
    category: 'Concurrency',
    coreIdea: 'Coordinates safe, high-throughput access to shared mutable resources under heavy contention. Production LLD focuses on minimizing critical section scope, preventing deadlocks via lock ordering, choosing between optimistic vs. pessimistic locking, and bounding memory/backpressure.',
    whenToUse: [
      'Inventory/seat reservations where double-booking is unacceptable.',
      'High-throughput in-memory caches, rate limiters, and event brokers.',
      'Multi-resource atomic operations (e.g., booking multiple seats or transferring between two accounts).'
    ],
    antiPatterns: [
      'Coarse-grained global synchronized methods that serialize unrelated keys.',
      'Acquiring multiple locks in arbitrary order (guaranteed deadlock under load).',
      'Unbounded queues in producer-consumer pipelines leading to OutOfMemoryError.',
      'Forgetting lock release in finally blocks on exceptions.'
    ],
    interviewSignals: [
      'Canonical lock ordering (sorting resource IDs before locking) to eliminate deadlocks mathematically.',
      'Lock striping / sharding (like ConcurrentHashMap) to reduce contention across hot keys.',
      'TTL-based temporary holds with lazy expiration check + background reaper.',
      'Explicit backpressure policies (block, drop-oldest, fail-fast) for bounded buffers.'
    ],
    problems: [
      {
        id: 'ticket-booking-engine',
        title: 'Ticket Booking System / Seat Reservation Engine',
        level: 'Advanced',
        tags: ['TTL Holds', 'Deadlock-Free Locking', 'Optimistic vs Pessimistic'],
        statement: 'Design a seat reservation engine for concerts/movies where users can hold multiple seats for a 5-minute checkout TTL, confirm booking after payment, or release seats automatically on timeout.',
        functionalReqs: [
          'Atomically hold a list of seats (all-or-nothing) for a given user with a TTL.',
          'Confirm booking only if the user still owns an unexpired hold on all requested seats.',
          'Automatically treat expired holds as available even before background cleanup runs.'
        ],
        nonFunctionalReqs: [
          'Zero double-bookings under thousands of concurrent requests for the same show.',
          'Deadlock-free when User A requests [S1, S2] and User B simultaneously requests [S2, S1].'
        ],
        coreIdea: 'Sort requested seat IDs canonically before acquiring per-seat ReentrantLocks to make deadlocks impossible. Check lazy TTL expiration (now > holdExpiresAt) inside the critical section so seats become available the exact millisecond a hold expires.',
        components: [
          { name: 'Seat', role: 'Holds status (AVAILABLE, HELD, BOOKED), heldByUser, holdExpiresAt, and its own ReentrantLock.' },
          { name: 'SeatReservationService', role: 'Sorts seat IDs, acquires locks in order, validates availability/TTL, and releases locks in reverse order inside finally.' }
        ],
        languages: ["java"],
        tradeoffs: [
          {
            q: 'When would you switch from pessimistic per-seat locking to optimistic locking?',
            a: 'Pessimistic locking excels for hot flash-sale concerts where contention is extreme and retries would thrash. Optimistic locking (version CAS in DB) works better when contention per seat is low.'
          },
          {
            q: 'What if a payment succeeds 1 second after holdExpiresAtMs?',
            a: 'confirmBooking returns false because the hold expired; the payment service catches this and triggers an automated compensating refund.'
          }
        ]
      },
      {
        id: 'thread-safe-lru-ttl',
        title: 'Thread-Safe LRU Cache with TTL',
        level: 'Advanced',
        tags: ['LRU', 'TTL', 'Lock Striping', 'O(1) Eviction'],
        statement: 'Design a high-concurrency, bounded in-memory LRU Cache supporting per-key TTL expiration, O(1) get/put operations, and minimal lock contention across threads.',
        functionalReqs: [
          'Support get(key), put(key, value, ttlMs), and delete(key) in O(1) average time.',
          'Evict the least recently used entry when capacity is reached.',
          'Never return expired entries; reclaim expired memory proactively and lazily.'
        ],
        nonFunctionalReqs: [
          'Scale linearly across CPU cores using lock striping (sharded segments).',
          'Avoid global locks on read hits.'
        ],
        coreIdea: 'Partition the cache into N independent CacheSegments (power-of-two sharding via hash(key) & (N - 1)). Each segment owns a HashMap + Doubly Linked List guarded by its own ReentrantLock, combining O(1) LRU promotion with N-way concurrency.',
        components: [
          { name: 'Node<K, V>', role: 'Doubly-linked node storing key, value, and monotonic expiryNanos.' },
          { name: 'CacheSegment<K, V>', role: 'Bounded LRU shard with HashMap, sentinel head/tail pointers, and per-shard ReentrantLock.' },
          { name: 'ShardedLruCache<K, V>', role: 'Routes keys to segments via hash spreading and exposes uniform cache API.' }
        ],
        languages: ["java","cpp","python"],
        tradeoffs: [
          {
            q: 'Why not use a ReadWriteLock on an LRU cache?',
            a: 'In LRU, every get() mutates the doubly linked list to promote the accessed node to the head—so reads are actually writes! Lock striping (sharding) scales far better than ReadWriteLock.'
          },
          {
            q: 'What is the trade-off of sharding for strict global LRU ordering?',
            a: 'Sharding provides approximate global LRU (exact per-shard LRU) in exchange for N-times lower contention, which is the same pragmatic trade-off used by production caches like Caffeine/Guava.'
          }
        ]
      },
      {
        id: 'in-memory-pubsub',
        title: 'In-Memory Pub-Sub Event Bus',
        level: 'Advanced',
        tags: ['Pub-Sub', 'Offsets', 'Backpressure', 'Partitioning'],
        statement: 'Design a Kafka-inspired in-memory Pub-Sub Event Bus supporting topics, multiple independent subscriber groups with offset tracking, replay from an earlier offset, and isolation from slow consumers.',
        functionalReqs: [
          'Create topics and publish immutable messages with monotonically increasing offsets.',
          'Support multiple subscribers reading the same topic independently at their own pace.',
          'Allow resetting a subscriber offset to replay historical messages.'
        ],
        nonFunctionalReqs: [
          'A slow or failing subscriber must never block publishers or other subscribers.',
          'Thread-safe concurrent publishes and offset commits.'
        ],
        coreIdea: 'Store topic messages in an append-only log (synchronized list or ring buffer) indexed by offset. Each SubscriberWorker runs on its own thread/executor maintaining an AtomicLong offset and waiting on a Condition/notification signal when caught up, ensuring complete isolation between consumers.',
        components: [
          { name: 'TopicLog', role: 'Append-only message store guarded by a ReentrantLock + Condition to wake idle subscribers.' },
          { name: 'SubscriberWorker', role: 'Pulls messages sequentially from its own offset and invokes the user callback asynchronously.' },
          { name: 'PubSubBroker', role: 'Manages topic registry, publisher routing, and subscriber lifecycle.' }
        ],
        languages: ["java","cpp","python"],
        tradeoffs: [
          {
            q: 'Why use a pull-based offset log instead of pushing directly to listeners inside publish()?',
            a: 'Direct push couples publisher latency to the slowest subscriber and breaks replayability. Offset-based pull isolates slow consumers and makes replay trivial.'
          },
          {
            q: 'How do you bound memory in TopicLog?',
            a: 'Use a retention window (ring buffer or segmented log) that evicts messages older than T or beyond maxCapacity, tracking baseOffset so subscribers detect lag overflow.'
          }
        ]
      }
    ]
  },
  {
    id: 'chain-pipeline',
    title: 'Chain of Responsibility & Pipeline',
    subtitle: 'Composable Interceptors',
    category: 'Behavioral',
    coreIdea: 'Decouples the sender of a request from a dynamic sequence of processing stages (middleware/filters). Each handler inspects, enriches, or short-circuits the request before passing control to next(), enabling clean cross-cutting concerns like auth, rate limiting, tracing, and fraud scoring.',
    whenToUse: [
      'HTTP API gateways, RPC interceptors, and servlet/Express-style middleware.',
      'Multi-stage validation, enrichment, or fraud/risk scoring pipelines.',
      'When both pre-processing (before downstream call) and post-processing (response logging/metrics) are needed.'
    ],
    antiPatterns: [
      'Hardcoding handler order inside each handler (tight coupling).',
      'Mutating shared handler instance fields across concurrent requests (handlers must be stateless!).',
      'Swallowing exceptions silently mid-chain without recording which stage failed.'
    ],
    interviewSignals: [
      'Onion model (pre-work -> await next() -> post-work) for latency timers and error boundaries.',
      'Short-circuiting early (e.g., 401/429) without invoking downstream stages.',
      'Typed RequestContext carrying correlation IDs, auth principals, and per-stage audit metadata.',
      'Ordering cheap/fast filters (blocklist, rate limit) before expensive ones (ML scoring, DB lookups).'
    ],
    problems: [
      {
        id: 'api-gateway-pipeline',
        title: 'API Gateway Request Pipeline',
        level: 'Advanced',
        tags: ['Middleware', 'Short-Circuiting', 'Telemetry', 'Onion Model'],
        statement: 'Design an extensible API Gateway request pipeline supporting pluggable middleware for request tracing, JWT authentication, rate limiting, and upstream proxying with guaranteed post-processing metrics.',
        functionalReqs: [
          'Compose an ordered list of async middlewares wrapping a terminal route handler.',
          'Allow any middleware to short-circuit and return an error response immediately.',
          'Ensure telemetry middleware captures total latency and final status code even when downstream throws.'
        ],
        nonFunctionalReqs: [
          'Middleware instances must be stateless and safe for concurrent requests.',
          'Guard against buggy middleware calling next() multiple times.'
        ],
        coreIdea: 'Implement the Onion Pipeline pattern: compile the middleware array into an index-tracked dispatch(i) chain. Each middleware runs pre-processing, awaits next(), and runs post-processing inside try/finally so metrics and headers are always emitted.',
        components: [
          { name: 'GatewayContext', role: 'Per-request mutable envelope holding request, response, traceId, and authenticated principal.' },
          { name: 'Middleware', role: 'Function signature (ctx, next) => Promise<void>.' },
          { name: 'PipelineRunner', role: 'Compiles middlewares with a double-next() guard and executes the chain.' }
        ],
        languages: ["typescript","java","cpp","python"],
        tradeoffs: [
          {
            q: 'Why guard against calling next() multiple times?',
            a: 'A buggy middleware calling next() twice would execute downstream handlers and mutations (like charges or writes) twice. Tracking lastIndex catches this immediately.'
          },
          {
            q: 'How do you support different pipelines per route (e.g., public /health vs. protected /orders)?',
            a: 'Bind a pre-compiled GatewayPipeline instance to each route definition in the Router table rather than running conditional if(path) checks inside global middlewares.'
          }
        ]
      },
      {
        id: 'fraud-detection-pipeline',
        title: 'Real-Time Fraud Detection Pipeline',
        level: 'Intermediate',
        tags: ['Risk Scoring', 'Fast-Path', 'Audit Trail', 'Chain of Responsibility'],
        statement: 'Design a real-time payment fraud detection pipeline that evaluates transactions across fast deterministic rules (blocklist, velocity) and slower statistical/ML checks, short-circuiting on high-confidence blocks while logging a full decision audit trail.',
        functionalReqs: [
          'Accumulate a numeric risk score across independent FraudCheck stages.',
          'Short-circuit immediately if any check triggers a HARD_BLOCK or if cumulative score crosses blockThreshold.',
          'Record every executed check and its score contribution for compliance audits.'
        ],
        nonFunctionalReqs: [
          'Strict latency budget: execute cheap O(1) checks before expensive remote ML calls.',
          'Fail-open vs. fail-closed configurable per check when a remote dependency times out.'
        ],
        coreIdea: 'Model each fraud check as a stateless FraudRule returning a RuleOutcome (scoreDelta, hardBlock, reason). A FraudPipeline iterates rules in cost-ascending order, accumulating into a FraudAssessment object and short-circuiting as soon as a hard block or threshold is breached.',
        components: [
          { name: 'TransactionContext', role: 'Immutable payment payload (amount, userId, ip, deviceId, merchant).' },
          { name: 'FraudRule', role: 'Stateless evaluator returning score contribution and optional hard-block flag.' },
          { name: 'FraudPipeline', role: 'Orchestrates rules, enforces threshold short-circuiting, and builds the final FraudDecision.' }
        ],
        languages: ["java","cpp","python"],
        tradeoffs: [
          {
            q: 'What if you want to test a new ML fraud rule in production without blocking real users?',
            a: 'Add a "SHADOW" mode flag on FraudRule: execute it asynchronously or log its RuleResult to the audit trail without adding its scoreDelta to the live blocking decision.'
          },
          {
            q: 'Should independent slow checks run sequentially or in parallel?',
            a: 'Run cheap local checks sequentially first (fast-path short-circuit); then fan out independent slow remote checks in parallel with a strict CompletableFuture timeout.'
          }
        ]
      }
    ]
  },
  {
    id: 'composite-command-dag',
    title: 'Composite, Command & DAG Graph',
    subtitle: 'Hierarchies & Transactions',
    category: 'Structural',
    coreIdea: 'Combines Composite (uniform tree hierarchies), Command (encapsulated reversible mutations), and Directed Acyclic Graphs (dependency propagation). Essential for designing editors, spreadsheets, file systems, and build/query engines.',
    whenToUse: [
      'Tree-structured domains: file systems, UI component trees, org charts, nested permissions.',
      'Applications requiring multi-level Undo/Redo or transactional macro operations.',
      'Reactive dependency graphs: spreadsheets, build systems (Bazel), workflow DAGs.'
    ],
    antiPatterns: [
      'Recomputing cells naively on DFS traversal without topological order (causes diamond glitches and exponential re-evaluation).',
      'Allowing cyclic dependencies to cause StackOverflowError at runtime.',
      'Storing full state snapshots on every Undo command instead of compact delta commands.'
    ],
    interviewSignals: [
      'Cycle detection before committing a new formula edge to the DAG.',
      'Topological sort (Kahn\'s algorithm) of the affected subgraph so each dependent node recalculates at most once.',
      'Command pattern with bounded undo/redo stacks (clearing redo stack on new mutation).',
      'Specification pattern combined with Composite for composable recursive search.'
    ],
    problems: [
      {
        id: 'reactive-spreadsheet',
        title: 'Reactive Spreadsheet Engine',
        level: 'Advanced',
        tags: ['DAG', 'Cycle Detection', 'Topological Sort', 'Command Undo/Redo'],
        statement: 'Design an in-memory Reactive Spreadsheet Engine supporting literal values, formulas referencing other cells (e.g., =A1+B1), automatic reactive recalculation, cycle rejection, and Undo/Redo.',
        functionalReqs: [
          'Set a cell to a literal number or formula expression referencing other cells.',
          'Reject formulas that introduce circular dependencies (e.g., A1 -> B1 -> A1) without corrupting existing state.',
          'Recalculate all downstream dependents in topological order when an upstream cell changes.',
          'Support Undo and Redo of cell edits.'
        ],
        nonFunctionalReqs: [
          'Avoid redundant recomputations in diamond graphs (A1 -> B1, C1 -> D1 evaluates D1 once).',
          'O(V + E) propagation scoped only to the reachable downstream subgraph.'
        ],
        coreIdea: 'Maintain bidirectional DAG adjacency maps (dependencies: cell -> upstream refs, dependents: cell -> downstream cells). Before applying a formula edit, run DFS cycle detection; then update edges and recompute only the affected downstream subgraph in Kahn topological order. Wrap edits in SetCellCommand for O(1) Undo/Redo.',
        components: [
          { name: 'Cell', role: 'Stores rawInput, cached numeric value, and parsed upstream reference set.' },
          { name: 'DependencyGraph', role: 'Tracks upstream/downstream edges, detects cycles, and computes topological order of affected nodes.' },
          { name: 'CommandHistory', role: 'Maintains undoStack and redoStack of reversible SetCellCommand objects.' }
        ],
        languages: ["typescript","java","cpp","python"],
        tradeoffs: [
          {
            q: 'Push (eager) vs. Pull (lazy dirty-flag) recalculation—when should you choose each?',
            a: 'Push is great for small/medium visible sheets with instant UI updates. Pull (marking downstream cells dirty and recomputing only on getValue) scales far better when bulk-loading 100k rows before reading.'
          },
          {
            q: 'How would you support range formulas like =SUM(A1:A10000) without creating 10k individual graph edges?',
            a: 'Store range subscriptions in a 2D spatial index (e.g., Interval Tree or R-Tree) alongside cell-level edges so a single range formula creates O(1) index entries.'
          }
        ]
      },
      {
        id: 'in-memory-filesystem',
        title: 'In-Memory File System with ACLs & Search',
        level: 'Intermediate',
        tags: ['Composite Pattern', 'Specification Pattern', 'ReadWriteLock', 'ACLs'],
        statement: 'Design an in-memory hierarchical File System supporting directories, files, UNIX/ACL permissions, and composable recursive search filters (by name, extension, min size, or boolean AND/OR combinations).',
        functionalReqs: [
          'Support mkdir(path), writeFile(path, content), readFile(path), and ls(path).',
          'Enforce READ/WRITE permissions per user on nodes.',
          'Support composable search predicates (e.g., extension == ".log" AND size > 10KB).'
        ],
        nonFunctionalReqs: [
          'Concurrent reads must not block each other (ReadWriteLock).',
          'Clean Composite abstraction so search/size traversal treats Files and Directories uniformly.'
        ],
        coreIdea: 'Use the Composite Pattern (FSNode base with FileNode leaf and DirectoryNode composite) paired with the Specification Pattern (SearchFilter with .and(), .or(), .not() combinators) for extensible recursive search without polluting node classes.',
        components: [
          { name: 'FSNode', role: 'Abstract base storing name, ACL permissions, and size() contract.' },
          { name: 'DirectoryNode / FileNode', role: 'Composite container with TreeMap<String, FSNode> children and leaf storing byte content.' },
          { name: 'SearchFilter (Specification)', role: 'Functional interface with default and()/or() combinators for recursive filtering.' }
        ],
        languages: ["java","cpp","python"],
        tradeoffs: [
          {
            q: 'How do you improve concurrency beyond a single root ReadWriteLock?',
            a: 'Use lock coupling (hand-over-hand locking) per directory node: acquire read locks down the path and only take a write lock on the parent directory being modified.'
          },
          {
            q: 'How would you support symbolic links without causing infinite loops in search()?',
            a: 'Add a SymlinkNode storing a target path and pass a Set<FSNode> visited set during DFS traversal to break cycles.'
          }
        ]
      }
    ]
  },
  {
    id: 'object-pool',
    title: 'Object Pool & Resource Lifecycle',
    subtitle: 'Bounded Reuse & Safety',
    category: 'Creational',
    coreIdea: 'Manages a bounded pool of expensive, stateful resources (DB connections, gRPC channels, GPU contexts) across concurrent threads. Production pools enforce strict upper bounds, bounded wait timeouts, health validation on borrow/return, and leak detection.',
    whenToUse: [
      'Database connection pools (HikariCP), socket pools, and thread/worker pools.',
      'Resources with high creation latency (TCP/TLS handshakes, auth) and strict server-side concurrency caps.'
    ],
    antiPatterns: [
      'Creating new connections while holding the pool lock (blocks all other borrowers during slow TCP handshakes).',
      'Returning broken or uncommitted-transaction connections back to the idle queue without validation.',
      'Allowing callers to double-return a connection, corrupting pool counts and handing the same connection to two threads.'
    ],
    interviewSignals: [
      'Reserve capacity slot under lock, then open the physical connection OUTSIDE the lock (decrementing on failure).',
      'Proxy/Wrapper around raw connections so close() returns to pool and prevents use-after-return.',
      'Exact deadline tracking (System.nanoTime() + timeout) inside Condition.awaitNanos() to handle spurious wakeups.',
      'Health check validation and leak detection stack-trace capture.'
    ],
    problems: [
      {
        id: 'db-connection-pool',
        title: 'Database Connection Pool Manager',
        level: 'Advanced',
        tags: ['Bounded Pool', 'Wait Timeout', 'Health Validation', 'Leak Detection'],
        statement: 'Design a production-grade bounded Database Connection Pool (like HikariCP) supporting maxPoolSize, borrow timeouts, connection health validation, safe return via AutoCloseable wrapper, and graceful shutdown.',
        functionalReqs: [
          'borrow(timeoutMs) returns a healthy pooled connection or throws TimeoutException if pool is exhausted.',
          'Lazily create connections up to maxPoolSize without blocking other threads during connection creation.',
          'Validate connections on borrow/return and replace broken ones cleanly.',
          'Prevent double-return and use-after-close via a PooledConnection proxy.'
        ],
        nonFunctionalReqs: [
          'Zero physical I/O inside the pool lock.',
          'Graceful shutdown waits for or closes all idle connections and rejects new borrows.'
        ],
        coreIdea: 'Protect idle queue and totalCreated counter with a single ReentrantLock + Condition. When creating a new connection, increment totalCreated under the lock, release the lock, create the physical connection, and decrement + signal if creation fails. Wrap every borrowed resource in an AutoCloseable proxy with an AtomicBoolean returned flag.',
        components: [
          { name: 'ConnectionFactory', role: 'Creates physical DB connections and runs lightweight isValid() health checks.' },
          { name: 'PooledConnection', role: 'AutoCloseable proxy ensuring idempotent release back to pool and blocking use-after-close.' },
          { name: 'ConnectionPool', role: 'Bounded pool coordinating idle Deque, capacity reservation, and Condition wait timeouts.' }
        ],
        languages: ["java"],
        tradeoffs: [
          {
            q: 'Why poll LIFO (pollFirst / addFirst) instead of FIFO for idle connections?',
            a: 'LIFO reuses the most recently active connections (keeping OS sockets and DB caches warm) while allowing truly unused connections at the tail to age out and be evicted cleanly.'
          },
          {
            q: 'How would you detect a connection leak where a caller forgets to call close()?',
            a: 'Record borrowTimestamp and caller stack trace on borrow, and run a lightweight watchdog timer that logs a leak warning (or forcefully reclaims the slot) if a connection is held beyond leakDetectionThresholdMs.'
          }
        ]
      }
    ]
  }
];
