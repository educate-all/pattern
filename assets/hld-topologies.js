// Grid positions and labeled, directed connections for each architecture.
const HLD_TOPOLOGIES = {
  'ch-2': {
    title: "Hot counters and cached totals",
    note: "Writes split across 16 shards. Reads share a cached sum and can trail writes by one rollup interval.",
    nodes: {
      A1: "Like / view|Write API",
      B1: "?Gateway|Heavy-hitter sketch",
      C1: "Reader|Local L1",
      A2: "Counter 0|Salt 0",
      B2: "Counter 1 … 15|Other salts",
      C2: "Miss coalescer|One fetch per key",
      B3: "Rollup worker|Sum every second",
      C3: "+Shared cache|Published total"
    },
    edges: ["A1 B1 sample","B1 A2 salt 0","B1 B2 salts 1–15","A2 B3 partial","B2 B3 partial","B3 C3 publish","C1 C2 L1 miss","C2 C3 fetch"]
  },
  'ch-3': {
    title: "Live shard migration",
    note: "The router uses one writable owner per epoch. The destination catches up before the ownership change.",
    nodes: {
      A1: "Client|Partition key",
      B1: "?Shard router|Cached epoch",
      C1: "Directory|Owner + epoch",
      A2: "Source shard|Owner at v7",
      B2: "Transfer worker|Snapshot + WAL",
      C2: "Target shard|Owner at v8",
      A3: "!Write fence|Reject stale v7",
      B3: "Cutover controller|Compare offsets",
      C3: "+Verified copy|Final log applied"
    },
    edges: ["A1 B1 write","C1 B1 refresh","B1 A2 before cutover","B1 C2 after cutover","A2 B2 stream","B2 C2 apply","B3 A3 freeze","A3 A2 enforce","C2 C3 verify","C3 B3 ready","B3 B2 drain tail"]
  },
  'ch-4': {
    title: "Channel history across time buckets",
    note: "A single service request can satisfy many identical page reads. The cursor identifies the next bucket and message boundary.",
    nodes: {
      A1: "Sender|Message ID",
      B1: "Channel service|Channel router",
      C1: "Readers|Page cursors",
      A2: "Bucket selector|Timestamp",
      B2: "ScyllaDB|Channel + bucket",
      C2: "Read coalescer|Shared page",
      A3: "Current bucket|Sorted IDs",
      C3: "Prior bucket|Older IDs"
    },
    edges: ["A1 B1 post","C1 B1 history","B1 A2 write","B1 C2 group reads","A2 B2 insert","C2 B2 query","B2 A3 latest page","B2 C3 older page"]
  },
  'caching-read-scaling': {
    title: "Edge cache and application cache hierarchy",
    note: "Static assets use the CDN. Dynamic reads fall through two cache tiers. Committed changes invalidate cached copies.",
    nodes: {
      A1: "CDN|Static assets",
      B1: "Client|Browser",
      C1: "API gateway|Dynamic routes",
      A2: "Origin|Media store",
      B2: "App + L1|Process cache",
      C2: "Shared L2|Redis",
      B3: "Primary DB|Source of truth",
      C3: "CDC relay|Committed changes"
    },
    edges: ["B1 A1 static","A1 A2 miss","B1 C1 API","C1 B2 route","B2 C2 L1 miss","C2 B3 L2 miss","B2 B3 write","B3 C3 WAL","C3 C2 evict","C3 B2 invalidate"]
  },
  'cr-1': {
    title: "Hybrid timeline fan-out",
    note: "The feed service merges precomputed follower timelines with celebrity posts at read time.",
    nodes: {
      A1: "Post service|Persist first",
      B1: "Kafka|PostCreated",
      C1: "Fan-out workers|Classify author",
      A2: "Post store|Bodies",
      B2: "Follower Redis|Pushed IDs",
      C2: "Author cache|Celebrity IDs",
      B3: "Feed service|Merge + rank",
      C3: "Reader|Home feed"
    },
    edges: ["A1 A2 commit","A1 B1 emit","B1 C1 consume","C1 B2 regular","C1 C2 celebrity","B2 B3 timeline","C2 B3 pull posts","C3 B3 request","B3 A2 hydrate"]
  },
  'cr-2': {
    title: "Cache stampede protection",
    note: "Soft expiry serves a stale value while one owner refreshes it. Hard misses wait for a shared result.",
    nodes: {
      A1: "Caller A|Key K",
      B1: "?Cache lookup|L1 + shared L2",
      C1: "Caller B|Key K",
      A2: "+Fresh hit|Reply now",
      B2: "Single flight|One owner per app",
      C2: "!Soft expiry|Return stale",
      B3: "Database|Authoritative row",
      C3: "+Refill|Resolve waiters"
    },
    edges: ["A1 B1 read","C1 B1 read","B1 A2 valid","B1 C2 stale","B1 B2 hard miss","C2 B2 refresh","B2 B3 load","B3 C3 value","C3 B2 complete"]
  },
  'cr-3': {
    title: "Regional cache leases and replication",
    note: "An EU cache miss receives a lease. A later invalidation cancels that lease so a stale reader cannot refill the cache.",
    nodes: {
      A1: "EU app|Read key",
      B1: "Mcrouter|Route cache get",
      C1: "Warm cache|Fallback",
      A2: "Lease holder|One reader",
      B2: "EU Memcache|Cold cluster",
      C2: "EU CDC|Invalidate lease",
      A3: "EU replica|Read snapshot",
      B3: "US primary|US app writes",
      C3: "EU change log|Applied offsets"
    },
    edges: ["A1 B1 get","B1 B2 lookup","B1 C1 cold miss","B2 A2 grant","A2 A3 read","B3 A3 binlog","C2 B2 delete","A3 B2 leased fill","A3 C3 binlog applied bottom","C3 C2 notify"]
  },
  'cr-4': {
    title: "Homepage metadata and video delivery",
    note: "The homepage API reads precomputed rows. Video bytes travel from ISP appliances directly to the player.",
    nodes: {
      A1: "Row builder|Nearline jobs",
      B1: "EVCache|Same AZ",
      C1: "Homepage API|Personalized rows",
      A2: "Encoder|Bitrate ladder",
      B2: "Placement planner|Demand forecast",
      C2: "Player|Adaptive bitrate",
      A3: "Backup OCA|Alternate endpoint",
      B3: "ISP edge|Primary appliance",
      C3: "Delivery router|Choose appliance"
    },
    edges: ["A1 B1 publish","B1 C1 rows","C1 C2 metadata","A2 B2 renditions","B2 A3 prefill","B2 B3 replicate","B3 C2 primary","A3 C3 failover bottom","C3 C2 stream"]
  },
  'storage-engines-search': {
    title: "Indexes by access pattern",
    note: "These are alternative structures for different workloads. Each index narrows the physical data a query needs to touch.",
    nodes: {
      A1: "LSM tree|WAL + memtable",
      B1: "Workload|Access pattern",
      C1: "B-tree|Root and branches",
      A2: "SSTables|Flush + compact",
      B2: "Query planner|Select index",
      C2: "Leaf pages|Ordered keys",
      A3: "Spatial grid|Filter by distance",
      B3: "Inverted index|Term postings",
      C3: "Ranker|Top documents"
    },
    edges: ["B1 A1 writes","B1 C1 range","A1 A2 flush","C1 C2 seek","B3 C3 scores","B1 B2 specialized","B2 A3 nearby","B2 B3 full text"]
  },
  'se-1': {
    title: "Driver location and matching",
    note: "The gateway moves a driver between H3 cells. Matching reads adjacent cells concurrently and leases one driver.",
    nodes: {
      A1: "Driver GPS|Heartbeat",
      B1: "Location gateway|Compute H3 cell",
      C1: "!TTL sweep|Expire silent drivers",
      A2: "Cell A|Pickup cell",
      B2: "Cell B|Neighbor",
      C2: "Cell C|Neighbor",
      B3: "Matcher|Rank by route ETA",
      C3: "+Dispatch lease|One rider per driver"
    },
    edges: ["A1 B1 ping","B1 A2 remove old","B1 B2 insert new","C1 C2 expire","A2 B3 nearby","B2 B3 nearby","C2 B3 nearby","B3 C3 claim"]
  },
  'se-2': {
    title: "Hot and historical metrics",
    note: "The query gateway combines recent in-memory samples with older blocks. Compaction creates cheaper long-range rollups.",
    nodes: {
      A1: "Agents|Series samples",
      B1: "Distributor|Tenant limits",
      C1: "Ingestors|WAL + labels",
      A2: "Dashboard|Time range",
      B2: "Query gateway|Merge series",
      C2: "Object store|Compressed blocks",
      B3: "Store gateway|Historical reads",
      C3: "Compactor|5 min + 1 h"
    },
    edges: ["A1 B1 push","B1 C1 shard","C1 C2 flush","A2 B2 query","C1 B2 recent","B2 B3 history","B3 C2 blocks","C3 C2 rollups"]
  },
  'se-3': {
    title: "Distributed search and global ranking",
    note: "Each query touches one copy per shard. The coordinator merges local scores before fetching full documents for the shortlist.",
    nodes: {
      A1: "Indexer|Hash document ID",
      B1: "Query coordinator|Scatter search",
      C1: "Search client|Query",
      A2: "Shard 0|Primary + AZ copy",
      B2: "Shard 1|Primary + AZ copy",
      C2: "Shard 2|Primary + AZ copy",
      A3: "Fetch service|Hydrate winners",
      B3: "Global top K|Merge BM25 scores",
      C3: "+Reranker|Return results"
    },
    edges: ["C1 B1 search","A1 A2 write","B1 A2 query","B1 B2 query","B1 C2 query","A2 B3 top IDs","B2 B3 top IDs","C2 B3 top IDs","B3 A3 shortlist","A3 C3 documents bottom"]
  },
  'se-4': {
    title: "Spatial snapshots and nearby search",
    note: "A dense region splits into four children. Replicas use the snapshot to prune cells outside the search radius.",
    nodes: {
      A1: "Postgres|POI updates",
      B1: "QuadTree builder|Split dense cells",
      C1: "Snapshot store|Versioned tree",
      A2: "Replica A|Local tree",
      B2: "Replica B|Local tree",
      C2: "Query router|Coordinates",
      A3: "Candidate IDs|Intersecting leaves",
      B3: "Hydrator|Redis or database",
      C3: "+Distance ranker|Exact radius"
    },
    edges: ["A1 B1 changes","B1 C1 publish","B1 A2 snapshot","C1 B2 snapshot","C2 B2 route","C2 C1 version","A2 A3 scan","B2 A3 scan","A3 B3 lookup","B3 C3 filter"]
  },
  'eda-cdc-cqrs': {
    title: "Commands and materialized views",
    note: "The write transaction owns the order and outbox. The query API reads a separate projection that can lag behind.",
    nodes: {
      A1: "Command API|Order mutation",
      B1: "Postgres|Order + outbox",
      C1: "Debezium|WAL reader",
      A2: "Query API|Read order",
      B2: "Projection DB|Read model",
      C2: "Kafka|Order ID key",
      B3: "Projection worker|Deduplicate IDs"
    },
    edges: ["A1 B1 commit","B1 C1 WAL","C1 C2 publish","C2 B3 consume","B3 B2 upsert","A2 B2 read"]
  },
  'ed-1': {
    title: "Transactional outbox and redelivery",
    note: "The application commits both rows in one database transaction. Only committed events reach the relay.",
    nodes: {
      A1: "Application|Order command",
      B1: "Postgres transaction|Order + outbox",
      C1: "!Rollback|Neither row visible",
      A2: "Debezium|Replication slot",
      B2: "Kafka|Aggregate key",
      C2: "Consumer|Check event ID",
      B3: "+Effect store|Atomic dedup + effect",
      C3: "!Duplicate|Skip effect"
    },
    edges: ["A1 B1 begin","B1 C1 abort","B1 A2 WAL","A2 B2 relay","B2 C2 deliver","C2 B3 first delivery","C2 C3 seen ID"]
  },
  'ed-2': {
    title: "Catalog projection and checkout authority",
    note: "Search documents are eventually consistent. Checkout verifies stock and price against the transactional store.",
    nodes: {
      A1: "Merchant|Catalog change",
      B1: "Postgres|Price + inventory",
      C1: "Checkout|Verify and reserve",
      A2: "Debezium|Change stream",
      B2: "Kafka|Entity topics",
      C2: "Buyer|Browse or buy",
      A3: "Flink|Join latest values",
      B3: "Elasticsearch|Product documents",
      C3: "Search API|Facets + ranking"
    },
    edges: ["A1 B1 commit","C2 C1 buy","C1 B1 reserve","B1 A2 WAL","A2 B2 CDC","B2 A3 consume","A3 B3 bulk index","C2 C3 browse","C3 B3 query"]
  },
  'ed-3': {
    title: "Travel saga and compensation",
    note: "The orchestrator persists each step. A failed hotel hold triggers an idempotent flight cancellation instead of payment.",
    nodes: {
      A1: "Saga store|Durable progress",
      B1: "Orchestrator|Booking ID",
      C1: "Flight service|Provisional hold",
      A2: "Payment service|Charge once",
      B2: "Hotel service|Provisional hold",
      C2: "!Compensation|CancelFlight",
      A3: "+Confirmation|Finalize holds",
      C3: "+Compensated|No charge"
    },
    edges: ["B1 A1 persist","B1 C1 1 · reserve","B1 B2 2 · reserve","B2 A2 success","B2 C2 failure","C2 C1 cancel","C2 C3 confirmed","A2 A3 paid"]
  },
  'ed-4': {
    title: "Order events and independent consumers",
    note: "Order ID determines the Kafka partition. Dispatch, billing and tracking advance independently from the same committed stream.",
    nodes: {
      A1: "Order API|Version guard",
      B1: "Order DB|State + outbox",
      C1: "CDC relay|Read WAL",
      B2: "Kafka|By order ID",
      A3: "Dispatch|Match driver",
      B3: "Billing|Settle or refund",
      C3: "Redis tracking|Push to customer"
    },
    edges: ["A1 B1 commit","B1 C1 changes","C1 B2 publish","B2 A3 accepted","B2 B3 final state","B2 C3 all changes"]
  },
  'rate-limiting': {
    title: "Admission control and backpressure",
    note: "The edge enforces quotas before work reaches the service. Bounded queues feed pressure back to producers.",
    nodes: {
      A1: "Client|Deadline",
      B1: "Edge limiter|Quota check",
      C1: "!429|Retry later",
      A2: "!503|Saturated",
      B2: "Priority gate|Capacity check",
      C2: "Service|Synchronous work",
      A3: "Workers|Bounded pulls",
      B3: "Durable queue|Backlog limit",
      C3: "Producer|Async work"
    },
    edges: ["A1 B1 call","B1 C1 over limit","B1 B2 allowed","B2 A2 shed","B2 C2 admit","C2 C3 submit","C3 B3 enqueue","B3 A3 consume"]
  },
  'rl-1': {
    title: "Regional token leasing",
    note: "Gateways spend local allocations independently. Redis atomically grants batches from the shared user quota.",
    nodes: {
      A1: "Gateway A|Local tokens",
      B1: "User router|Sticky user hash",
      C1: "Gateway B|Local tokens",
      A2: "+Backend|Admitted traffic",
      B2: "Regional Redis|Shared bucket",
      C2: "!429|Retry-After",
      B3: "!Local fallback|Conservative quota"
    },
    edges: ["B1 A1 user A","B1 C1 user B","A1 A2 admit","C1 C2 empty","A1 B2 lease batch","C1 B2 lease batch","B2 B3 outage"]
  },
  'rl-2': {
    title: "Overload isolation and retry budgets",
    note: "Bounded retries and a circuit breaker protect the service. Admission reserves capacity for checkout and discards expired work.",
    nodes: {
      A1: "Client|Jitter + budget",
      B1: "Circuit breaker|Health state",
      C1: "!Fail fast|Open circuit",
      A2: "!Shed traffic|Low priority",
      B2: "Gateway|Classify requests",
      C2: "Checkout pool|Reserved capacity",
      B3: "!Expired|Cancel work",
      C3: "Database|Remaining deadline"
    },
    edges: ["A1 B1 call","B1 C1 open","B1 B2 closed","B2 A2 overload","B2 C2 admit","C2 B3 too late","C2 C3 in time"]
  },
  'rl-3': {
    title: "Bounded consumption and durable handoff",
    note: "Only durable writes or a durable dead-letter handoff permit offset advancement. Pausing fetches does not stop heartbeats.",
    nodes: {
      A1: "Producer|Events",
      B1: "Kafka partitions|Retained log",
      C1: "Group coordinator|Liveness",
      A2: "!Pause fetch|High backlog",
      B2: "Consumer|Bounded batch",
      C2: "Sink|Persist batch",
      A3: "Dead-letter queue|Bad records",
      B3: "Offset store|Last durable batch"
    },
    edges: ["A1 B1 append","B1 B2 poll","B2 C1 heartbeat","B2 C2 write","B2 A2 slow sink","A2 B1 throttle","B2 A3 isolate","A3 B3 durable","C2 B3 durable"]
  },
  'rl-4': {
    title: "Waiting room and checkout isolation",
    note: "Most users poll a cached cutoff. Only eligible positions can exchange their queue token for short-lived checkout credentials.",
    nodes: {
      A1: "Fan browser|Login + bot test",
      B1: "Queue issuer|Signed position",
      C1: "Admission API|Check position",
      A2: "CDN|Cached cutoff",
      B2: "Controller|Now serving",
      C2: "Checkout|Validate JWT",
      B3: "Capacity monitor|Reservation load",
      C3: "Seat service|Reserve pair"
    },
    edges: ["A1 B1 join","B1 C1 exchange","A1 A2 poll","B2 A2 publish","B2 C1 cutoff","C1 C2 admit","C2 C3 book","C3 B3 metrics","B3 B2 adjust"]
  },
  'multi-region-dr': {
    title: "Regional cells and failover",
    note: "Reads stay local. A failover controller fences the old writer before promoting a standby. Asynchronous replication can leave a recovery gap.",
    nodes: {
      A1: "Region A edge|Cell router",
      B1: "GeoDNS|Health routing",
      C1: "Region B edge|Cell router",
      A2: "Cell A|Cache + compute",
      B2: "Failover control|Health + ownership",
      C2: "Cell B|Cache + compute",
      A3: "Primary A|Home writes",
      C3: "Standby B|Local reads"
    },
    edges: ["B1 A1 normal","B1 C1 recovery","A1 A2 local","C1 C2 local","B2 B1 evacuate","A2 A3 writes","C2 C3 reads","A3 C3 async copy","B2 A3 fence first","B2 C3 then promote"]
  },
  'mr-1': {
    title: "Local session reads and home writes",
    note: "Regional edges validate tokens locally. A directory controls write ownership and a revocation stream updates the edge cache.",
    nodes: {
      A1: "Regional edge|JWT + JWKS",
      B1: "Home directory|Account owner",
      C1: "Standby|Promotion target",
      A2: "Local replica|Profile reads",
      B2: "Home primary|Account changes",
      C2: "Kafka|Revocations",
      A3: "Regional Redis|Revoked JWTs",
      B3: "Revocation worker|TTL until expiry"
    },
    edges: ["A1 A2 read","A1 B1 resolve","B1 B2 route write","B2 A2 replicate","B2 C1 replicate","C1 B1 failover","B2 C2 publish","C2 B3 consume","B3 A3 update","A1 A3 verify left"]
  },
  'mr-2': {
    title: "Tenant cells and deployment boundaries",
    note: "Routers keep the last assignment map during control-plane outages. Each cell has private data and compute. A failed canary stops rollout.",
    nodes: {
      A1: "Tenant requests|Tenant ID",
      B1: "Router|Local assignment",
      C1: "Control plane|Cell map",
      A2: "Cell A|Compute + DB",
      B2: "Cell B|Compute + DB",
      C2: "Rollout manager|Canary metrics",
      A3: "A cache + broker|Private to A",
      B3: "B cache + broker|Private to B",
      C3: "!Rollback|Stop next wave"
    },
    edges: ["A1 B1 lookup","C1 B1 publish","B1 A2 tenant A","B1 B2 tenant B","A2 A3 local","B2 B3 local","C2 B2 canary","C2 C3 errors"]
  },
  'mr-3': {
    title: "Residency boundary for an EU workspace",
    note: "The US edge streams the response without persisting it. Only opaque IDs cross into global identity references.",
    nodes: {
      A1: "US browser|EU workspace",
      B1: "US edge|No disk cache",
      C1: "Directory|Residency map",
      A2: "Global services|Opaque IDs only",
      B2: "EU cell|Authorize request",
      C2: "EU stores|Data + logs",
      B3: "EU identity vault|Regional PII"
    },
    edges: ["A1 B1 request","B1 C1 resolve","B1 B2 mTLS","B2 C2 local I/O","B2 B3 resolve ID","B3 A2 opaque ID"]
  },
  'mr-4': {
    title: "Playback during regional evacuation",
    note: "New traffic avoids the unhealthy region. Healthy ingress proxies clients with cached DNS. Surviving capacity prioritizes playback.",
    nodes: {
      A1: "!US East|Unhealthy",
      B1: "GeoDNS|Health routing",
      C1: "US West|Prewarmed capacity",
      A2: "East replicas|Local quorum",
      B2: "Healthy ingress|Cached DNS route",
      C2: "West replicas|Local quorum",
      B3: "West ingest|Apply bookmarks",
      C3: "+Playback|Protect startup",
      A3: "Async replica|Bookmark log"
    },
    edges: ["A1 B1 failure","B1 C1 redirect","B2 C1 backbone","C1 C2 local I/O","C2 C3 restore","A2 A3 replicate","A3 B3 forward","B3 C2 apply","A1 A2 home writes"]
  },
  'stream-processing': {
    title: "Live windows and archive replay",
    note: "The same log feeds fast event-time processing and durable replay. Late data corrects previously published windows.",
    nodes: {
      A1: "Edge|Event batches",
      B1: "Kafka|Partitioned log",
      C1: "Archive|Raw events",
      A2: "Window A|Partial counts",
      B2: "Window B|Partial counts",
      C2: "Reconciler|Late events + replay",
      B3: "Merge worker|Combine partials",
      C3: "+Serving store|Window totals"
    },
    edges: ["A1 B1 append","B1 C1 archive","B1 A2 part 0","B1 B2 part 1","A2 B3 partial","B2 B3 partial","B2 C2 late","C1 C2 replay","B3 C3 upsert","C2 C3 correct"]
  },
  'sp-1': {
    title: "Click reporting and billable totals",
    note: "Salted windows process hot ads in parallel. The ledger uses reconciled archive data instead of provisional dashboard counts.",
    nodes: {
      A1: "Edge|Valid clicks",
      B1: "Kafka|Click IDs",
      C1: "S3 archive|Raw events",
      A2: "Window A|Dedup + salt 0",
      B2: "Window B|Dedup + salt 1",
      C2: "Reconciliation|Late clicks",
      A3: "Merge|Ad + window",
      B3: "OLAP|Live dashboard",
      C3: "+Ledger|Final billing"
    },
    edges: ["A1 B1 append","B1 C1 archive","B1 A2 partition","B1 B2 partition","A2 A3 counts","B2 A3 counts","A3 B3 upsert","B2 C2 late","C1 C2 audit","C2 C3 finalize"]
  },
  'sp-2': {
    title: "Online scoring and offline model evaluation",
    note: "Asynchronous feature updates stay outside the checkout deadline. Shadow predictions never affect the live verdict.",
    nodes: {
      A1: "Kafka|Transactions",
      B1: "Flink|Rolling features",
      C1: "Feature store|User, card, device",
      A2: "Checkout|Deadline",
      B2: "Fraud service|Parallel lookups",
      C2: "Live model|Prediction",
      A3: "Shadow model|Log only",
      B3: "Rules engine|Timeout fallback",
      C3: "+Decision|Allow, step up, deny"
    },
    edges: ["A1 B1 stream","B1 C1 update","A2 B2 score","C1 B2 features","B2 C2 predict","B2 A3 async","B2 B3 rules","C2 B3 timeout","C2 C3 score","B3 C3 verdict"]
  },
  'sp-3': {
    title: "Crawler frontier and discovery loop",
    note: "The frontier owns per-host scheduling. Newly discovered links re-enter deduplication before any fetch can be scheduled.",
    nodes: {
      A1: "URL intake|Canonicalize",
      B1: "Frontier|Priority queues",
      C1: "Host policy|Robots + rate",
      A2: "Parser|Extract links",
      B2: "Fetcher pool|Claim ready URLs",
      C2: "Raw archive|HTML",
      A3: "!Duplicate|Stop expansion",
      B3: "DNS resolver|Host lookup"
    },
    edges: ["A1 B1 unique","C1 B1 limits","B1 B2 lease","B2 C2 store","B2 B3 lookup","B2 A2 parse","A2 A1 new links","A2 A3 seen"]
  },
  'sp-4': {
    title: "Parallel views of the same event log",
    note: "One consumer computes counts, another estimates unique viewers and a third ranks regional trends.",
    nodes: {
      A1: "Edge|View batches",
      B1: "Kafka|Video events",
      A2: "Salted windows|Video + salt",
      B2: "HLL sketches|Distinct viewers",
      C2: "Local top K|Country windows",
      A3: "Counts store|Merged totals",
      B3: "HLL union|Per video",
      C3: "Redis|Country top 100"
    },
    edges: ["A1 B1 publish","B1 A2 counts","B1 B2 unique","B1 C2 trending","A2 A3 sum","B2 B3 merge","C2 C3 combine"]
  },
  'consensus-locking': {
    title: "Lease authority and storage fencing",
    note: "A lease alone cannot stop a paused process. Storage compares fencing tokens atomically with the protected write.",
    nodes: {
      A1: "Old worker|Token 33",
      B1: "Lease quorum|Increasing revision",
      C1: "New worker|Token 34",
      A2: "!Rejected|33 below 34",
      B2: "Storage fence|Highest token 34",
      C2: "+Commit|Mutation + token",
      B3: "Request ledger|Operation keys"
    },
    edges: ["B1 A1 expired","B1 C1 granted","A1 B2 delayed write","C1 B2 current write","B2 A2 stale","B2 C2 valid","B2 B3 dedup"]
  },
  'cl-1': {
    title: "Payment idempotency and reconciliation",
    note: "One durable key identifies the operation at both the API and provider. A timeout leaves an unknown result for reconciliation.",
    nodes: {
      A1: "First call|Invoice K",
      B1: "Payment API|Stable key K",
      C1: "Retry|Same K",
      A2: "Provider|Charge with K",
      B2: "Key table|Unique K",
      C2: "+Stored result|Replay response",
      A3: "Webhook|Provider status",
      B3: "Reconciler|Resolve unknown",
      C3: "Ledger|One posting"
    },
    edges: ["A1 B1 charge","C1 B1 retry","B1 B2 claim key","B2 C2 duplicate","B1 A2 owner only","A2 A3 callback","A3 B3 status","B3 B2 finalize","B3 C3 settle"]
  },
  'cl-2': {
    title: "Expired lease and stale writer",
    note: "Worker 1 pauses past its lease. Worker 2 records fence 34 before worker 1 resumes with 33.",
    nodes: {
      A1: "Worker 1|Paused",
      B1: "etcd quorum|Leased key",
      C1: "Worker 2|Active owner",
      A2: "Delayed write|Fence 33",
      B2: "Storage|Compare and set",
      C2: "New write|Fence 34",
      A3: "!Reject 33|Stale owner",
      C3: "+Accept 34|Advance fence"
    },
    edges: ["B1 A1 lease 33","B1 C1 lease 34","A1 A2 resume","C1 C2 first write","A2 B2 second","C2 B2 first","B2 A3 33 < 34","B2 C3 commit"]
  },
  'cl-3': {
    title: "Leader election and fenced dispatch",
    note: "Followers watch a leased election key. Loss of the majority prevents renewal. The new leader must establish its fence at the sink.",
    nodes: {
      A1: "!Old leader|Partitioned",
      B1: "etcd majority|Leased CAS key",
      C1: "Follower|Watch election",
      A2: "Delayed command|Revision 41",
      B2: "Dispatch sink|Fence 42",
      C2: "New leader|Revision 42",
      A3: "!Rejected|Stale command",
      C3: "+Workers|Accepted jobs"
    },
    edges: ["A1 B1 lost lease","B1 C1 expiry","C1 C2 win CAS","C2 B2 set fence","A1 A2 queued","A2 B2 dispatch","B2 A3 stale","B2 C3 current"]
  },
  'cl-4': {
    title: "Temporary hold and durable booking",
    note: "The Redis hold limits contention. A database uniqueness constraint decides the winner even if a hold expires during payment.",
    nodes: {
      A1: "Buyer A|Seat 12",
      B1: "Redis hold|SET NX + TTL",
      C1: "Buyer B|Seat 12",
      A2: "Payment|Hold winner",
      B2: "Booking DB|Unique event + seat",
      C2: "!Conflict|Refund late payer",
      B3: "Seat map|Redis projection"
    },
    edges: ["A1 B1 hold","C1 B1 hold","A2 B2 paid","B2 C2 duplicate","B2 B3 booked","B1 A2 won hold"]
  },
  'realtime-comms': {
    title: "Durable chat and transient delivery",
    note: "A sender acknowledgement follows persistence. Offline devices recover gaps from channel history using a cursor.",
    nodes: {
      A1: "Sender|WebSocket",
      B1: "Chat gateway|Assign message ID",
      C1: "Channel store|Durable history",
      A2: "Device registry|Online sockets",
      B2: "Fan-out|Resolve devices",
      C2: "Catch-up API|Last seen ID",
      A3: "Online device|Socket delivery",
      C3: "Offline device|Push + reconnect"
    },
    edges: ["A1 B1 send","B1 C1 persist","B1 B2 after commit","A2 B2 routes","B2 A3 deliver","B2 C3 push","C3 C2 cursor","C2 C1 replay"]
  },
  'rc-1': {
    title: "Device routing and large channel broadcast",
    note: "Small groups use device-specific gateway topics. Large channels share a subscription so each gateway receives one copy.",
    nodes: {
      A1: "Sender gateway|WebSocket",
      B1: "Chat service|Channel message ID",
      C1: "ScyllaDB|ACK after commit",
      A2: "Redis registry|Device → gateway",
      B2: "Fan-out|Group size",
      C2: "Replay API|Channel cursor",
      A3: "Gateway topic|Direct messages",
      B3: "Channel topic|Shared broadcast",
      C3: "Recipient|Reconnect"
    },
    edges: ["A1 B1 send","B1 C1 commit","B1 B2 publish","A2 B2 resolve","B2 A3 small","B2 B3 large","B3 C3 live","C3 C2 gaps","C2 C1 read"]
  },
  'rc-2': {
    title: "Collaborative edits and snapshot replay",
    note: "A single document coordinator merges concurrent operations. Joining clients need a snapshot plus only the log tail.",
    nodes: {
      A1: "Editor A|Optimistic edit",
      B1: "Doc coordinator|OT or CRDT",
      C1: "Editor B|Concurrent edit",
      A2: "Broadcast|Merged delta",
      B2: "Operation log|Revision order",
      C2: "Compactor|Checkpoint",
      B3: "Joining editor|Replay tail",
      C3: "Snapshot store|Base revision"
    },
    edges: ["A1 B1 op A","C1 B1 op B","B1 B2 append","B2 A2 committed","B2 C2 compact","C2 C3 save","B2 B3 tail","C3 B3 base"]
  },
  'rc-3': {
    title: "Live room broadcast tree",
    note: "The root sends one compressed batch per relay. Edge gateways reuse the frame for many local connections.",
    nodes: {
      A1: "Chat senders|Room messages",
      B1: "Room aggregator|200 ms batches",
      C1: "!Excess traffic|Sample or drop",
      B2: "Broadcast root|Compressed frame",
      A3: "Relay EU|Regional fan-out",
      C3: "Relay US|Regional fan-out",
      A4: "Edge EU|SSE viewers",
      C4: "Edge US|Socket viewers"
    },
    edges: ["A1 B1 send","B1 C1 overload","B1 B2 batch","B2 A3 copy","B2 C3 copy","A3 A4 stream","C3 C4 stream"]
  },
  'rc-4': {
    title: "Presence leases and ephemeral typing",
    note: "Presence uses expiring shared state. Typing signals bypass storage and disappear at the receiver after five seconds.",
    nodes: {
      A1: "Device|20 s heartbeat",
      B1: "Presence service|Refresh lease",
      C1: "Redis|45 s TTL",
      A2: "Socket gateway|Typing relay",
      B2: "Roster API|Visible users",
      C2: "!Offline|Lease expired",
      A3: "Recipient|5 s typing timer",
      B3: "Chat UI|Visible roster"
    },
    edges: ["A1 B1 ping","B1 C1 refresh","C1 C2 expiry","B2 C1 batch read","B3 B2 visible IDs","A1 A2 typing","A2 A3 relay"]
  },
  'distributed-scheduling': {
    title: "Scheduled work and durable recovery",
    note: "A leased poller releases due jobs. Workers acknowledge only after completion. A workflow can resume from recorded history.",
    nodes: {
      A1: "Time buckets|Future jobs",
      B1: "Leased poller|Due jobs",
      C1: "Workflow history|Durable timers",
      A2: "!Retry|Visibility timeout",
      B2: "Execution queue|Ready jobs",
      C2: "Workers|Idempotent handler",
      A3: "Dead letters|Retry exhausted",
      C3: "+Completion|ACK"
    },
    edges: ["A1 B1 claim","B1 B2 release","C1 B2 resume","B2 C2 dispatch","C2 C1 record","B2 A2 unacked","A2 A3 limit","C2 C3 success"]
  },
  'ds-1': {
    title: "Time shards and execution queues",
    note: "Pollers lease separate shards and load only near-term jobs. The execution queue owns redelivery after dispatch.",
    nodes: {
      A1: "Bucket A|Shard 0",
      B1: "Schedule API|Job ID + run time",
      C1: "Bucket B|Shard 1",
      A2: "Poller A|Timing wheel",
      B2: "Ready queue|Visibility timeout",
      C2: "Poller B|Timing wheel",
      A3: "!Dead letters|Retry limit",
      B3: "Worker pool|Idempotent job",
      C3: "+ACK|Complete"
    },
    edges: ["B1 A1 hash","B1 C1 hash","A1 A2 lease","C1 C2 lease","A2 B2 due","C2 B2 due","B2 B3 claim","B2 A3 exhausted","B3 C3 done"]
  },
  'ds-2': {
    title: "Workflow history and task matching",
    note: "History is the durable source of truth. A replacement worker replays recorded outcomes without repeating completed activities.",
    nodes: {
      A1: "Timer service|Durable deadlines",
      B1: "History service|Append transitions",
      C1: "Event store|Replay log",
      A2: "Workflow queue|Decision tasks",
      B2: "Task service|Match + report",
      C2: "Activity queue|External work",
      A3: "Workflow worker|Replay decisions",
      B3: "Completion API|Report result",
      C3: "Activity worker|Run activity"
    },
    edges: ["A1 B1 timer fired","B1 C1 append","B1 B2 schedule","B2 A2 workflow","B2 C2 activity","A2 A3 poll","C2 C3 poll","A3 B3 decision","C3 B3 result","B3 B2 report"]
  },
  'ds-3': {
    title: "Fair scheduling across tenant queues",
    note: "The scheduler rotates among ready tenants. Per-tenant caps and assigned worker shards bound interference.",
    nodes: {
      A1: "Queue A|Tenant A",
      B1: "Ingress|Tenant ID",
      C1: "Queue B|Tenant B",
      A2: "Ready ring|Weighted turns",
      B2: "Scheduler|In-flight limits",
      C2: "!At cap|Defer tenant",
      A3: "Workers A|Assigned shards",
      B3: "Capacity tracker|Release on finish",
      C3: "Workers B|Assigned shards"
    },
    edges: ["B1 A1 route","B1 C1 route","A1 A2 ready","C1 B2 ready","A2 B2 rotate","B2 C2 full","B2 A3 batch A","B2 C3 batch B","A3 B3 finish","C3 B3 finish","B3 B2 capacity"]
  },
  'ds-4': {
    title: "Recurring billing and payout recovery",
    note: "A stable invoice key survives retries. Only successful charges become eligible for settlement.",
    nodes: {
      A1: "Renewal timer|Jittered schedule",
      B1: "Invoice store|Subscription + cycle",
      C1: "Retry workflow|Timer or card update",
      A2: "Issuer limiter|Bounded rate",
      B2: "Payment provider|Stable charge key",
      C2: "!Suspend|Retry limit",
      A3: "Settlement ledger|Settled balance",
      B3: "Payout worker|Transfer funds",
      C3: "Reconciliation|Provider status"
    },
    edges: ["A1 B1 create once","B1 A2 charge","A2 B2 submit","B2 C1 failure","C1 C2 exhausted","B2 A3 success","A3 B3 schedule","B3 C3 verify"]
  }
};

const quorumDescription = 'Key 1 maps to B, then C, then A. Skip the second virtual node of C. The coordinator sends requests in parallel and counts distinct replica replies. With N = 3 and W = R = 2, two replies suffice. Fewer than two by the deadline means no quorum.';

const readQuorum = {
  title: 'Read quorum · A recovers before the hint arrives',
  note: 'The coordinator sends GET to all three replicas. B and A reply first. Here v7 supersedes v6, so the coordinator can answer without waiting for C. Read repair updates A asynchronously.',
  nodes: {
    A1: 'Client|Key 1',
    B1: 'Coordinator|Read quorum R = 2',
    A2: 'AZ 1 · Node B|Current value',
    B2: '!AZ 2 · Node C|Slow response',
    C2: '!AZ 3 · Node A|Rejoined with v6',
    A3: '+Client response|Return v7',
    B3: 'Version resolver|Compare B and A',
    C3: 'Read repair|Write if still stale'
  },
  edges: ['A1 B1 GET', 'B1 A2 read', 'B1 B2 read', 'B1 C2 read', 'A2 B3 v7', 'C2 B3 v6', 'B3 A3 reply', 'B3 C3 async', 'C3 C2 apply v7']
};

function renderQuorum(id) {
  const replicas = [
    [152, 'AZ 1 · Node B', 'Owner · durable v7', '1 · ACK', '#5eead4'],
    [416, 'AZ 2 · Node C', 'Replica · durable v7', '2 · ACK', '#5eead4'],
    [680, 'AZ 3 · Node A', 'Offline · still at v6', 'timeout', '#fdba74']
  ];
  return `<figure class="design-map">
    <figcaption>Replica placement and quorum · N = 3</figcaption>
    <p>${escapeHtml(quorumDescription)}</p>
    <div class="design-pan" role="region" tabindex="0" aria-label="Quorum write and recovery diagram">
      <svg viewBox="0 0 832 500" role="img" aria-label="The client writes key 1. B and C acknowledge version 7. Node A misses the write and catches up on recovery." text-anchor="middle" fill="#e2e8f0" font-size="15">
        <defs>${['#93c5fd','#5eead4','#fdba74'].map((color,i)=>`
          <marker id="${id}-q${i}" markerWidth="6" markerHeight="6" refX="6" refY="3" orient="auto">
            <path d="M0 0L6 3 0 6Z" fill="${color}"/>
          </marker>`).join('')}</defs>
        <rect x="316" y="15" width="200" height="52" rx="26" fill="#172b47" stroke="#93c5fd"/>
        <text x="416" y="47" font-weight="700">Client · Key 1</text>
        <path d="M366 67V124" stroke="#93c5fd" stroke-width="2" marker-end="url(#${id}-q0)"/>
        <text x="292" y="99">PUT value v7</text>
        <path d="M466 124V67" stroke="#5eead4" stroke-width="2" marker-end="url(#${id}-q1)"/>
        <text x="565" y="99" fill="#5eead4">OK after 2 ACKs</text>
        <rect x="38" y="124" width="756" height="74" rx="12" fill="#212344" stroke="#c4b5fd"/>
        <text x="416" y="153" font-weight="700" font-size="17" fill="#c4b5fd">Coordinator · ring lookup and quorum tracker</text>
        <text x="416" y="179">Send to all three owners   /   Count B + C   /   Record a hint for A on a healthy node</text>
        ${replicas.map(([x,zone,status,ack,color],i)=>`<g transform="translate(${x} 0)">
          <path d="M-44 198V283" stroke="#93c5fd" stroke-width="2" marker-end="url(#${id}-q0)"/>
          <text x="-74" y="244" fill="#93c5fd">PUT</text>
          <path d="M44 283V${i===2?253:198}" stroke="${color}" stroke-width="2" ${i===2?'stroke-dasharray="4 4"':`marker-end="url(#${id}-q1)"`}/>
          <text x="81" y="244" fill="${color}">${ack}</text>
          <rect x="-114" y="283" width="228" height="96" rx="12" fill="${color}" fill-opacity=".08" stroke="${color}"/>
          <text y="311" font-size="17" fill="${color}" font-weight="700">${zone}</text>
          <text y="337">${status}</text>
          <text y="360" fill="#cbd5e1">${i===2?'Replay when healthy':'WAL + memtable'}</text>
        </g>`).join('')}
        <g fill="none" stroke="#fdba74" stroke-width="2" stroke-dasharray="6 4" marker-end="url(#${id}-q2)">
          <path d="M416 379V420H636V379"/>
          <path d="M152 379V477H724V379"/>
        </g>
        <text x="526" y="407" fill="#fdba74">Hint replay · v7</text>
        <text x="438" y="464" fill="#fdba74">Anti-entropy · compare Merkle trees and sync mismatched ranges</text>
      </svg>
    </div>
    <p>The dashed paths show two ways to recover a missed write. Node C holds a temporary hint for A. Periodic replica comparison can still repair A if that hint expires.</p>
  </figure>
  <details><summary class="cursor-pointer text-sm font-semibold text-cyan-300">Read quorum and stale replica repair</summary>
    ${renderDesignMap(id + '-read', readQuorum)}
  </details>`;
}
