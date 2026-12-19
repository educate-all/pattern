/**
 * ============================================================================
 * HIGH-LEVEL ARCHITECTURE DATASET (10 PATTERNS, 40 PROBLEMS)
 * ============================================================================
 */
const PATTERNS = [
  // =========================================================================
  // 1. CONSISTENT HASHING, SHARDING & PARTITIONING
  // =========================================================================
  {
    id: 'consistent-hashing',
    title: 'Consistent Hashing & Partitioning',
    category: 'Data & Storage',
    shortDesc: 'Minimizing key movement during cluster scaling and mitigating hot shards.',
    coreIdea: 'Map both storage nodes and data keys onto the same circular hash space (0 to 2^32 - 1). A key is owned by the first node clockwise. Adding or removing a node only remaps O(K/N) keys (its immediate predecessor\'s range) instead of reshuffling nearly 100% of keys as in hash(k) % N.',
    mechanics: [
      'Hash Placement: Hash both physical node IDs (with virtual node suffixes like "NodeA#0..149") and incoming data keys using a fast uniform hash (MurmurHash3 / xxHash) onto a 32-bit or 128-bit ring.',
      'Routing Lookup: Coordinators maintain a sorted array / balanced BST of vnode positions. Routing a key is a binary search O(log V) for the first vnode >= hash(key) (wrapping around to index 0).',
      'AZ-Aware Replication: For replication factor N=3, walk clockwise and skip vnodes belonging to the same physical host or Availability Zone until 3 distinct AZs are selected.',
      'Hot-Key Escape Hatch: Because hashing equalizes key count—not traffic volume—detect heavy hitters at the proxy layer and salt writes (key#0..M) or coalesce reads (Singleflight).'
    ],
    realWorldExamples: [
      { company: 'Amazon DynamoDB', usage: 'Partitions tables into 10GB storage nodes using consistent hashing + Raft/Paxos replication groups per partition.' },
      { company: 'Apache Cassandra / ScyllaDB', usage: 'Token ring with 256 vnodes per node; gossip protocol propagates ring topology with zero central coordinator.' },
      { company: 'Discord', usage: 'Migrated trillions of messages from Cassandra to ScyllaDB using composite (channel_id, 10-day_bucket) partition keys + Rust request coalescing.' },
      { company: 'Akamai & Envoy Proxy', usage: 'Maglev / Ring Hash load balancing routes sticky requests to the same cache/edge node even when backend pods autoscale.' }
    ],
    signals: [
      'Distributed KV store (DynamoDB, Cassandra), distributed cache (Memcached/Redis Cluster), or stateful load balancing.',
      'Requirement to add/remove nodes dynamically with minimal cache invalidation or data migration.',
      'Skewed traffic / celebrity keys causing hot partitions.'
    ],
    advancedNuances: [
      'Virtual Nodes (vnodes): Assign 100–200 vnodes per physical machine to reduce standard deviation of load distribution and support heterogeneous hardware.',
      'Cascading Failure Risk: Without vnodes, if node A dies, 100% of A\'s load shifts to B, potentially killing B. With vnodes, A\'s load is spread evenly across the entire cluster.',
      'Hot Keys: Consistent hashing does NOT solve hot keys (e.g., celebrity profiles). Solve with key salting (e.g., key#0..9), local L1 caching, or read-replicas.',
      'Jump Consistent Hash / Maglev: For stateless proxies/caches where nodes are numbered 0..N-1, Jump Hash uses O(1) memory instead of storing a large vnode ring.'
    ],
    revisionChecklist: [
      'Always mention Virtual Nodes (vnodes) for load uniformity, heterogeneous hardware, and preventing cascading failover.',
      'Explicitly state: "Consistent hashing distributes KEYS uniformly, NOT TRAFFIC uniformly" — then propose Key Salting (writes) & Singleflight/L1 Cache (reads).',
      'Specify AZ-aware replica placement (skipping same-rack/same-AZ vnodes when walking clockwise).',
      'Mention Merkle Trees + Hinted Handoff for anti-entropy repair after node outages.'
    ],
    metrics: [
      { label: 'Key Movement', value: 'O(K / N)' },
      { label: 'Lookup', value: 'O(log V) Ring' },
      { label: 'Replication', value: 'Next R Distinct' }
    ],
    problems: [
      {
        id: 'ch-1',
        title: 'Design a Distributed Key-Value Store (Dynamo-style)',
        difficulty: 'Advanced',
        companyTags: ['Amazon DynamoDB', 'Cassandra', 'Riak'],
        statement: 'Design a highly available, horizontally scalable distributed KV store supporting 1M+ QPS with tunable consistency and automatic failover.',
        constraints: '99.99% availability, p99 latency < 10ms, multi-AZ fault tolerance.',
        scaleNumbers: '1M QPS • 100TB Data • N=3 Replicas (W=2, R=2) • ~150 vnodes/host',
        coreIdea: 'Combine a Consistent Hashing Ring (with vnodes) for partitioning, Sloppy Quorum (W + R > N) for tunable consistency, Vector Clocks / LWW for conflict resolution, and Gossip Protocol for decentralized membership.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: AP-leaning (tunable to CP via W+R>N) | Anti-entropy via Merkle Trees',
        solution: `1. PARTITIONING & ROUTING:
   - Hash keys with MurmurHash3 onto a 128-bit ring.
   - Each physical node owns ~150 virtual nodes (vnodes).
   - Coordinator node routes requests to the first N distinct physical nodes (across different AZs/racks) clockwise on the ring.

2. TUNABLE CONSISTENCY (QUORUM):
   - Typical config: N = 3 replicas, W = 2, R = 2 (W + R > N guarantees read-your-writes overlap).
   - Read Repair: Coordinator compares versions from R replicas; if stale, asynchronously repairs the lagging replica.

3. FAILURE HANDLING & ANTI-ENTROPY:
   - Hinted Handoff: If a target replica is temporarily down, a healthy neighbor stores the write with a "hint" and replays it upon recovery.
   - Merkle Trees: Replicas periodically exchange hash trees of key ranges to detect and sync silent data divergence in O(log K) bandwidth.

4. STORAGE ENGINE:
   - LSM-Tree (Write-Ahead Log + MemTable + immutable SSTables) for high write throughput.`,
        interviewDeepDives: [
          { q: 'Why does W + R > N still NOT guarantee strict linearizability?', a: 'Sloppy quorums (hinted handoff) or concurrent writes arriving in different orders across replicas can still return stale reads; strict linearizability requires Raft/Paxos per partition (like modern DynamoDB).' },
          { q: 'How do you handle a permanently dead node vs a temporary network blip?', a: 'Gossip uses a Phi Accrual Failure Detector to output a suspicion score rather than binary up/down; hinted handoff handles short blips, while Merkle-tree streaming rebuilds permanently replaced nodes.' }
        ]
      },
      {
        id: 'ch-2',
        title: 'Mitigating Hot Shards in a Global Social Feed / Counter',
        difficulty: 'Advanced',
        companyTags: ['X (Twitter)', 'Instagram', 'TikTok'],
        statement: 'Your sharded database experiences 100x traffic spikes on specific celebrity user IDs, saturating single shard CPU while other shards sit at 5% utilization.',
        constraints: 'Must preserve acceptable read latency and eventual accuracy without manual resharding.',
        scaleNumbers: '500k RPS on 1 celebrity key • 16 salted write shards • 2s L1 TTL',
        coreIdea: 'Consistent hashing distributes keys uniformly, NOT traffic uniformly. Break the 1-to-1 mapping between a hot key and a single shard using Write Sharding (Key Salting) for writes, and Multi-Tier Caching / Request Coalescing (Singleflight) for reads.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Scatter-gather read overhead vs. eliminating single-shard write bottlenecks',
        solution: `1. HOT-KEY DETECTION:
   - Run a lightweight Heavy Hitters sketch (Count-Min Sketch or Space-Saving) at the API Gateway / Proxy layer to dynamically flag keys exceeding QPS threshold.

2. READ HOT-SPOTS (Fan-out Reads):
   - Request Coalescing (Singleflight): Deduplicate concurrent identical cache misses in-flight so only 1 request hits the DB.
   - Local L1 In-Process Cache (tiny TTL, e.g., 2-5s) + jittered TTLs to prevent thundering herds.

3. WRITE HOT-SPOTS (e.g., Likes / Views):
   - Key Salting: Append a random suffix (0..M-1) to hot keys (e.g., "post_99#0" .. "post_99#15") so writes scatter across M shards.
   - Read path performs scatter-gather sum across M shards (or an async background aggregator rolls them up into a single cached counter every 1s).`,
        interviewDeepDives: [
          { q: 'How do you avoid paying the M-shard scatter-gather cost for normal (cold) keys?', a: 'Only salt keys dynamically flagged in a lightweight hot-key registry (or maintain a per-key shard_count metadata field that defaults to 1 for 99.99% of keys).' },
          { q: 'What if a single viral post gets 100k likes/sec before the detector reacts?', a: 'Buffer write increments in an in-memory aggregator at the edge/gateway for 500ms and flush batched deltas (+500) to the storage shard.' }
        ]
      },
      {
        id: 'ch-3',
        title: 'Zero-Downtime Shard Rebalancing & Live Migration',
        difficulty: 'Hard',
        companyTags: ['Vitess / YouTube', 'Stripe', 'Shopify'],
        statement: 'A stateful storage cluster is running at 85% disk capacity. Design the protocol to add new shards and migrate data without dropping writes or serving stale reads.',
        constraints: 'Zero downtime, strong consistency during cutover.',
        scaleNumbers: '10TB Shard Split • < 50ms Cutover Pause • Throttled 100MB/s Backfill',
        coreIdea: 'Use Dual-Write / WAL Tailing + Throttled Snapshot Backfill + Atomic Cutover (with a fencing epoch). Never switch routing before the target shard is caught up and checksum-verified.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Temporary 2x write amplification & network bandwidth throttling',
        solution: `1. PREPARE (Add New Shard as Learner):
   - Register new shard in metadata service (ZooKeeper/etcd) in MIGRATING state.

2. DUAL-WRITE / CDC STREAM:
   - Start tailing the source shard's Write-Ahead Log (WAL) / binlog to stream all new mutations to the target shard (idempotent upserts).

3. SNAPSHOT BACKFILL:
   - Copy historical snapshot from source to target with strict IOPS/bandwidth throttling so production p99 latency isn't degraded.

4. VERIFICATION & ATOMIC CUTOVER:
   - Run checksum/Merkle comparison on the migrated range.
   - Briefly pause writes (tens of ms) or use a fencing token epoch in the routing table to atomically flip ownership to the new shard.
   - Drain old connections and garbage-collect old range after a safety window.`,
        interviewDeepDives: [
          { q: 'What if a write hits the old shard during the 20ms cutover?', a: 'The router queues/holds writes for up to 50ms during cutover, or returns a retryable MOVED/EPOCH_MISMATCH error once the old shard is fenced read-only.' },
          { q: 'Why prefer WAL tailing over application-level Dual Writes?', a: 'App-level dual writes suffer from partial failures and race conditions (out-of-order updates). Tailing the source DB WAL preserves exact commit order.' }
        ]
      },
      {
        id: 'ch-4',
        title: 'Design Discord\'s Trillion-Message Storage Partitioning',
        difficulty: 'Advanced',
        companyTags: ['Discord', 'ScyllaDB', 'Slack'],
        statement: 'Design the storage partitioning and read path for Discord storing trillions of messages where giant gaming servers have millions of users reading the exact same active channel simultaneously.',
        constraints: 'Unbounded channel history, p99 read < 15ms, survive viral channel read storms.',
        scaleNumbers: 'Trillions of messages • 10-day time buckets • 100k concurrent readers/channel',
        coreIdea: 'Partitioning by channel_id alone creates unbounded mega-partitions that break LSM compaction. Use a Composite Partition Key (channel_id, bucket_10_days) to bound partition size, and place a Request-Coalescing Data Service (Rust) in front of ScyllaDB so 10,000 concurrent reads of the same channel trigger only 1 DB query.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Multi-bucket query when scrolling back > 10 days vs. bounded O(1) partition compaction',
        solution: `1. BOUNDED COMPOSITE PARTITION KEY:
   - Schema: PRIMARY KEY ((channel_id, bucket), message_id DESC).
   - bucket = floor(timestamp / 10_days). Keeps every partition under ~100MB so LSM-Tree compactions and repairs stay fast.
   - message_id is a 64-bit Snowflake ID, giving natural chronological sorting within each bucket.

2. REQUEST COALESCING DATA LAYER:
   - Route all requests for channel_id=X to the same stateless/sticky Data Service instance via Consistent Hashing.
   - If 5,000 users request the latest 50 messages of #general simultaneously, the first request queries ScyllaDB while the other 4,999 await the same in-flight Future.

3. ENGINE CHOICE (ScyllaDB vs Cassandra):
   - Replaced JVM-based Cassandra (which suffered long GC stop-the-world pauses during heavy compactions) with C++ shard-per-core ScyllaDB for predictable p99 latency.`,
        interviewDeepDives: [
          { q: 'What happens when a user scrolls back past a 10-day bucket boundary?', a: 'The Data Service calculates bucket - 1 from the oldest returned Snowflake ID and issues a follow-up query to the previous bucket seamlessly.' },
          { q: 'How do you handle a quiet channel where a user scrolls back 3 years?', a: 'Maintain a lightweight bucket-index or skip empty buckets exponentially; for active channels, recent buckets are always dense.' }
        ]
      }
    ]
  },

  // =========================================================================
  // 2. MULTI-TIER CACHING & READ-HEAVY SCALING
  // =========================================================================
  {
    id: 'caching-read-scaling',
    title: 'Multi-Tier Caching & Read Scaling',
    category: 'Data & Storage',
    shortDesc: 'CDN/L1/L2 hierarchies, stampede defense, and hybrid fan-out architectures.',
    coreIdea: 'Absorb 95-99% of read traffic before it reaches persistent storage by layering Edge CDNs, local in-process L1 caches, and distributed L2 clusters (Redis/Memcached). The hardest problems are not cache hits—they are cache invalidation races, cold-start storms, and hot-key stampedes.',
    mechanics: [
      'Tiered Read Absorption: Edge CDN absorbs static/media assets; L1 in-process cache absorbs ultra-hot keys (2-5s TTL) without network hops; L2 distributed Redis/Memcached holds the large working set.',
      'Stampede Defense: Combine Jittered TTLs, Singleflight (in-flight coalescing), Soft-TTL (serve stale while refreshing asynchronously), and Memcache Leases.',
      'Cache Invalidation Pipeline: Write-through or Cache-Aside with DB-first writes followed by cache deletion—never update cache blindly from concurrent app servers without versioning/CAS.',
      'Negative Caching & Bloom Filters: Cache "NOT_FOUND" tombstones (30s TTL) to shield the DB from Cache Penetration attacks on non-existent IDs.'
    ],
    realWorldExamples: [
      { company: 'Meta (Facebook)', usage: 'Scaling Memcache & TAO: Uses 64-bit Lease Tokens to prevent stale sets/stampedes and McSqueal (binlog tailers) for cross-region cache invalidation.' },
      { company: 'X (Twitter) & Instagram', usage: 'Hybrid Fan-out timelines: Precomputes normal users\' feeds in Redis, pulls/merges celebrity posts at read time.' },
      { company: 'Netflix', usage: 'EVCache (distributed Memcached) for personalized metadata + Open Connect Appliances (custom CDN inside ISPs) for video bytes.' },
      { company: 'Pinterest & Reddit', usage: 'Local L1 in-process caching + Request Coalescing to survive front-page viral traffic spikes.' }
    ],
    signals: [
      'Read-to-write ratio > 50:1 (social feeds, product catalogs, media metadata).',
      'Sub-20ms p99 read latency requirements at millions of QPS.',
      'Spiky traffic or synchronized TTL expirations threatening to crush the origin database.'
    ],
    advancedNuances: [
      'Cache Stampede (Thundering Herd): Solve with Request Coalescing (Singleflight), Lease tokens (only 1 client recomputes), or Probabilistic Early Expiration (XFetch).',
      'Stale-Set Race Condition: Client A reads stale DB value, gets paused; Client B updates DB and deletes cache; Client A wakes up and writes stale value into cache. Solve with Memcache Leases or versioned CAS.',
      'Negative Caching: Cache "NOT_FOUND" tombstones with short TTLs (30-60s) to block Cache Penetration attacks targeting non-existent keys.',
      'Hot-Key Network Saturation: Even if a key is in Redis, 500k RPS on one key saturates a single Redis shard\'s NIC. Solve with L1 local cache or replicating the key across K shards.'
    ],
    revisionChecklist: [
      'Name all 3 classic cache failure modes: Cache Stampede (expiration), Cache Penetration (non-existent keys), and Cache Avalanche (mass simultaneous expiry).',
      'Explain the Stale-Set Race Condition and why Memcache Leases or versioned Lua CAS fixes it.',
      'For cross-region caches, ALWAYS invalidate remote regional caches via local DB Replica CDC tailing—never before the replica catches up.',
      'For feeds/timelines, default to Hybrid Fan-Out (push normal, pull celebrity).'
    ],
    metrics: [
      { label: 'Target Hit Rate', value: '> 98%' },
      { label: 'L1 / L2 Latency', value: '<1ms / 2ms' },
      { label: 'Stampede Fix', value: 'Singleflight / Leases' }
    ],
    problems: [
      {
        id: 'cr-1',
        title: 'Design a Global Social Feed (Hybrid Fan-Out)',
        difficulty: 'Advanced',
        companyTags: ['X (Twitter)', 'Instagram', 'LinkedIn'],
        statement: 'Design a home timeline service (X/Instagram scale) for 500M DAU where normal users have ~200 followers and celebrities have 50M+ followers.',
        constraints: 'Timeline load p99 < 150ms, post visibility < 5s, tolerate celebrity burst traffic.',
        scaleNumbers: '500M DAU • 5k Posts/sec • 500k Timeline Reads/sec • 800 IDs/user in Redis',
        coreIdea: 'Pure Fan-out-on-Write breaks for celebrities (writing to 50M Redis lists takes minutes). Pure Fan-out-on-Read is too slow for users following 1,000 people. Use Hybrid Fan-Out: push normal users\' posts to followers\' precomputed Redis timelines, and pull/merge celebrity posts on-the-fly at read time.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Read-time merge complexity for celebrities vs. eliminating 50M-write amplification',
        solution: `1. WRITE PATH (Post Creation):
   - Persist post to sharded Post DB and publish PostCreated event to Kafka.
   - Check author's follower count against celebrity threshold (e.g., > 50k followers).
   - Normal User: Fan-out Workers asynchronously LPUSH post_id into each active follower's Timeline Cache (Redis Sorted Set capped at 800 items).
   - Celebrity: Skip fan-out; only append to celebrity's own Author Cache.

2. READ PATH (Home Timeline):
   - Fetch user's precomputed Timeline Cache (O(1) Redis read).
   - Fetch recent posts from the small set of celebrities this user follows (cached in L1/L2).
   - K-way merge by timestamp/ranking score and hydrate post bodies via multi-get from Post Cache.

3. OPTIMIZATION:
   - Skip fan-out for inactive users (haven't logged in for > 14 days); lazily rebuild their timeline on next login.`,
        interviewDeepDives: [
          { q: 'How much RAM is needed to store 500M users\' timelines in Redis?', a: 'Only cache ACTIVE users (~200M DAU). Storing 800 post_ids (8 bytes each) = 6.4KB/user -> ~1.3TB total RAM across a Redis cluster (very affordable).' },
          { q: 'What happens if a normal user goes viral and crosses 50k followers overnight?', a: 'The author\'s fan-out flag flips dynamically based on follower count; future posts switch to pull-on-read automatically.' }
        ]
      },
      {
        id: 'cr-2',
        title: 'Preventing Cache Stampedes & Hot-Key Meltdowns',
        difficulty: 'Advanced',
        companyTags: ['Amazon', 'Flipkart', 'Reddit'],
        statement: 'A viral product page cached with a 5-minute TTL expires while receiving 200k RPS. All 200k requests miss simultaneously and crash the backing Postgres cluster. Architect a resilient caching layer.',
        constraints: 'Must maintain sub-10ms latency during expiration and protect DB from > 50 concurrent recomputes.',
        scaleNumbers: '200k RPS on 1 SKU • Soft TTL 5m / Hard TTL 15m • <= 1 DB query/node',
        coreIdea: 'Eliminate synchronized misses using a combination of Jittered TTLs, Background Soft-TTL Refresh (serve stale-while-revalidate), and In-Flight Request Coalescing (Singleflight) at the application/proxy tier.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Serving slightly stale data for milliseconds during refresh vs. zero DB meltdowns',
        solution: `1. STALE-WHILE-REVALIDATE (Soft vs Hard TTL):
   - Store value with Soft TTL = 5m and Hard TTL = 15m.
   - When Soft TTL expires, serve the stale value immediately to callers while ONE background worker asynchronously refreshes from DB.

2. REQUEST COALESCING (Singleflight):
   - Within each stateless app/proxy node, group concurrent cache misses for the same key into a single promise/future so only 1 request leaves the node.

3. PROBABILISTIC EARLY EXPIRATION (XFetch):
   - As TTL nears expiration, each read probabilistically triggers an early recompute based on compute_time * log(rand()). Hot keys automatically refresh BEFORE expiry.

4. HOT-KEY REPLICATION:
   - Replicate detected hot keys across K Redis shards (key#1..K) or cache in local L1 in-memory LRU (2-second TTL) to protect single Redis shard NICs.`,
        interviewDeepDives: [
          { q: 'What if the key is genuinely cold (not in cache at all) and gets hit by 50k RPS suddenly?', a: 'Singleflight collapses 50k RPS down to 1 request per app node, and a distributed Redis Lease/Mutex ensures only 1 app node hits Postgres while others wait 10ms and retry.' },
          { q: 'How do you prevent Cache Penetration from bots querying random non-existent product IDs?', a: 'Place a Bloom Filter at the gateway or cache negative "NOT_FOUND" tombstones in Redis with a short 30-second TTL.' }
        ]
      },
      {
        id: 'cr-3',
        title: 'Scaling Memcache Globally Across Regions (Lease Pattern)',
        difficulty: 'Hard',
        companyTags: ['Meta (Facebook)', 'Pinterest'],
        statement: 'You operate multiple regional clusters with a primary write DB in US-East and read replicas in EU/APAC. How do you prevent cross-region stale cache sets and cold-cluster thundering herds?',
        constraints: 'Eventual consistency < 1s cross-region, strong read-your-writes in primary region.',
        scaleNumbers: 'Billions of RPS • 64-bit Lease Tokens • Async Binlog Invalidation',
        coreIdea: 'Adopt Facebook\'s Memcache architecture: use Lease Tokens to prevent stale sets and thundering herds, Regional Pools to isolate workloads, and Mcrouter + DB Replication Tailers (CDC) to invalidate remote caches only AFTER the local DB replica catches up.',
        solutionType: 'architecture',
        complexity: 'Key Insight: Invalidate remote caches via replica binlog tailing, never before replica sync',
        solution: `1. LEASE TOKENS (Stale-Set & Stampede Prevention):
   - On cache miss, Memcache returns a 64-bit Lease Token to the first client and tells concurrent clients to wait 10ms and retry.
   - If a DB write invalidates that key before the first client calls set(key, val, lease), Memcache invalidates the lease and silently rejects the stale set.

2. CROSS-REGION INVALIDATION (Avoiding Replica Lag Races):
   - Do NOT invalidate EU Memcache directly from US-East app servers (EU DB replica may still be lagging, causing EU readers to refill EU cache with old data).
   - Instead, stream DB binlogs to EU DB replica; a local CDC Daemon (McSqueal) tails the EU replica's binlog and issues batched invalidations to EU Memcache only after the replica applies the write.

3. COLD CLUSTER WARMUP:
   - When bringing up a new regional cache cluster, configure Mcrouter to fall back to a warm cluster on miss instead of hitting the DB directly.`,
        interviewDeepDives: [
          { q: 'How do you guarantee read-your-writes for an EU user who just edited their profile?', a: 'Set a short-lived "remote marker" key in EU Memcache for that user_id; reads seeing the marker route directly to US-East Primary until the EU replica binlog deletes the marker.' },
          { q: 'Why use Gutter Pools instead of rehashing when a Memcache server dies?', a: 'Rehashing shifts load onto neighboring nodes and risks cascading failures; routing failed-node misses to a dedicated standby Gutter Pool (with short TTLs) absorbs the outage safely.' }
        ]
      },
      {
        id: 'cr-4',
        title: 'Design Netflix Global Content & Metadata Caching',
        difficulty: 'Advanced',
        companyTags: ['Netflix', 'YouTube', 'Spotify'],
        statement: 'Design the caching architecture for Netflix serving 280M subscribers with instant homepage personalization and zero-buffering 4K video playback globally.',
        constraints: 'Homepage p99 < 100ms, 100+ Tbps peak video egress, survive AWS AZ failures.',
        scaleNumbers: '280M Users • 100+ Tbps Video Egress • 10k+ ISP Edge Appliances',
        coreIdea: 'Split the architecture strictly into a Control Plane (AWS microservices + EVCache multi-AZ Memcached for personalized metadata) and a Data Plane (Open Connect CDN appliances embedded directly inside local ISPs, pre-positioned off-peak at night).',
        solutionType: 'architecture',
        complexity: 'Key Insight: Decouple dynamic metadata caching (RAM/EVCache) from immutable media caching (ISP NVMe CDN)',
        solution: `1. METADATA CACHING (EVCache):
   - Multi-AZ replicated Memcached clusters: reads stay local to the same AZ (sub-ms); writes asynchronously replicate across all 3 AZs and cross-region via Kafka.
   - Pre-compute personalized homepage rows asynchronously in batch/nearline pipelines and push into EVCache so live requests never run heavy ML inference synchronously.

2. VIDEO DELIVERY (Open Connect CDN):
   - Place custom flash-storage servers (OCAs) directly inside ISP networks (e.g., Comcast, Jio, Airtel) to eliminate transit costs and backbone congestion.
   - Predictive Caching: During off-peak hours (2 AM–6 AM), push popular titles and new releases to OCAs based on regional demand forecasts.

3. ADAPTIVE BITRATE (ABR) & FAILOVER:
   - Video is chunked into 4-second segments at multiple bitrates (480p..4K). If an OCA degrades, the player seamlessly switches to a backup CDN URL on the next 4-second chunk.`,
        interviewDeepDives: [
          { q: 'What happens if a user requests a rare, long-tail movie not cached on the local ISP OCA?', a: 'The Steering Service directs the player to a regional IXP (Internet Exchange Point) Super-OCA tier that holds the full catalog.' },
          { q: 'Why does EVCache replicate writes across AZs instead of using a single cross-AZ cluster?', a: 'Cross-AZ network latency and data transfer costs are high, and losing an AZ shouldn\'t cause a 33% cache miss storm against Cassandra.' }
        ]
      }
    ]
  },

  // =========================================================================
  // 3. STORAGE ENGINES, INDEXING & SEARCH ARCHITECTURE
  // =========================================================================
  {
    id: 'storage-engines-search',
    title: 'Storage Engines, Indexing & Search',
    category: 'Data & Storage',
    shortDesc: 'LSM vs B+Trees, geospatial indexing (H3/QuadTree), and distributed inverted indices.',
    coreIdea: 'Database performance is dictated by disk I/O patterns and index structures. B+Trees optimize for fast point/range reads with in-place updates; LSM-Trees convert random writes into sequential append-only logs (WAL + MemTable + SSTables) for massive write throughput; Inverted and Spatial Indices restructure multidimensional data into fast 1D lookups.',
    mechanics: [
      'B+Tree vs LSM-Tree: B+Trees modify 4KB–16KB pages in-place (great read predictability, slower random writes). LSM-Trees append sequentially to WAL + MemTable and compact immutable SSTables in the background (10x write throughput, occasional compaction latency spikes).',
      'Geospatial Projection: Collapse 2D (lat, lng) coordinates into a 1D space-filling curve (Geohash / S2 / Uber H3). Nearby points share cell IDs or immediate neighbor cells, turning 2D distance scans into O(1) hash lookups.',
      'Inverted Index: Maps each tokenized term to a compressed Posting List of doc_ids. Multi-term queries intersect posting lists and score candidates via BM25 before ML reranking.',
      'Time-Series Compression: Group samples by metric series in 2-hour chunks using Gorilla delta-of-delta timestamps and XOR float encoding (~1.37 bytes/sample).'
    ],
    realWorldExamples: [
      { company: 'Uber', usage: 'H3 Hexagonal Hierarchical Spatial Index for driver matching, surge pricing heatmaps, and ETA aggregation across cities.' },
      { company: 'Yelp & Google Maps', usage: 'QuadTree / S2 Geometry cells + Elasticsearch geo-indexes for read-heavy nearby restaurant/place discovery.' },
      { company: 'Datadog & Prometheus', usage: 'Custom TSDB with Gorilla compression, inverted label indices, and S3 tiered downsampling.' },
      { company: 'Amazon & Airbnb Search', usage: 'Document-partitioned Lucene/OpenSearch clusters with Two-Phase Query-Then-Fetch and L2 neural reranking.' }
    ],
    signals: [
      'Write-heavy telemetry, metrics, or chat logs -> LSM-Tree (Cassandra, RocksDB, ScyllaDB).',
      'Location-based matching, nearby drivers/restaurants -> Geospatial Index (Geohash, QuadTree, Uber H3 / Google S2).',
      'Full-text search, faceted filtering, or ranking -> Distributed Inverted Index (Elasticsearch / Lucene).'
    ],
    advancedNuances: [
      'LSM-Tree Write/Read Amplification: Compaction (Leveled vs Size-Tiered) consumes disk IOPS and causes p99 tail latency spikes. Bloom Filters in RAM prevent unnecessary SSTable disk reads on point lookups.',
      'Geohash Boundary Problem: Two physically adjacent points can have completely different geohash prefixes; always query the target cell + all 8 neighboring cells (or use Uber H3 hexagons for uniform neighbor distances).',
      'Distributed Search Pagination: Deep pagination (FROM 10000 SIZE 20) forces every shard to sort 10,020 docs (O(Shards * Offset)). Always use cursor-based Search After instead.',
      'High-Cardinality Killers: Putting unbounded IDs (like user_id or request_id) as indexed tags in a TSDB explodes inverted index RAM and crashes ingestors.'
    ],
    revisionChecklist: [
      'Know the exact tradeoff: B+Tree (fast reads, random write I/O) vs LSM-Tree (sequential writes, Bloom filters, compaction amplification).',
      'For Geospatial: Pick H3/Geohash in-memory for moving entities (Uber drivers); pick QuadTree/PostGIS for static entities (Yelp businesses).',
      'For Distributed Search: Always describe Document-Partitioned Sharding + Query-Then-Fetch + Hedged Requests for tail latency.',
      'For TSDB: Always mention Gorilla compression, 2-hour immutable chunks, S3 rollups, and High-Cardinality protection.'
    ],
    metrics: [
      { label: 'LSM Writes', value: 'O(1) Sequential' },
      { label: 'B+Tree Read', value: 'O(log_B N) ~3-4 IOs' },
      { label: 'Spatial Lookup', value: 'O(1) Cell + Neighbors' }
    ],
    problems: [
      {
        id: 'se-1',
        title: 'Design a Global Ride-Sharing Location Engine (Uber / H3)',
        difficulty: 'Advanced',
        companyTags: ['Uber', 'Lyft', 'Ola'],
        statement: 'Design the geospatial ingestion and matching backend for 5M active drivers emitting GPS pings every 4 seconds (1.25M writes/sec) and riders querying nearby drivers within 3km.',
        constraints: 'Location freshness < 5s, nearby query p99 < 50ms, handle dense cities (NYC/Bengaluru) vs rural areas.',
        scaleNumbers: '5M Drivers • 1.25M GPS Pings/sec • ~500MB RAM Globally • H3 Res-8 (~0.7km²)',
        coreIdea: 'Driver locations are ephemeral and write-heavy—never write GPS pings to a disk-based B+Tree SQL DB. Partition the globe into Uber H3 Hexagonal Cells and maintain an in-memory Geospatial Index (sharded by City/Region + H3 cell) with TTL expiration.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Ephemeral in-memory state (rebuilt in 4s from pings) vs. zero disk I/O bottleneck',
        solution: `1. SPATIAL INDEXING (Uber H3 Hexagons):
   - Convert (lat, lng) into an H3 Cell ID at Resolution 8 (~0.7 km^2).
   - Hexagons have uniform center-to-center distance to all 6 neighbors (unlike squares/Geohashes where diagonal neighbors are sqrt(2) farther).

2. INGESTION PATH (1.25M pings/sec):
   - Drivers maintain persistent connections/HTTP2 to regional Location Ingestion Gateways.
   - Gateway maps GPS -> H3 Cell ID and updates an in-memory sharded Location Store (Redis Geo / custom Go/C++ Ring) keyed by H3_Cell -> Set{driver_id, timestamp}.
   - If a driver moves from Cell A to Cell B, atomically remove from A and add to B; set 15s TTL to auto-evict offline drivers.

3. MATCHING / DISPATCH PATH:
   - Rider requests ride -> compute rider's H3 cell + k-ring neighbors (k=1 gives 7 cells, k=2 gives 19 cells).
   - Fetch candidate drivers from those cells in parallel, filter by ETA via Routing Engine (OSRM/Valhalla), and lock matched driver via short-lived Dispatch Lease.`,
        interviewDeepDives: [
          { q: 'Why not use a QuadTree for Uber driver locations?', a: 'QuadTrees require frequent tree rebalancing/splits/merges as 5M drivers move every 4 seconds, causing heavy lock contention. Fixed H3 cells make updates O(1) hash-map mutations.' },
          { q: 'What if an in-memory Location Store node crashes?', a: 'No complex disk recovery is needed—simply spin up a replacement node and within 4–8 seconds, incoming driver GPS pings naturally repopulate 100% of live state.' }
        ]
      },
      {
        id: 'se-2',
        title: 'Design a Petabyte-Scale Metrics & Observability Platform',
        difficulty: 'Advanced',
        companyTags: ['Datadog', 'Prometheus', 'Grafana Mimir'],
        statement: 'Design a Prometheus/Datadog-style Time-Series Database (TSDB) ingesting 50M metric data points/sec with real-time alerting and 1-year historical dashboard queries.',
        constraints: 'High write throughput, 10x+ storage compression, sub-second dashboard rendering.',
        scaleNumbers: '50M Points/sec • ~1.37 Bytes/point (Gorilla) • 2h In-Memory Chunks -> S3',
        coreIdea: 'Exploit time-series locality: append-only writes partitioned by time blocks (e.g., 2-hour chunks), Gorilla delta-of-delta + XOR floating-point compression (~1.37 bytes/sample), Inverted Index on label pairs, and tiered downsampling (Rollups) to Object Storage (S3).',
        solutionType: 'architecture',
        complexity: 'Key Pitfall: High-Cardinality labels (e.g., user_id as a tag) explode the inverted index RAM',
        solution: `1. WRITE PATH & STORAGE ENGINE (TSDB):
   - Ingestors receive batched metrics, write to WAL for durability, and buffer in-memory by series_id.
   - Apply Gorilla Compression: timestamps use delta-of-delta encoding; float values use XOR encoding against previous value.
   - Flush immutable 2-hour compressed blocks to local SSD, then asynchronously compact and upload to S3 (Parquet/TSDB blocks).

2. INDEXING & CARDINALITY PROTECTION:
   - Maintain a Lucene-like Inverted Index mapping {service="payments", env="prod"} -> Posting List of series_ids.
   - Enforce strict per-tenant Active Series Limits at ingestion to prevent cardinality explosions from OOMing ingestors.

3. QUERY & DOWNSAMPLING:
   - Background Compactor pre-computes 5m and 1h rollups (min, max, sum, count, t-digest) so 90-day dashboards scan KB instead of TB.
   - Query Gateway scatters queries across recent Ingestors (RAM) + Historical Store Gateways (S3 + local NVMe cache).`,
        interviewDeepDives: [
          { q: 'Why does a 90-day p99 latency dashboard fail if you only store raw 10s averages?', a: 'You cannot average percentiles! Store mergeable sketch structures like DDSketch or HDRHistogram in the 5m/1h rollups so p99 can be accurately aggregated over arbitrary time ranges.' },
          { q: 'How does real-time alerting avoid slowing down dashboard queries?', a: 'Alert Evaluators query the Ingestors\' hot RAM tier directly (last 5–15 mins) on isolated read pools, never touching S3.' }
        ]
      },
      {
        id: 'se-3',
        title: 'Design a Distributed Full-Text Search & Ranking Engine',
        difficulty: 'Hard',
        companyTags: ['Elasticsearch', 'Amazon Search', 'Algolia'],
        statement: 'Design a distributed search engine over 1 Billion documents supporting boolean filters, relevance ranking (BM25 + ML reranking), and near-real-time indexing (< 5s).',
        constraints: 'Search p99 < 150ms, 50k QPS, zero downtime during index rebuilds.',
        scaleNumbers: '1B Docs • 50k QPS • p99 < 150ms • 1s Lucene Segment Refresh',
        coreIdea: 'Use Document-Partitioned Sharding (each shard holds a subset of documents and its own local Inverted Index) with a Two-Phase Scatter-Gather query protocol (Query-Then-Fetch) and multi-stage ranking (L1 BM25 -> L2 ML Reranker).',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Scatter-gather hits all shards (tail-latency amplification) vs. fast NRT indexing',
        solution: `1. PARTITIONING STRATEGY:
   - Document-Partitioned (vs Term-Partitioned): Hash doc_id to shard. Each shard is an independent Lucene instance with immutable segments flushed every 1s (NRT).
   - Replicate each shard across AZs for read throughput and fault tolerance.

2. TWO-PHASE SCATTER-GATHER (Query-Then-Fetch):
   - Phase 1 (Query): Coordinator sends query to all K shards. Each shard intersects posting lists, scores top-N doc_ids using BM25, and returns ONLY (doc_id, score) pairs.
   - Coordinator merges into global Top-100.
   - Phase 2 (Fetch & Rerank): Coordinator fetches full document payloads for only the Top-100 from owning shards, runs ML/Embedding Reranker, and returns Top-20.

3. TAIL-LATENCY MITIGATION:
   - Hedged Requests: If a shard replica doesn't respond within p95 latency (e.g., 30ms), fire a duplicate request to another replica of that shard.`,
        interviewDeepDives: [
          { q: 'Why not use Term-Partitioned sharding (where Shard 1 holds A-M terms)?', a: 'Updating a single document requires touching dozens of shards (distributed write nightmare), and common terms ("the", "iphone") create severe hot shards.' },
          { q: 'How do you handle a zero-downtime index schema change?', a: 'Use Index Aliases: create index_v2, dual-write/backfill from Kafka, verify results, and atomically swap the alias pointer from index_v1 to index_v2.' }
        ]
      },
      {
        id: 'se-4',
        title: 'Design Yelp / Google Maps Nearby Places Search',
        difficulty: 'Hard',
        companyTags: ['Yelp', 'Google Maps', 'Swiggy / Zomato'],
        statement: 'Design a proximity search service for 200M static points of interest (restaurants, ATMs, hotels) supporting variable search radii (500m in Manhattan vs 50km in rural areas) with filters and ratings.',
        constraints: 'Read-heavy (100k QPS), rare updates (100/sec), p99 < 80ms.',
        scaleNumbers: '200M POIs • 100k Read QPS • ~15GB QuadTree Index in RAM',
        coreIdea: 'Unlike moving Uber drivers, POIs are mostly static and highly uneven in density. A QuadTree (or Google S2) dynamically subdivides dense cities into tiny cells while keeping sparse rural areas in large cells—so a single tree traversal adapts to density automatically without guessing grid resolutions.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: QuadTree excels for static uneven density; slower to mutate than H3/Geohash',
        solution: `1. ADAPTIVE SPATIAL INDEX (QuadTree):
   - Recursively split any quadrant containing > 500 POIs into 4 sub-quadrants.
   - Store only (poi_id, lat, lng) in leaf nodes (~24 bytes/POI -> 200M POIs = ~4.8GB RAM, easily fits in a single machine's memory and replicated horizontally across read servers!).

2. QUERY PATH (Variable Radius):
   - Locate leaf node containing user's (lat, lng) in O(log N).
   - If leaf has fewer than K results, traverse sibling/neighbor leaf pointers (doubly linked) until radius or K=50 candidates are collected.
   - Hydrate full business details (name, rating, hours) from Redis/DB and apply category/open-now filters.

3. UPDATES WITHOUT LOCKING:
   - Since business additions/edits are rare, apply them to Postgres and rebuild/patch QuadTree snapshots asynchronously every few minutes (or use copy-on-write leaf updates).`,
        interviewDeepDives: [
          { q: 'Why replicate the entire 5GB QuadTree on every read node instead of sharding it?', a: 'At 5GB, full replication eliminates cross-shard scatter-gather completely! Any read node answers any global query locally in < 2ms.' },
          { q: 'How do you combine geospatial proximity with text search ("best sushi near me")?', a: 'Use Elasticsearch/OpenSearch with geo_point bounding-box pre-filtering combined with inverted-index text matching and a distance-decay ranking score.' }
        ]
      }
    ]
  },

  // =========================================================================
  // 4. EVENT-DRIVEN ARCHITECTURE, CDC & CQRS
  // =========================================================================
  {
    id: 'eda-cdc-cqrs',
    title: 'Event-Driven Architecture, CDC & CQRS',
    category: 'Data & Storage',
    shortDesc: 'Transactional Outbox, Change Data Capture, and decoupling read/write models.',
    coreIdea: 'Decouple write-optimized transactional databases from read-optimized views (Elasticsearch, Redis, Analytics) using immutable event streams. Never dual-write to a DB and Kafka directly (partial failure risk); instead use the Transactional Outbox + Change Data Capture (CDC) to guarantee atomic event publishing.',
    mechanics: [
      'Transactional Outbox: Write both the domain state mutation and the outbound event row inside ONE local ACID transaction, completely eliminating dual-write partial failures.',
      'CDC Relay (Debezium): Tails the database Write-Ahead Log (WAL/binlog) in real time with sub-100ms lag and publishes outbox rows to Kafka keyed by aggregate_id.',
      'CQRS Projection: Independent consumers subscribe to Kafka to build specialized, denormalized Read Models (Elasticsearch for search, Redis for dashboards, ClickHouse for analytics).',
      'Saga Orchestration: Multi-service transactions avoid blocking 2PC by running local transactions sequentially and executing idempotent Compensating Transactions on failure.'
    ],
    realWorldExamples: [
      { company: 'Uber Eats / DoorDash', usage: 'Event-driven order state machine streams order milestones via Kafka to push live updates to Customers, Restaurants, and Drivers independently.' },
      { company: 'Shopify & Amazon', usage: 'CDC + CQRS syncs normalized MySQL/Postgres inventory tables into Elasticsearch catalogs and edge caches.' },
      { company: 'LinkedIn', usage: 'Databus / Brooklin (CDC) + Kafka powers feed materialization, search indexing, and analytics from primary OLTP databases.' },
      { company: 'Airbnb', usage: 'SpinalTap (CDC) streams MySQL mutations to cache invalidators, search indices, and fraud pipelines.' }
    ],
    signals: [
      'Need to keep Search Index (Elasticsearch), Cache, and Primary DB in sync reliably.',
      'Complex read queries (joins, aggregations, full-text search) slowing down OLTP write DB -> CQRS.',
      'Multi-service workflows requiring eventual consistency without distributed 2PC -> Saga Pattern.'
    ],
    advancedNuances: [
      'Dual-Write Anti-Pattern: Writing to Postgres and then calling kafka.send() fails if the app crashes between the two. Always use Transactional Outbox + Debezium CDC.',
      'CQRS Eventual Consistency UX: Users expect to "read their own writes". Mitigate lag with optimistic UI updates, version-token polling, or routing recent-write reads to the primary DB.',
      'Schema Evolution: Enforce backward/forward compatibility with Protobuf/Avro + Schema Registry so consumers never break on producer deployments.',
      'Outbox Table Bloat: Delete or partition-drop outbox rows immediately after WAL capture (or use Postgres pg_logical_emit_message) so the outbox table stays tiny.'
    ],
    revisionChecklist: [
      'Never allow Dual Writes (DB + Kafka) in an interview—immediately introduce Transactional Outbox + Debezium CDC.',
      'Always mention that CDC provides At-Least-Once delivery, so downstream consumers MUST be idempotent (deduplicating via event_id).',
      'In CQRS, explicitly address the "Read-Your-Own-Writes" UX gap during the ~200ms replication lag.',
      'For Sagas, mention Semantic Locks (e.g., PENDING state) to mitigate the lack of ACID Isolation.'
    ],
    metrics: [
      { label: 'Delivery', value: 'At-Least-Once' },
      { label: 'Sync Pattern', value: 'Outbox + CDC' },
      { label: 'Consistency', value: 'Eventual (ms)' }
    ],
    problems: [
      {
        id: 'ed-1',
        title: 'Eliminating Dual-Writes with Transactional Outbox & CDC',
        difficulty: 'Advanced',
        companyTags: ['Shopify', 'Stripe', 'Airbnb'],
        statement: 'Your Order Service updates Postgres and publishes an OrderCreated event to Kafka. Occasionally, orders are saved in Postgres but never published to Kafka (or vice versa), causing ghost orders.',
        constraints: 'Must guarantee 100% consistency between DB state and Kafka events.',
        scaleNumbers: '20k Orders/sec • < 100ms CDC Lag • 0% Ghost Orders',
        coreIdea: 'Insert the domain record (orders) AND the event payload (outbox table) within the SAME local ACID database transaction. A Change Data Capture (CDC) connector (e.g., Debezium) tails the Postgres WAL (Write-Ahead Log) and publishes outbox rows to Kafka reliably.',
        solutionType: 'architecture',
        complexity: 'Guarantee: Atomic DB + Event publish | Overhead: Minimal (WAL tailing avoids DB polling)',
        solution: `1. ATOMIC WRITE (Single DB Transaction):
   BEGIN;
     INSERT INTO orders (id, user_id, total) VALUES (...);
     INSERT INTO outbox (event_id, aggregate_id, type, payload) VALUES (...);
   COMMIT;

2. CDC RELAY (Debezium):
   - Debezium reads Postgres WAL replication slot in real-time (sub-100ms lag).
   - Transforms outbox row into a Kafka message keyed by aggregate_id (preserving per-entity ordering).

3. IDEMPOTENT CONSUMERS:
   - Because CDC guarantees At-Least-Once delivery, downstream consumers deduplicate using event_id (stored in a processed_events table or Redis set with TTL).`,
        interviewDeepDives: [
          { q: 'Why not just run a cron poller that queries SELECT * FROM outbox WHERE sent=false?', a: 'Polling adds continuous read/update IOPS to the primary OLTP DB, increases latency, and creates lock contention; WAL tailing reads sequential disk logs with near-zero DB overhead.' },
          { q: 'What happens if Debezium crashes for 2 hours?', a: 'Postgres retains WAL segments via the Replication Slot—monitor replication slot lag closely so unconsumed WAL doesn\'t fill up the primary disk!' }
        ]
      },
      {
        id: 'ed-2',
        title: 'Design a Global E-Commerce Search & Inventory Sync (CQRS)',
        difficulty: 'Advanced',
        companyTags: ['Amazon', 'Flipkart', 'Shopify'],
        statement: 'Design the architecture for a product catalog with 100M items where merchants update prices/inventory frequently, and shoppers run complex faceted full-text searches at 200k QPS.',
        constraints: 'Search latency < 50ms, price/inventory updates reflected within 2 seconds.',
        scaleNumbers: '100M SKUs • 200k Search QPS • < 2s Sync Lag • ACID Checkout',
        coreIdea: 'Apply CQRS: Keep the Write Model normalized in a sharded OLTP DB (Postgres/MySQL) for ACID inventory updates. Stream mutations via CDC -> Kafka -> Enrichment Workers -> Elasticsearch (Read Model) optimized for inverted-index faceted search.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Eventual consistency (1-2s lag) for 100x faster read queries & independent scaling',
        solution: `1. COMMAND (WRITE) SIDE:
   - Merchant updates hit Catalog/Inventory Service -> Sharded Postgres.
   - Strict ACID transactions prevent overselling inventory.

2. EVENT PIPELINE (CDC + ENRICHMENT):
   - Debezium streams changes from Catalog, Pricing, and Inventory DBs to Kafka topics.
   - Kafka Streams / Flink joins these streams into a denormalized Search Document JSON.

3. QUERY (READ) SIDE:
   - Bulk-index documents into Elasticsearch (sharded by category/product_id).
   - At Checkout time (when exact accuracy matters), bypass Elasticsearch and read live price/stock directly from the Write DB.`,
        interviewDeepDives: [
          { q: 'What if a high-demand item sells out and 500 users still see "In Stock" in Elasticsearch for 1 second?', a: 'Search is an approximate discovery layer; the Checkout Service enforces strong consistency by reserving inventory directly against the OLTP DB.' },
          { q: 'How do you handle a bulk price update of 10M items during Black Friday?', a: 'Batch bulk-indexing into Elasticsearch with a separate low-priority Kafka topic or dynamic pricing lookup at read-time so live inventory sync isn\'t starved.' }
        ]
      },
      {
        id: 'ed-3',
        title: 'Orchestrating Multi-Service Workflows (Saga Pattern)',
        difficulty: 'Hard',
        companyTags: ['Expedia', 'Uber', 'Booking.com'],
        statement: 'Booking a trip requires reserving a Flight, Hotel, and charging a Credit Card across 3 separate microservices. If the Hotel reservation fails after the Flight is booked, how do you maintain consistency without 2PC?',
        constraints: 'Services have separate databases; no distributed XA transactions.',
        scaleNumbers: '3 Microservices • Eventual Consistency • Idempotent Compensations',
        coreIdea: 'Use an Orchestrated Saga: a durable state machine (e.g., Temporal or a dedicated Orchestrator service) executes local transactions sequentially and triggers Compensating Transactions (e.g., CancelFlight) in reverse order if any step fails.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Semantic rollback (compensations) instead of ACID isolation; must handle dirty reads',
        solution: `1. FORWARD EXECUTION (Orchestrator State Machine):
   - Step 1: Reserve Flight (status: PENDING) -> Success.
   - Step 2: Reserve Hotel -> FAILS (No rooms).

2. COMPENSATING ROLLBACK:
   - Orchestrator transitions Saga to COMPENSATING state.
   - Executes CancelFlight (must be idempotent and retried until it succeeds).

3. ISOLATION MITIGATION:
   - Because Sagas lack Isolation (I in ACID), another user could see a "PENDING" reservation.
   - Use "Semantic Locks": mark records as APPROVAL_PENDING until the final pivot transaction (Payment) succeeds, then confirm all reservations.`,
        interviewDeepDives: [
          { q: 'Orchestration vs Choreography: when do you choose which?', a: 'Choreography (pure pub/sub) works for 2–3 simple steps, but becomes an unmaintainable cyclic spaghetti graph at 4+ steps. Always prefer Orchestration for complex business workflows.' },
          { q: 'What if the Compensating Transaction (CancelFlight) itself fails?', a: 'Compensating steps must be retried indefinitely with exponential backoff and routed to a human-intervention DLQ if a non-retryable error occurs.' }
        ]
      },
      {
        id: 'ed-4',
        title: 'Design Uber Eats / DoorDash Real-Time Order Lifecycle',
        difficulty: 'Advanced',
        companyTags: ['Uber Eats', 'DoorDash', 'Swiggy'],
        statement: 'Design the event-driven order management system coordinating Customers, Restaurants, Payment, and Delivery Drivers through 10+ order states with live status tracking.',
        constraints: '50k active orders/min peak, strict valid state transitions, independent fan-out to 3 apps.',
        scaleNumbers: '50k Orders/min • 3 Independent Client Apps • Sub-second State Fan-Out',
        coreIdea: 'Model Order Management as a single authoritative Event-Driven Finite State Machine (FSM) backed by Transactional Outbox + Kafka. Downstream domains (Restaurant Tablet, Driver Dispatch, Customer Push/WS, Billing) subscribe to state-change events independently without coupling to the Order Service.',
        solutionType: 'architecture',
        complexity: 'Key Insight: Strict FSM transition table prevents illegal out-of-order races (e.g., Cancel after PickedUp)',
        solution: `1. AUTHORITATIVE FINITE STATE MACHINE (FSM):
   - States: CREATED -> PAID -> RESTAURANT_ACCEPTED -> PREPARING -> PICKED_UP -> DELIVERED (or CANCELLED).
   - Enforce optimistic concurrency (WHERE order_id=? AND version=? AND state=EXPECTED) so simultaneous "Customer Cancel" and "Restaurant Accept" cannot corrupt state.

2. DECOUPLED EVENT FAN-OUT:
   - Every valid transition publishes an immutable OrderStateChanged event via Outbox + CDC to Kafka (partitioned by order_id for strict ordering).
   - Dispatch Service listens for RESTAURANT_ACCEPTED to begin matching a driver based on prep-time ETA.
   - Billing Service listens for DELIVERED/CANCELLED to settle merchant payouts or issue refunds.

3. LIVE CUSTOMER TRACKING (CQRS):
   - A Read Projection caches current order state in Redis and pushes diffs over WebSocket/SSE to the customer app.`,
        interviewDeepDives: [
          { q: 'What if the Restaurant Tablet goes offline right after an order is placed?', a: 'The Order Service schedules a 3-minute timeout timer; if RESTAURANT_ACCEPTED hasn\'t arrived, the FSM auto-transitions to AUTO_CANCELLED and triggers refund compensation.' },
          { q: 'How do you handle a Driver GPS stream alongside Order State?', a: 'Keep high-frequency GPS pings (every 4s) on a separate ephemeral Location Stream; only join driver coordinates onto the customer\'s order view during PICKED_UP -> DELIVERED.' }
        ]
      }
    ]
  },

  // =========================================================================
  // 5. RATE LIMITING, LOAD SHEDDING & BACKPRESSURE
  // =========================================================================
  {
    id: 'rate-limiting',
    title: 'Rate Limiting, Load Shedding & Backpressure',
    category: 'Resilience & Scale',
    shortDesc: 'Protecting distributed systems from overload, retry storms, and cascading failures.',
    coreIdea: 'Rate Limiting enforces fairness/quotas per tenant at the edge (Token Bucket / Sliding Window). Load Shedding protects a service\'s own survival by dropping low-priority work when saturation hits (LIFO queues, CoDel). Backpressure propagates slowness upstream so producers slow down instead of OOMing queues.',
    mechanics: [
      'Two-Tier Edge Rate Limiting: Edge gateways enforce local in-memory Token Buckets for < 1ms latency and asynchronously lease token batches from regional Redis using atomic Lua scripts.',
      'Priority Load Shedding: Tag every request with criticality (P0 Checkout, P1 Browse, P2 Recommendations). Under saturation, shed P2/P1 first using Adaptive Concurrency Limits (AIMD / Little\'s Law).',
      'LIFO + CoDel Queuing: Under overload, FIFO queues starve every request until it times out. Switching to LIFO + Controlled Delay (CoDel) processes fresh requests immediately and drops stale ones fast.',
      'Client Defenses: Combine Exponential Backoff + Full Jitter, Retry Budgets (cap retries at 10%), Circuit Breakers, and Deadline Propagation across gRPC hops.'
    ],
    realWorldExamples: [
      { company: 'Stripe', usage: '4 distinct rate limiters (Request Rate, Concurrent Requests, Fleet Usage Load Shedder, Worker Utilization) backed by Redis Lua.' },
      { company: 'Netflix', usage: 'Adaptive Concurrency Limits (AIMD / Vegas) inspired by TCP congestion control to dynamically cap in-flight requests without manual thresholds.' },
      { company: 'Cloudflare', usage: 'Globally distributed edge rate limiting with local sliding window counters and gossip/sync across 300+ PoPs.' },
      { company: 'Ticketmaster', usage: 'Virtual Waiting Room (Edge Queue-it) shapes 10M-user Taylor Swift flash-sale spikes into a controlled trickle.' }
    ],
    signals: [
      'API Gateway quota enforcement, DDoS protection, or multi-tenant noisy-neighbor isolation.',
      'Retry storms amplifying partial outages into total system meltdowns.',
      'Downstream database saturation causing thread-pool exhaustion upstream.'
    ],
    advancedNuances: [
      'Redis Race Conditions: Never do GET -> check -> INCR in separate round-trips. Use a single atomic Redis Lua script.',
      'Global vs Local Rate Limiting: Strict global sync on every request adds latency. A practical approach: allocate local token batches (e.g., 50 tokens) to edge nodes and sync asynchronously (eventually consistent, sub-ms overhead).',
      'Retry Budgets + Exponential Backoff with Full Jitter: Cap retries to <= 10% of total traffic to prevent retry storms.',
      'Goodput Collapse: Without load shedding, a saturated server spends 100% of CPU processing requests whose clients already timed out (0% goodput).'
    ],
    revisionChecklist: [
      'Distinguish Rate Limiting (fairness per tenant at edge) vs Load Shedding (self-preservation of service under saturation) vs Backpressure (slowing producers).',
      'Always specify Atomic Redis Lua scripts + Local Token Batching/Leasing to scale to 10M+ RPS.',
      'Mention Priority Tiers (P0/P1/P2), LIFO+CoDel queues, Retry Budgets (<= 10%), and Deadline Propagation.',
      'Explicitly state the Fail-Open vs Fail-Closed policy if the Redis rate-limit store goes down.'
    ],
    metrics: [
      { label: 'Token Bucket', value: 'Allows Bursts' },
      { label: 'Sliding Log', value: 'Exact / High RAM' },
      { label: 'Queue Policy', value: 'LIFO + CoDel' }
    ],
    problems: [
      {
        id: 'rl-1',
        title: 'Design a Distributed Rate Limiter (10M+ RPS)',
        difficulty: 'Advanced',
        companyTags: ['Stripe', 'Cloudflare', 'AWS API Gateway'],
        statement: 'Design a globally distributed API rate limiter supporting per-user and per-API-key quotas across multiple regions with < 2ms added latency.',
        constraints: '10M RPS globally, fail-open on Redis outage, minimal cross-region chatter.',
        scaleNumbers: '10M RPS • < 2ms p99 Overhead • Local Batch Lease (100 tokens) • Fail-Open',
        coreIdea: 'Use a Hybrid Two-Tier architecture: Edge API Gateways enforce local Token Buckets in-memory for sub-millisecond decisions, while periodically syncing deltas (or leasing token batches) with a regional Redis cluster using atomic Lua scripts.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Slight quota overshoot (~1-2% during bursts) for 100x lower latency & Redis load',
        solution: `1. ALGORITHM: Token Bucket (supports bursts) or Sliding Window Counter (low memory, smooths boundary spikes).

2. ATOMIC REDIS LUA SCRIPT (Regional Store):
   - Single round-trip evaluates: refill = (now - last_ts) * rate; tokens = min(cap, tokens + refill).
   - If tokens >= cost: decrement and return ALLOW; else return DENY + Retry-After header.

3. SCALING TO 10M RPS (Local Batching / Leasing):
   - Instead of hitting Redis on every request, each Envoy/Gateway instance requests a batch (e.g., 100 tokens) or syncs local counters to Redis every 100ms.
   - Sticky routing (consistent hash by user_id) keeps a user on the same gateway node, making local limits nearly exact.

4. FAILURE MODE:
   - Fail-open by default if Redis is unreachable (fall back to conservative local per-node limits) so a Redis blip doesn't cause a total API outage.`,
        interviewDeepDives: [
          { q: 'Why does Fixed Window Counter fail at window boundaries?', a: 'A user can send 100 requests at 00:59 and 100 requests at 01:01—bursting 2x the limit in 2 seconds. Sliding Window Counter fixes this with a weighted average of current + previous window.' },
          { q: 'When should a rate limiter Fail-Closed instead of Fail-Open?', a: 'For security-critical endpoints (login brute-force protection, SMS OTP sending, expensive AI inference billing) where abuse costs real money.' }
        ]
      },
      {
        id: 'rl-2',
        title: 'Preventing Cascading Failures & Retry Storms',
        difficulty: 'Advanced',
        companyTags: ['Netflix', 'Amazon', 'Google SRE'],
        statement: 'A downstream payment service slows down from 50ms to 2s. Upstream callers time out and retry, causing 5x traffic and crashing the entire microservices mesh. How do you architect resilience?',
        constraints: 'Must recover automatically once downstream stabilizes.',
        scaleNumbers: 'Retry Budget <= 10% • Full Jitter Backoff • P0/P1/P2 Priority Shedding',
        coreIdea: 'Combine four layers of defense: (1) Adaptive Concurrency Limits (Little\'s Law / AIMD) at the server, (2) Priority-based Load Shedding with LIFO queues, (3) Circuit Breakers + Retry Budgets at the client, and (4) Deadline Propagation.',
        solutionType: 'architecture',
        complexity: 'Key Insight: Fail fast on stale requests; never process work whose caller already timed out',
        solution: `1. CLIENT-SIDE DEFENSES:
   - Exponential Backoff + Full Jitter (prevents synchronized thundering herds).
   - Retry Budgets: Allow retries only if retry_rate < 10% of total requests.
   - Circuit Breaker: Trip open when error rate > threshold; probe with half-open state.

2. SERVER-SIDE LOAD SHEDDING:
   - Priority Tiers: Tag requests (e.g., P0: Checkout, P1: Cart, P2: Recommendations). Shed P2/P1 first when CPU/queue latency crosses threshold.
   - LIFO Queue + CoDel (Controlled Delay): Under overload, drop oldest queued requests first because their callers have likely already timed out.

3. DEADLINE PROPAGATION:
   - Pass remaining gRPC/HTTP timeout budget in headers across hops. If remaining budget <= 0, abort immediately before touching the DB.`,
        interviewDeepDives: [
          { q: 'Why does a LIFO queue beat FIFO during overload?', a: 'In FIFO under overload, EVERY request waits in queue longer than the client timeout, resulting in 0% useful work. LIFO serves the newest requests immediately (100% chance client is still waiting) and drops expired old ones.' },
          { q: 'Why do retries at multiple microservice layers cause exponential amplification?', a: '3 retries at Layer A x 3 retries at Layer B x 3 retries at Layer C = 27x load! Only retry at the outermost layer (or use strict Retry Budgets).' }
        ]
      },
      {
        id: 'rl-3',
        title: 'Backpressure in a High-Throughput Streaming Pipeline',
        difficulty: 'Hard',
        companyTags: ['LinkedIn', 'Uber', 'Confluent'],
        statement: 'Producers emit 500k events/sec into a processing pipeline, but downstream Elasticsearch sinks periodically pause for GC/compaction. Prevent OOM crashes and data loss.',
        constraints: 'Zero data loss, bounded memory usage.',
        scaleNumbers: '500k Events/sec • Bounded Disk Buffer (Kafka) • Zero Heap OOMs',
        coreIdea: 'Decouple producers and consumers with a durable, bounded log (Kafka) for shock absorption, and use pull-based consumption (reactive streams / credit-based flow control) so consumers only fetch what they can commit.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Increased end-to-end lag during spikes vs. guaranteed stability & zero OOMs',
        solution: `1. DURABLE BUFFERING (Kafka):
   - Absorbs bursty spikes on disk (append-only log) rather than heap memory.
   - Partition by entity key to scale consumer parallelism horizontally.

2. PULL-BASED FLOW CONTROL:
   - Consumers pull batches (max.poll.records) only when downstream sink acknowledges the previous batch.
   - Never commit Kafka offsets until the sink write is durably persisted.

3. BOUNDED INTERNAL QUEUES & PAUSE/RESUME:
   - If downstream sink latency spikes, consumer pauses partition fetching (consumer.pause()) while still sending heartbeats so it isn't kicked out of the consumer group.
   - Apply Dead Letter Queue (DLQ) for poison-pill records so one bad event never blocks a partition.`,
        interviewDeepDives: [
          { q: 'What happens if a consumer pauses too long and stops calling poll()?', a: 'Kafka assumes the consumer is dead after max.poll.interval.ms and triggers a costly Consumer Group Rebalance! Calling consumer.pause() lets you keep calling poll() for heartbeats without fetching new records.' },
          { q: 'How do you handle a single malformed "poison-pill" event?', a: 'Catch deserialization/schema errors, route the record with metadata to a Dead Letter Queue (DLQ), and advance the offset so the partition never stalls.' }
        ]
      },
      {
        id: 'rl-4',
        title: 'Design Ticketmaster Virtual Waiting Room & Flash-Sale Shaping',
        difficulty: 'Advanced',
        companyTags: ['Ticketmaster', 'BookMyShow', 'Nike SNKRS'],
        statement: '10 Million fans hit "Buy Tickets" at 10:00:00 AM for a 50,000-seat stadium concert. Protect the downstream seat-booking and payment databases from instant collapse.',
        constraints: 'Fair FIFO admission, zero bot scalping, backend DB capped at 5k TPS.',
        scaleNumbers: '10M Concurrent Users -> Edge Waiting Room -> 5k TPS Drip to Checkout',
        coreIdea: 'Never let 10M users hit your origin servers. Terminate traffic at a CDN Edge Virtual Waiting Room (Cloudflare Workers / Edge Queue) that assigns signed, FIFO Queue Position Tokens and drips only 5,000 verified users/sec into the Origin Checkout stack.',
        solutionType: 'architecture',
        complexity: 'Key Insight: Turn 10M dynamic DB reads into static CDN polling + signed cryptographic admission passes',
        solution: `1. EDGE TERMINATION & BOT DEFENSE:
   - Serve the Waiting Room page 100% from CDN Edge. Require login + Proof-of-Work / CAPTCHA before issuing a Queue Token.

2. SCALABLE QUEUE POSITION POLLING:
   - Each user receives a signed token containing their queue_number (e.g., #142,800).
   - A tiny backend controller updates a single static JSON file on CDN every 5 seconds: {"now_serving": 50000}. 10M browsers poll this CDN file with ZERO origin database hits.

3. CONTROLLED DRIP ADMISSION:
   - When a user's queue_number <= now_serving, the Edge exchanges their Queue Token for a short-lived (10-minute) Admission JWT signed with RS256.
   - Origin Checkout Gateways reject any request lacking a valid Admission JWT, guaranteeing origin load never exceeds 5,000 TPS.`,
        interviewDeepDives: [
          { q: 'How do you prevent scalpers from sharing Admission JWTs or bypassing the waiting room?', a: 'Bind the Admission JWT cryptographically to the authenticated user_id + session fingerprint and enforce single-use checkout redemption.' },
          { q: 'What if users inside Checkout abandon their carts?', a: 'Monitor active Checkout concurrency (not just admission rate); the Admission Controller dynamically speeds up now_serving whenever active checkout slots free up.' }
        ]
      }
    ]
  },

  // =========================================================================
  // 6. MULTI-REGION ACTIVE-ACTIVE & DISASTER RECOVERY
  // =========================================================================
  {
    id: 'multi-region-dr',
    title: 'Multi-Region Active-Active & DR',
    category: 'Resilience & Scale',
    shortDesc: 'Global low-latency routing, cell-based blast radius isolation, and conflict resolution.',
    coreIdea: 'Surviving a full cloud region outage requires running independent regional stacks with GeoDNS/Anycast routing, asynchronous or quorum-based cross-region replication, and strict Blast Radius Isolation (Cell-Based Architecture). The core tension is Speed of Light latency vs. Strong Consistency.',
    mechanics: [
      'Global Routing: Anycast BGP or Latency-Based GeoDNS steers users to the nearest healthy region; health checks drain unhealthy regions automatically.',
      'Data Topology Choice: Choose between Home-Region Pinning (strong consistency per user, cross-region write only when traveling), Active-Active Async (low latency, needs CRDT/conflict resolution), or Global Consensus (Spanner/CockroachDB, ~100ms write RTT).',
      'Cell-Based Blast Radius Isolation: Stamp out fixed-size, shared-nothing Cells (each handling e.g., 1% of tenants) behind a thin, statically stable Cell Router.',
      'Control Plane vs Data Plane Split: Design the Data Plane to keep serving cached routing/config even if the global Control Plane is completely down.'
    ],
    realWorldExamples: [
      { company: 'AWS (Route 53 / S3 / DynamoDB)', usage: 'Pioneered Cell-Based Architecture and Static Stability so control-plane outages never impact data-plane availability.' },
      { company: 'Netflix', usage: 'Active-Active across 3 AWS regions (US-East, US-West, EU-West) tested continuously via Chaos Kong full-region evacuation drills.' },
      { company: 'Slack & DoorDash', usage: 'Cell-based regional/tenant sharding so a bad deployment or noisy enterprise tenant impacts only one cell.' },
      { company: 'Google Spanner', usage: 'TrueTime atomic clocks + Paxos groups deliver globally consistent external serializability across continents.' }
    ],
    signals: [
      '99.999% ("five nines") availability SLA requiring resilience against full-region outages.',
      'Global user base needing < 100ms latency in US, EU, and APAC simultaneously.',
      'Strict Data Residency laws (GDPR, RBI) mandating PII stays within regional borders.'
    ],
    advancedNuances: [
      'Control Plane vs Data Plane Separation: Keep the Data Plane statically stable so it continues serving traffic even if the Control Plane (deployments, config pushes) suffers a global outage.',
      'Failover Thundering Herd: If US-East dies and shifts 100% of traffic to US-West, US-West will collapse unless pre-provisioned with N+1 headroom and automated load shedding.',
      'Conflict Resolution: Avoid blind Last-Write-Wins (LWW) with wall clocks due to NTP skew; prefer Home-Region Pinning (user writes route to their home region) or CRDTs.',
      'DNS TTL Trap: ISPs ignore tiny DNS TTLs; use Anycast + L7 Edge Proxies (Cloudflare/Global Accelerator) for sub-minute failover instead of relying purely on DNS.'
    ],
    revisionChecklist: [
      'Quote Speed of Light physics: US-East <-> EU-West RTT is ~80-100ms, making synchronous cross-region writes expensive.',
      'Propose Home-Region Pinning for strongly consistent user writes + local read replicas for < 10ms reads.',
      'Always mention Cell-Based Architecture + Static Stability for blast-radius containment.',
      'Address Failover Headroom (N+1 capacity) and Chaos testing (Chaos Kong) so failover actually works under fire.'
    ],
    metrics: [
      { label: 'US <-> EU RTT', value: '~80–100 ms' },
      { label: 'RTO / RPO', value: '< 1m / ~0s' },
      { label: 'Isolation', value: 'Cell-Based' }
    ],
    problems: [
      {
        id: 'mr-1',
        title: 'Design a Multi-Region Active-Active User & Auth System',
        difficulty: 'Advanced',
        companyTags: ['Auth0 / Okta', 'Google', 'Meta'],
        statement: 'Design a global authentication and user-profile system serving 1B users across US, EU, and APAC with < 50ms read latency and automatic regional failover.',
        constraints: 'Must survive full AWS region loss; password changes/token revocations must propagate quickly.',
        scaleNumbers: '1B Users • < 50ms Auth Check • 15m RS256 JWT • Home-Region Pinning',
        coreIdea: 'Use Home-Region Pinning for strongly consistent writes (e.g., password/email changes) paired with Active-Active local read replicas for reads. For token verification, use short-lived asymmetrically signed JWTs (RS256) verified locally at the edge + a globally replicated Revocation Bloom Filter / Redis list.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Cross-region write RTT only when a traveling user mutates profile; local reads everywhere',
        solution: `1. GLOBAL TRAFFIC ROUTING:
   - Anycast / GeoDNS routes users to the nearest healthy regional PoP.
   - Regional Edge verifies JWT signature locally using cached JWKS public keys (0ms DB calls).

2. DATA TOPOLOGY (Home-Region Pinning):
   - Every user is assigned a Home Region (e.g., EU-West) stored in a lightweight Global Routing Directory (replicated via Spanner/DynamoDB Global Tables).
   - Reads hit local regional read replicas (< 10ms).
   - Writes (password reset, MFA change) proxy to the user's Home Region to prevent split-brain concurrent updates.

3. REGIONAL FAILOVER & REVOCATION:
   - If EU-West fails, health checks flip DNS and promote the warm standby replica in EU-Central to primary for EU users.
   - Compromised sessions are revoked via a compact global Revocation Stream (Kafka MirrorMaker -> regional Redis) with TTL = JWT expiry (15m).`,
        interviewDeepDives: [
          { q: 'Why use RS256 (asymmetric) instead of HS256 (symmetric) for global JWTs?', a: 'With RS256, only the Auth Service holds the Private Key to sign tokens, while every regional edge/microservice verifies locally using the Public Key (JWKS) with zero shared-secret blast radius.' },
          { q: 'What happens if an EU user travels to Tokyo?', a: 'Reads are still fast via APAC read replicas; only infrequent profile/password mutations pay the ~200ms RTT back to their EU Home Region.' }
        ]
      },
      {
        id: 'mr-2',
        title: 'Cell-Based Architecture for Blast Radius Isolation',
        difficulty: 'Advanced',
        companyTags: ['AWS', 'Slack', 'DoorDash'],
        statement: 'A bad config push or poison-pill tenant recently brought down your entire global SaaS platform. Re-architect the system so any failure impacts at most 1% of customers.',
        constraints: 'Independent scaling, zero shared mutable state between cells, seamless tenant migration.',
        scaleNumbers: '100 Cells • 1% Max Blast Radius • Shared-Nothing Stack per Cell',
        coreIdea: 'Partition the fleet into self-contained, fixed-size Cells (each with its own compute, cache, queue, and DB shard). Place an ultra-thin, statically stable Cell Router at the edge that maps tenant_id -> cell_id with zero complex business logic.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Higher operational/deployment orchestration overhead vs. mathematically bounded blast radius',
        solution: `1. CELL BOUNDARY (Shared-Nothing):
   - Each Cell is a complete mini-deployment sized for a fixed max load (e.g., 50k RPS or 1,000 tenants).
   - No cross-cell database calls, no shared Redis clusters, no shared Kafka brokers.

2. THIN CELL ROUTER (Static Stability):
   - Stateless L7 proxy (Envoy) reads tenant_id from header/JWT and looks up cell_id in an immutable, locally cached mapping table.
   - Even if the Control Plane DB goes down, routers keep routing existing tenants using cached maps.

3. CANARY & WAVE DEPLOYMENTS:
   - Deploy code/config changes to Cell 0 (Canary) -> 1% of Cells -> 10% -> 100%.
   - Automated rollback halts progression on error spike, containing blast radius to < 1% of tenants.`,
        interviewDeepDives: [
          { q: 'What if a single huge enterprise tenant outgrows a Cell?', a: 'Give mega-tenants a Dedicated Cell (single-tenant cell) or split them across sub-cells by workspace_id; migrate them using the live WAL-tailing migration pattern.' },
          { q: 'Why must the Cell Router be "ultra-thin"?', a: 'The Cell Router is the one remaining shared component across all cells. Keeping it free of complex business logic and DB calls makes it nearly impossible to break.' }
        ]
      },
      {
        id: 'mr-3',
        title: 'Cross-Region Data Residency & Compliance Routing',
        difficulty: 'Hard',
        companyTags: ['Slack', 'Salesforce', 'Stripe'],
        statement: 'Enterprise customers require that EU user PII never leaves EU datacenters and Indian financial data stays in India, while still allowing global collaboration (e.g., US and EU users in the same Slack workspace).',
        constraints: 'Strict legal compliance for PII at rest and in logs/backups; low latency for cross-region teams.',
        scaleNumbers: 'Regional PII Vaults • Opaque Global UUIDs • Zero Cross-Border PII Disk Writes',
        coreIdea: 'Separate Global Non-PII Metadata (opaque UUIDs, routing tables) from Regional PII Vaults (names, emails, message bodies). Resolve PII via regional tokenization/hydration at the edge.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Extra hydration hop for cross-region collaborators vs. strict regulatory compliance',
        solution: `1. DATA CLASSIFICATION & TOKENIZATION:
   - Assign every user/workspace a Data Residency Region (DRR).
   - Store actual PII exclusively in the Regional PII Vault; reference users globally ONLY by opaque UUIDs.

2. REGIONAL STORAGE & LOGGING ISOLATION:
   - Databases, S3 buckets, Kafka clusters, and Observability logs (Datadog/Splunk) are strictly pinned per jurisdiction—never ship raw PII logs to a central US cluster.

3. CROSS-REGION COLLABORATION:
   - When a US user views a message authored in an EU-pinned workspace, the US edge proxies the read to the EU cell over mTLS, renders in-memory without caching PII on US disks, and streams to the client.`,
        interviewDeepDives: [
          { q: 'Where do teams most commonly leak PII across borders by accident?', a: 'Observability logs, error stack traces (Sentry), analytics data lakes, and automated DB backups! All four must be pinned per jurisdiction.' },
          { q: 'How does global search work across an EU-pinned workspace?', a: 'The Elasticsearch index for that workspace lives inside the EU region; search queries from US collaborators proxy to the EU search cluster.' }
        ]
      },
      {
        id: 'mr-4',
        title: 'Design Netflix Multi-Region Active-Active Failover (Chaos Kong)',
        difficulty: 'Advanced',
        companyTags: ['Netflix', 'Spotify', 'Cloudflare'],
        statement: 'US-East experiences a complete AWS outage affecting 33% of Netflix\'s global traffic. Design the failover architecture to evacuate 100% of US-East traffic to US-West and EU-West in under 7 minutes with zero playback interruption.',
        constraints: 'RTO < 7 mins, zero data loss of viewing bookmarks, prevent secondary region overload.',
        scaleNumbers: '3 Active Regions • Async Cassandra Multi-Region • < 7m Full Evacuation',
        coreIdea: 'Run Active-Active across 3 regions with asynchronous Cassandra/EVCache replication and pre-allocated N+1 failover capacity. Use an L7 Edge Proxy (Zuul) to instantly re-route misdirected traffic (bypassing slow ISP DNS caching) while gracefully shedding non-essential features (e.g., personalized recs -> static trending fallback).',
        solutionType: 'architecture',
        complexity: 'Key Insight: DNS failover is too slow alone; combine GeoDNS + L7 Zuul Proxying + Graceful Degradation',
        solution: `1. ASYNC MULTI-REGION DATA (Cassandra):
   - Every user playback bookmark/resume point writes locally with LOCAL_QUORUM (< 5ms) and replicates asynchronously to the other 2 regions (< 1s lag).
   - Conflict resolution uses Last-Write-Wins / max(playback_position) per title.

2. FAST EVACUATION (Bypassing DNS Lag):
   - Flip GeoDNS weights away from US-East immediately.
   - Because ISPs cache DNS for minutes/hours, healthy Edge Proxies (Zuul) intercept lingering US-East traffic and transparently proxy it over dedicated backbone links to US-West.

3. SURVIVING THE SURGE (Graceful Degradation):
   - Maintain pre-warmed autoscaling headroom in surviving regions.
   - Automatically shed P2 compute (live ML ranking, A/B logging) to protect P0 (Auth + Video Playback Start).
   - Validate continuously via "Chaos Kong" — intentionally evacuating a live production region every few weeks.`,
        interviewDeepDives: [
          { q: 'What happens to a user already mid-movie when US-East dies?', a: 'Nothing! Their player already holds the Open Connect CDN video URLs and buffers 60+ seconds of video; only the next control-plane bookmark ping routes to US-West.' },
          { q: 'Why run Chaos Kong in production instead of staging?', a: 'Staging never replicates true production scale, DNS caching behavior, or hidden cross-region service dependencies.' }
        ]
      }
    ]
  },

  // =========================================================================
  // 7. HIGH-THROUGHPUT INGESTION & STREAM PROCESSING
  // =========================================================================
  {
    id: 'stream-processing',
    title: 'Ingestion & Stream Processing',
    category: 'Resilience & Scale',
    shortDesc: 'Partitioned logs, event-time watermarks, windowed aggregations, and Kappa architecture.',
    coreIdea: 'Treat unbounded data as a continuous, replayable append-only log (Kafka/Pulsar) and compute stateful aggregations in real time (Flink/Kafka Streams). Handle out-of-order and late-arriving mobile events using Event-Time Watermarks rather than fragile server processing time.',
    mechanics: [
      'Event Time vs Processing Time: Always aggregate by the timestamp embedded in the event (Event Time). Track progress with Watermarks ("no more events older than T expected") + Allowed Lateness + Side Outputs for stragglers.',
      'Distributed Checkpointing (Chandy-Lamport): Flink injects lightweight barrier markers into the stream; operators asynchronously snapshot embedded RocksDB state to S3 for exact recovery without stopping processing.',
      'Two-Stage Salted Aggregation: When one hot key (e.g., viral video/ad) gets 40% of events, salt keys (key, rand%16) in Stage 1 to pre-aggregate in parallel, then merge by key in Stage 2.',
      'Kappa vs Lambda Architecture: Prefer Kappa (single Flink streaming codebase replaying Kafka/S3 for backfills) unless financial auditing mandates a separate nightly batch reconciliation.'
    ],
    realWorldExamples: [
      { company: 'Google Ads & Meta Ads', usage: 'Real-time click/impression deduplication and windowed billing pipelines with strict financial reconciliation.' },
      { company: 'Stripe Radar & Visa', usage: 'Flink streaming velocity features into an Online Feature Store (Redis/Aerospike) for < 100ms checkout fraud scoring.' },
      { company: 'YouTube & TikTok', usage: 'Real-time view counters and trending video detection using Flink + probabilistic sketches (Count-Min Sketch / HyperLogLog).' },
      { company: 'Uber', usage: 'Apache Flink + Pinot powers real-time surge pricing heatmaps and live marketplace supply/demand metrics.' }
    ],
    signals: [
      'Real-time ad click billing, live leaderboards, or IoT telemetry aggregation.',
      'Sub-second fraud detection or anomaly scoring over sliding time windows.',
      'Need to reprocess historical events after fixing a bug without maintaining separate batch + stream codebases (Kappa Architecture).'
    ],
    advancedNuances: [
      'Event Time vs Processing Time: Mobile clients go offline in tunnels and flush events 10 minutes late. Always window by Event Time with Watermarks + Allowed Lateness + Side Outputs for very late events.',
      'Flink Checkpointing (Chandy-Lamport): Distributed snapshots inject barrier markers into the stream to checkpoint RocksDB operator state to S3 without stopping the world.',
      'Skewed Keys in Window Aggregations: If one ad_id gets 50% of clicks, a single Flink task OOMs. Solve with Two-Stage (Local Pre-Aggregation + Global Merge) salted keys.',
      'Probabilistic Sketches: For approximate distinct counts (unique viewers) or top-K heavy hitters at 10M events/sec, HyperLogLog (12KB/key) and Count-Min Sketch save 99% RAM over exact HashSets.'
    ],
    revisionChecklist: [
      'Always distinguish Event Time vs Processing Time and explain Watermarks + Late-Data Side Outputs.',
      'Mention Two-Stage Salted Aggregation to eliminate hot-key skew in Flink/Spark windows.',
      'Explain how Flink achieves fault-tolerant stateful processing via Embedded RocksDB + Chandy-Lamport S3 Checkpoints.',
      'For financial accuracy (Ad Billing), pair real-time streaming (< 10s dashboard) with raw S3 archival + Batch Audit Reconciliation.'
    ],
    metrics: [
      { label: 'State Store', value: 'Embedded RocksDB' },
      { label: 'Time Model', value: 'Event-Time Watermark' },
      { label: 'Recovery', value: 'Async Checkpoints' }
    ],
    problems: [
      {
        id: 'sp-1',
        title: 'Design a Real-Time Ad Click Aggregation & Billing Pipeline',
        difficulty: 'Advanced',
        companyTags: ['Google Ads', 'Meta Ads', 'Amazon Ads'],
        statement: 'Design a system ingesting 2M ad clicks/sec that powers real-time advertiser dashboards (< 10s lag) and auditable, exact financial billing.',
        constraints: 'Zero double-billing on retries, handle late-arriving mobile clicks up to 1 hour, survive worker crashes.',
        scaleNumbers: '2M Clicks/sec • < 10s Dashboard Lag • 24h Dedup State • Exact Billing Audit',
        coreIdea: 'Use a partitioned Kafka ingestion log feeding Apache Flink for stateful 1-minute Event-Time tumbling windows with RocksDB state + Chandy-Lamport checkpoints, paired with click_id deduplication and a daily immutable Reconciliation Batch job for financial auditing.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Speed (10s Flink stream) + Accuracy (hourly/daily audit reconciliation over raw S3 log)',
        solution: `1. INGESTION & DEDUPLICATION:
   - Edge Collectors validate signed ad_click_id (prevents click-spoofing) and append raw events to Kafka (partitioned by ad_id) + archive raw Parquet to S3.
   - Flink deduplicates click_ids within a 24h TTL state window (RocksDB).

2. TWO-STAGE WINDOW AGGREGATION (Hot-Key Defense):
   - Stage 1: Salt key as (ad_id, hash(click_id) % 16) to compute partial 1-minute counts in parallel.
   - Stage 2: Re-key by ad_id to sum the 16 partials -> eliminates single-task hot-spots on viral ads.

3. LATE DATA & EXACTLY-ONCE SINK:
   - Event-Time Watermarks allow 5 minutes of lateness; clicks arriving later route to a Late-Data Side Output that emits correction deltas.
   - Commit aggregated counts to OLAP DB (ClickHouse/Pinot) using idempotent upserts keyed by (ad_id, window_start).`,
        interviewDeepDives: [
          { q: 'How do you prevent malicious bots from fabricating fake click_ids?', a: 'When the Ad Server renders an impression, it signs (ad_id, impression_id, user_hash, expiry) with an HMAC key; the Edge Collector rejects clicks with invalid/expired signatures.' },
          { q: 'Why keep a daily Spark Reconciliation job if Flink already supports Exactly-Once?', a: 'Financial compliance requires auditability against immutable raw logs and catches late mobile clicks arriving hours after Flink\'s allowed-lateness window closed.' }
        ]
      },
      {
        id: 'sp-2',
        title: 'Design a Real-Time Fraud Detection & Scoring Engine',
        difficulty: 'Advanced',
        companyTags: ['Stripe Radar', 'Visa', 'Razorpay'],
        statement: 'Score every credit card transaction in < 100ms using both real-time velocity features (e.g., "distinct countries in last 10 mins") and ML models.',
        constraints: '50k TPS peak, p99 < 100ms end-to-end, fail-safe fallback if ML service degrades.',
        scaleNumbers: '50k TPS • p99 < 100ms Budget (5ms Feature + 20ms ML) • Shadow Mode',
        coreIdea: 'Decouple Streaming Feature Computation (Flink continuously updating sliding-window counters into a low-latency Online Feature Store like Redis/DynamoDB) from Synchronous Online Inference (stateless Scoring Service reading precomputed features + running ONNX/XGBoost model).',
        solutionType: 'architecture',
        complexity: 'Key Insight: Never compute sliding-window aggregations synchronously on the checkout critical path',
        solution: `1. ASYNC FEATURE PIPELINE (Flink -> Online Feature Store):
   - Every transaction event streams into Kafka -> Flink computes rolling velocity features (tx_count_5m, sum_1h, distinct_merchants_24h) and writes to Redis/Aerospike.

2. SYNC SCORING CRITICAL PATH (< 100ms):
   - Checkout calls Fraud Service -> parallel multi-get of user/card/device features from Online Feature Store (~5ms).
   - Evaluates fast deterministic Rules Engine (blocklists, impossible travel) (~2ms).
   - Invokes ML Model Server (gRPC, ~20ms) to produce risk score 0..100 -> ALLOW / STEP_UP_3DS / DECLINE.

3. SHADOW MODE & FALLBACK:
   - New ML models run in Shadow Mode (async scoring logged to Kafka) to measure precision/recall before taking live decisions.
   - If ML Model Server times out (> 50ms), degrade gracefully to deterministic Rules Engine.`,
        interviewDeepDives: [
          { q: 'What is Training-Serving Skew and how do you prevent it?', a: 'When offline Python training computes features differently than online Java/Flink serving. Prevent it by defining features once in a unified Feature Store (e.g., Feast/Tecton) and logging online feature snapshots for training.' },
          { q: 'How do you handle a sudden card-testing attack (10k tiny $1 charges in 10 seconds)?', a: 'Maintain an ultra-fast synchronous Redis counter for the last 60s velocity on the critical path alongside Flink\'s broader historical windows.' }
        ]
      },
      {
        id: 'sp-3',
        title: 'Design a Distributed Web Crawler & Content Pipeline',
        difficulty: 'Hard',
        companyTags: ['Googlebot', 'Perplexity / OpenAI', 'Common Crawl'],
        statement: 'Design a polite, horizontally scalable web crawler to crawl and refresh 10 Billion web pages per month without overwhelming target domains or looping infinitely.',
        constraints: 'Respect robots.txt & per-domain rate limits, deduplicate URLs and near-duplicate content.',
        scaleNumbers: '10B Pages/mo (~4,000 Pages/sec) • ~400MB/s Bandwidth • SimHash Dedup',
        coreIdea: 'Split the URL Frontier into Priority Queues (freshness/PageRank) and Host-Partitioned Politeness Queues (ensuring only 1 worker hits a given domain every N seconds). Use Bloom Filters/RocksDB for URL seen-sets and SimHash for near-duplicate content detection.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Strict per-domain politeness throttling vs. maximum crawl throughput',
        solution: `1. URL FRONTIER (Priority + Politeness):
   - Front Queues (Priority): Prioritize high-value/frequently-changing pages (news sites > static blogs).
   - Back Queues (Politeness): Hash URL by domain/hostname so all URLs for example.com land in one queue; a Heap of next_allowed_fetch_time enforces robots.txt crawl-delay.

2. DISTRIBUTED FETCHERS & DNS CACHING:
   - Stateless Fetcher workers pull ready URLs, resolve DNS via local high-speed DNS Cache (avoids DNS bottleneck), and stream HTML to S3.

3. DEDUPLICATION & SPIDER-TRAP DEFENSE:
   - URL Seen-Set: Distributed Bloom Filter / sharded RocksDB to skip already-queued URLs.
   - Content Deduplication: Compute 64-bit SimHash of page text to drop near-duplicate mirror pages.
   - Cap max URL depth and per-domain page budgets to defeat infinite calendar/session-ID spider traps.`,
        interviewDeepDives: [
          { q: 'Why is standard DNS resolution a major bottleneck for a 4,000 pages/sec crawler?', a: 'Synchronous OS DNS lookups block threads for 20–100ms and hit ISP rate limits. Crawlers run dedicated async local DNS resolver caches.' },
          { q: 'How do you crawl modern JavaScript-heavy SPAs?', a: 'Route SPA domains to a separate, smaller pool of Headless Browser (Chromium) workers only when needed, since rendering JS is 50x more CPU-expensive than raw HTTP GET.' }
        ]
      },
      {
        id: 'sp-4',
        title: 'Design YouTube Real-Time View Counter & Top-K Trending',
        difficulty: 'Advanced',
        companyTags: ['YouTube', 'TikTok', 'Twitch'],
        statement: 'Design a real-time analytics pipeline for 5M video views/sec that displays live view counts, unique viewer estimates, and Top-100 Trending Videos per country over a sliding 1-hour window.',
        constraints: 'Handle viral videos (500k views/sec on 1 video), < 5s lag, bounded RAM.',
        scaleNumbers: '5M Views/sec • HyperLogLog (12KB/video) • Count-Min Sketch + Min-Heap Top-K',
        coreIdea: 'Exact per-user HashSets for unique viewers and un-salted sorting for Top-K will OOM at 5M/sec. Combine Two-Stage Salted Flink Aggregation for view counts, HyperLogLog (HLL) sketches for ~1% error unique viewers in 12KB RAM, and a Count-Min Sketch + Min-Heap (Heavy Hitters) for Top-100 Trending.',
        solutionType: 'architecture',
        complexity: 'Key Insight: Probabilistic data structures (HLL + Count-Min Sketch) cut memory by 99.9% with < 1% error',
        solution: `1. LIVE VIEW COUNTS (Salted 2-Stage Flink):
   - Edge collectors batch views per video_id locally for 1s, emit to Kafka.
   - Flink aggregates 1-minute windows using salted keys (video_id, rand%16) so a viral trailer doesn't OOM a single task, then upserts into ClickHouse/Cassandra.

2. UNIQUE VIEWERS (HyperLogLog):
   - Instead of storing millions of user_ids in RAM, maintain a 12KB HyperLogLog register per video in Redis/Flink (~0.81% standard error, trivially mergeable across shards via bitwise MAX).

3. TOP-100 TRENDING PER COUNTRY (Heavy Hitters):
   - Each Flink partition maintains a Count-Min Sketch + Min-Heap of size 500 for the sliding 1-hour window (decaying older 1-minute buckets).
   - Every 5 seconds, partitions emit their local Top-500 to a Global Merger per country that outputs the final Top-100 Trending list to Redis.`,
        interviewDeepDives: [
          { q: 'Why does YouTube sometimes freeze a viral video\'s public view count briefly?', a: 'When velocity spikes abnormally, YouTube switches from fast approximate streaming counts to a strict anti-fraud verification pipeline before releasing audited counts.' },
          { q: 'How do you make Trending favor "suddenly accelerating" videos over already-huge videos?', a: 'Rank by Velocity/Z-Score (views_last_1h / historical_baseline_rate) rather than raw absolute view count.' }
        ]
      }
    ]
  },

  // =========================================================================
  // 8. CONSENSUS, DISTRIBUTED LOCKING & IDEMPOTENCY
  // =========================================================================
  {
    id: 'consensus-locking',
    title: 'Consensus, Locking & Idempotency',
    category: 'Distributed Infra',
    shortDesc: 'Raft/Paxos, Fencing Tokens, and Exactly-Once side effects in unreliable networks.',
    coreIdea: 'In distributed systems, networks drop/duplicate packets and processes pause (GC). Consensus (Raft/Paxos) provides a fault-tolerant replicated state machine for metadata/leader election. Because distributed locks alone are unsafe under GC pauses, pair them with monotonically increasing Fencing Tokens and Idempotency Keys.',
    mechanics: [
      'Raft Consensus Quorum: An odd number of nodes (3 or 5) elect a Leader via randomized election timeouts. Writes succeed only after replicating to a majority (floor(N/2) + 1) WALs, guaranteeing zero split-brain.',
      'Fencing Tokens: Consensus lock services return a strictly monotonic number (Raft log index / zxid) on every lease. The downstream storage engine rejects any mutation carrying a token <= max_seen_token.',
      'Idempotency Keys: Clients attach a UUID to every mutating request. The server records the key inside the SAME ACID transaction as the business mutation so retries safely return the original outcome.',
      'Double-Entry Ledger: Financial systems never do UPDATE balance = balance - 50; they append immutable debit/credit ledger rows for auditability and exact reconciliation.'
    ],
    realWorldExamples: [
      { company: 'Stripe', usage: 'Mandatory Idempotency-Key headers + atomic Postgres state machines + double-entry immutable ledgers.' },
      { company: 'Kubernetes (etcd) & Google (Chubby)', usage: 'Raft/Paxos consensus clusters storing cluster metadata, leader election leases, and fencing revisions.' },
      { company: 'Ticketmaster & Airbnb', usage: 'Optimistic concurrency / distributed reservation leases with TTL expiry to prevent double-booking seats or rooms.' },
      { company: 'Apache Kafka (KRaft)', usage: 'Replaced ZooKeeper with an internal Raft quorum for partition leader election and cluster metadata.' }
    ],
    signals: [
      'Leader election, cluster metadata coordination, or strong consistency across replicas -> Raft / etcd / ZooKeeper.',
      'Preventing double-charging in payments or duplicate order creation -> Idempotency Keys + DB unique constraints.',
      'Distributed mutual exclusion over shared storage -> Lease + Fencing Token.'
    ],
    advancedNuances: [
      'Why Redlock / naive Redis locks fail for correctness: If Client A acquires a lock, hits a 10s GC pause, lock expires, Client B acquires it, and A wakes up and writes — data is corrupted. Solution: Storage layer MUST validate a monotonic Fencing Token.',
      'True "Exactly-Once Delivery" is impossible over an unreliable network; we achieve "Exactly-Once Processing" via At-Least-Once Delivery + Idempotent Consumer.',
      'Avoid distributed 2PC (Two-Phase Commit) across microservices due to blocking coordinator failures; prefer Saga Pattern or Transactional Outbox.',
      'Keep Consensus Clusters Small: Raft throughput drops as nodes increase due to quorum fan-out. Use 3 or 5 nodes for metadata/locks—never store bulk user payloads in etcd/ZooKeeper.'
    ],
    revisionChecklist: [
      'Always draw the GC-Pause Failure Scenario to explain why TTL locks alone are unsafe and why Fencing Tokens are mandatory.',
      'State clearly: "Exactly-Once Delivery is impossible; we achieve Exactly-Once Effect via At-Least-Once + Idempotency Keys."',
      'For Payments, always mention Idempotency-Key + Double-Entry Ledger + Async Webhook Reconciliation for gateway timeouts.',
      'For High-Contention Booking (Ticketmaster/Airbnb), compare Pessimistic Locking vs Optimistic CAS vs Redis Lua Hold + DB Final Commit.'
    ],
    metrics: [
      { label: 'Quorum', value: '⌊N/2⌋ + 1' },
      { label: 'Fault Tol.', value: 'Fails < N/2' },
      { label: 'Safety', value: 'Fencing Tokens' }
    ],
    problems: [
      {
        id: 'cl-1',
        title: 'Design an Idempotent Payment Processing System',
        difficulty: 'Advanced',
        companyTags: ['Stripe', 'Adyen', 'Razorpay'],
        statement: 'Design a payment API where mobile clients frequently retry due to flaky networks, and external payment gateways (Stripe/Adyen) may time out after charging the card.',
        constraints: 'Zero double charges, full auditability, high availability.',
        scaleNumbers: '10k TPS • Strict ACID Ledger • 0% Double Charges • Async Recon',
        coreIdea: 'Require a client-generated Idempotency-Key (UUID) on every mutation. Persist the key inside the SAME ACID database transaction as the ledger state transition (State Machine: CREATED -> PENDING -> SUCCEEDED/FAILED), and reconcile ambiguous timeouts asynchronously.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Strict serializability per idempotency key vs. guaranteed financial correctness',
        solution: `1. IDEMPOTENCY KEY & LOCKING:
   - Client generates UUID idempotency_key before first attempt and reuses it on all retries.
   - API inserts (idempotency_key, status='IN_PROGRESS') with a UNIQUE constraint.
   - Concurrent duplicate request hits unique violation -> returns 409 Conflict (or waits/returns cached response if COMPLETED).

2. DOUBLE-ENTRY LEDGER & STATE MACHINE:
   - Never mutate balances directly; append immutable debit/credit ledger rows.
   - Enforce strict state transitions via optimistic locking (WHERE id=? AND state='PENDING').

3. HANDLING EXTERNAL GATEWAY TIMEOUTS:
   - Pass the SAME idempotency_key downstream to Stripe/Adyen.
   - If the HTTP call times out, mark payment UNKNOWN/PENDING and let a background Reconciliation Worker poll the gateway or process its webhook before finalizing.`,
        interviewDeepDives: [
          { q: 'What if the client sends the SAME idempotency_key with a DIFFERENT dollar amount?', a: 'Store a SHA-256 hash of the original request payload alongside the key; if a retry has a mismatched payload hash, reject with 422 Unprocessable Entity.' },
          { q: 'How long should you retain Idempotency Keys?', a: 'Typically 24–72 hours in hot Postgres/Redis (covering all realistic retry windows), then archive or drop partitions.' }
        ]
      },
      {
        id: 'cl-2',
        title: 'Distributed Locking with Fencing Tokens',
        difficulty: 'Advanced',
        companyTags: ['Google Chubby', 'etcd / Kubernetes', 'Martin Kleppmann'],
        statement: 'Multiple worker nodes compete to compact and write a shared file to object storage. Explain why a simple TTL lock in Redis is unsafe and design a provably safe locking protocol.',
        constraints: 'Must survive arbitrary process GC pauses and clock skew.',
        scaleNumbers: '3/5-Node Raft Quorum • Monotonic 64-bit Token • Conditional Storage PUT',
        coreIdea: 'Use a consensus-backed lock service (etcd / ZooKeeper) that issues a strictly monotonically increasing Fencing Token (e.g., Raft log index / zxid) on every lease acquisition. The storage service rejects any write whose token is <= the highest token it has already seen.',
        solutionType: 'architecture',
        complexity: 'Safety Guarantee: Linearizable mutual exclusion independent of wall-clock drift',
        solution: `1. WHY NAIVE TTL LOCKS FAIL:
   - Worker 1 gets Lock (TTL 5s) -> hits 8s GC pause -> Lock expires -> Worker 2 gets Lock and writes -> Worker 1 wakes up, thinks it still holds Lock, and overwrites Worker 2's data.

2. CONSENSUS LEASE + FENCING TOKEN:
   - Worker 1 acquires lease from etcd -> receives Fencing Token = 33.
   - Worker 1 pauses. Lease expires.
   - Worker 2 acquires lease from etcd -> receives Fencing Token = 34.
   - Worker 2 writes to Storage with token=34. Storage updates max_token = 34 and accepts.
   - Worker 1 wakes up and sends write with token=33. Storage checks 33 < 34 and REJECTS the stale write.

3. REQUIREMENT:
   - The downstream resource (DB, Object Store, or API) MUST participate by checking the fencing token (e.g., via conditional PUT / optimistic concurrency version check).`,
        interviewDeepDives: [
          { q: 'When IS a simple Redis TTL lock acceptable?', a: 'When the lock is only for EFFICIENCY (avoiding duplicate expensive work where occasional overlap is harmless), never for CORRECTNESS (data corruption or financial loss).' },
          { q: 'How do you enforce fencing tokens on S3 Object Storage?', a: 'Use S3 Conditional Writes (If-Match ETag / If-None-Match) or store the authoritative pointer + monotonic epoch in DynamoDB with a conditional update.' }
        ]
      },
      {
        id: 'cl-3',
        title: 'Leader Election & Split-Brain Prevention',
        difficulty: 'Hard',
        companyTags: ['Kafka (KRaft)', 'Kubernetes', 'ZooKeeper'],
        statement: 'Design a high-availability active-passive scheduler where exactly one node is the active leader at any time, with automatic failover in < 5 seconds.',
        constraints: 'Zero split-brain during network partitions.',
        scaleNumbers: '3/5 etcd Nodes • 5s Lease TTL • 1.5s Heartbeat • < 5s Failover',
        coreIdea: 'Delegate leader election to a Raft/Paxos consensus cluster (etcd/ZooKeeper) using ephemeral leases. A node can only become leader if it holds a valid lease backed by a majority quorum (⌊N/2⌋ + 1).',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Requires odd number of coordinator nodes (3 or 5) | Minority partition loses leadership',
        solution: `1. EPHEMERAL LEASE ELECTION:
   - Candidate nodes attempt an atomic Compare-And-Swap (CAS) on key /scheduler/leader in etcd, attached to a 5-second Lease.
   - Winner becomes Leader and renews the lease every ~1.5s via heartbeat.
   - Followers watch /scheduler/leader for deletion/expiry events.

2. PREVENTING SPLIT-BRAIN:
   - If the Leader is isolated in a network partition, it cannot reach the etcd majority quorum to renew its lease.
   - After 5s, etcd expires the lease and elects a new Leader in the majority partition.
   - The old Leader attaches its lease revision (fencing token) to all DB job-dispatch queries so any delayed commands from the partitioned old leader are rejected.`,
        interviewDeepDives: [
          { q: 'Why use 3 or 5 nodes for etcd instead of 4?', a: 'A 4-node cluster needs a majority of 3, so it tolerates only 1 failure—identical to a 3-node cluster—while adding more network overhead and split-vote risk.' },
          { q: 'How do you prevent the "Herd Effect" when 100 followers watch the same leader key?', a: 'Use ZooKeeper Sequential Ephemeral Nodes where each follower watches only the single node immediately preceding it (N-1), rather than everyone watching the leader.' }
        ]
      },
      {
        id: 'cl-4',
        title: 'Design Ticketmaster / Airbnb Seat & Inventory Reservation',
        difficulty: 'Advanced',
        companyTags: ['Ticketmaster', 'Airbnb', 'BookMyShow'],
        statement: 'Design the seat-locking and booking subsystem where 50,000 fans click the exact same front-row concert seat simultaneously, hold it for 10 minutes during checkout, and must never double-book.',
        constraints: 'Zero double-booking, automatic seat release on cart abandonment, high concurrency.',
        scaleNumbers: '50k Concurrent Clicks / Seat • 10-min Hold TTL • ACID Final Booking',
        coreIdea: 'Use a Two-Phase Hold-Then-Commit protocol: Phase 1 acquires a fast, time-bounded 10-minute Seat Hold (via Redis atomic SET NX EX or Postgres row-level optimistic update with hold_expires_at). Phase 2 confirms the permanent booking inside an ACID Postgres transaction verifying the hold_token and expiry before capturing payment.',
        solutionType: 'architecture',
        complexity: 'Key Insight: Redis absorbs 50k/sec contention; Postgres ACID constraint guarantees zero double-booking',
        solution: `1. PHASE 1 — EPHEMERAL SEAT HOLD (Absorbing Contention):
   - When a user selects Seat A1, execute atomic Redis SET seat:{event}:{id} {user_id}:{hold_token} NX EX 600 (10-minute TTL).
   - 49,999 concurrent losers fail in < 1ms without ever touching Postgres!
   - If the user abandons checkout, Redis automatically expires the hold after 10 minutes with zero cleanup cron needed.

2. PHASE 2 — PERMANENT BOOKING (ACID Source of Truth):
   - When Payment succeeds (via Stripe webhook/sync call), execute an ACID Postgres transaction:
     INSERT INTO bookings (event_id, seat_id, user_id) with UNIQUE(event_id, seat_id).
   - Even if Redis failed over and lost a hold key, Postgres's UNIQUE constraint guarantees mathematically ZERO double-bookings (triggering an auto-refund if a rare race occurs).

3. SEAT MAP DISPLAY:
   - Serve the live seat map (Available / Held / Booked) from a read-through Redis Hash updated on hold/release/book events.`,
        interviewDeepDives: [
          { q: 'What if the user\'s payment takes 10 seconds and completes 2 seconds AFTER the 10-minute hold expired?', a: 'Give the backend a 60-second grace buffer (UI timer shows 9:00 while Redis TTL is 10:00). If the seat was still grabbed by someone else, Postgres UNIQUE fails cleanly and triggers an automatic Stripe refund.' },
          { q: 'How does Airbnb differ from Ticketmaster for date-range bookings?', a: 'Airbnb locks date ranges (e.g., May 10–15) using Postgres Exclusion Constraints (EXCLUDE USING gist) or per-night calendar rows (listing_id, date) with a UNIQUE constraint.' }
        ]
      }
    ]
  },

  // =========================================================================
  // 9. REAL-TIME COMMUNICATION & FAN-OUT PROTOCOLS
  // =========================================================================
  {
    id: 'realtime-comms',
    title: 'Real-Time Comms & Fan-Out Protocols',
    category: 'Distributed Infra',
    shortDesc: 'Stateful WebSocket gateways, Pub/Sub routing, presence storms, and OT vs CRDTs.',
    coreIdea: 'Real-time systems invert traditional stateless HTTP: millions of clients hold persistent TCP/WebSocket connections to stateful Edge Gateways. A lightweight Session Registry maps user_id -> gateway_node, and a Pub/Sub backbone routes messages, presence updates, and collaborative edits with sub-100ms delivery.',
    mechanics: [
      'Stateful Edge Gateways: Tune Linux kernels (epoll, file descriptors, TCP buffers) to hold 200k–500k concurrent idle WebSockets per node; separate connection management from business logic.',
      'Session Routing Directory: Maintain user_id -> {gateway_id, device_id} in Redis with heartbeat TTLs so any Chat Service knows which gateway holds the recipient\'s socket.',
      'Ordering & Offline Catch-Up: Assign per-channel monotonic Sequence IDs (or Snowflake IDs). Reconnecting devices send their last_acked_id to fetch exact missed deltas.',
      'Conflict-Free Collaboration: Pin active documents to a coordinator via consistent hashing and resolve concurrent edits via Operational Transformation (OT) or CRDTs.'
    ],
    realWorldExamples: [
      { company: 'WhatsApp', usage: 'Erlang/BEAM lightweight processes holding millions of persistent connections per server, store-and-forward offline queues, and E2E Signal Protocol.' },
      { company: 'Slack & Discord', usage: 'Stateful WebSocket Gateways + Redis Pub/Sub / Elixir guilds with lazy presence subscriptions for mega-channels.' },
      { company: 'Google Docs & Figma', usage: 'Google Docs uses central-server OT (Operational Transformation); Figma uses CRDT-inspired fractional indexing + multiplayer Rust servers.' },
      { company: 'Twitch / YouTube Live / Hotstar', usage: 'Hierarchical Tree Fan-Out + 200ms micro-batching to broadcast live chat to millions of concurrent viewers.' }
    ],
    signals: [
      '1-on-1 / group chat (WhatsApp, Slack), live notifications, or multiplayer state sync.',
      'Collaborative document/whiteboard editing (Google Docs, Figma) with offline support.',
      'Live video chat or sports ticker broadcasting to 1M+ concurrent viewers.'
    ],
    advancedNuances: [
      'Presence Fan-Out Storm: Broadcasting "User X is online" to 5,000 friends on every reconnect kills clusters. Use lazy pull-on-view for large groups, debounce reconnects (30s grace window), and batch heartbeats.',
      'WebSocket Reconnect Thundering Herd: If a Gateway crashes and drops 200k sockets, all 200k clients reconnect at once. Enforce client-side exponential backoff + jitter.',
      'Message Ordering: Wall-clock timestamps drift across clients. Use per-conversation monotonic Sequence IDs (or Hybrid Logical Clocks / Snowflake IDs) so clients detect gaps and fetch missing messages.',
      'Protocol Choice: Use WebSockets for bidirectional low-latency chat/gaming; use Server-Sent Events (SSE) over HTTP/2 for unidirectional live feeds/LLM streaming.'
    ],
    revisionChecklist: [
      'Always separate Stateful WebSocket Gateways from Stateless Business Logic Services.',
      'Address the Reconnect Thundering Herd (when a WS Gateway deploys/crashes) with client jitter + graceful draining.',
      'For Presence, mention Heartbeat Debouncing (30s grace period) and Lazy Pull-on-View for large groups.',
      'Know OT (central authority, smaller state) vs CRDT (peer-to-peer/offline friendly, higher tombstone metadata).'
    ],
    metrics: [
      { label: 'Conns / Node', value: '100k–500k WS' },
      { label: 'Delivery', value: '< 100ms p99' },
      { label: 'Collab Sync', value: 'OT or CRDT' }
    ],
    problems: [
      {
        id: 'rc-1',
        title: 'Design a Global Messaging Platform (WhatsApp / Slack)',
        difficulty: 'Advanced',
        companyTags: ['WhatsApp', 'Slack', 'Telegram'],
        statement: 'Design a real-time chat system supporting 100M concurrent WebSocket connections, 1:1 and 1,000-member group chats, read receipts, and multi-device sync.',
        constraints: 'Message delivery < 100ms, strict per-chat ordering, guaranteed offline delivery.',
        scaleNumbers: '100M Concurrent WS • ~500 Gateway Nodes (200k/node) • < 100ms Delivery',
        coreIdea: 'Separate Stateful WebSocket Gateways from Stateless Chat Services. Store messages in a wide-column store (Cassandra/ScyllaDB) partitioned by channel_id and clustered by monotonic message_id, and route live pushes through a Session Directory + Pub/Sub layer.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Dedicated Channel-ID sequence generator vs. Snowflake IDs + client gap-fill',
        solution: `1. CONNECTION & SESSION LAYER:
   - Clients hold persistent WebSocket to Edge Chat Gateways (tuned Linux epoll, ~200k conns/node).
   - Gateway registers {user_id, device_id -> gateway_id} in Redis Session Store with heartbeat TTL.

2. 1:1 & GROUP MESSAGE FLOW:
   - Sender sends msg -> Chat Service assigns monotonic msg_id (per channel), persists to Cassandra (PK: channel_id, CK: msg_id), and ACKs sender.
   - For small groups (< 500): Fan-out looks up recipient gateways and publishes to each gateway's Pub/Sub topic (or Push Notification service if offline).
   - For massive channels (10k+): Use Pull/Subscribe on a shared Channel Pub/Sub topic instead of per-user lookup.

3. MULTI-DEVICE SYNC & OFFLINE CATCH-UP:
   - Each device tracks its last_acked_msg_id per channel. On reconnect, client requests delta sync (WHERE msg_id > last_acked_msg_id).`,
        interviewDeepDives: [
          { q: 'How does WhatsApp handle End-to-End Encryption (E2EE) with multi-device sync?', a: 'Each linked device has its own Signal Protocol identity key pair. For small groups, the sender encrypts the message once per recipient device (or uses Sender Keys for group efficiency) so servers only route opaque ciphertext.' },
          { q: 'How do you handle media attachments (photos/videos)?', a: 'Never send binary media over the WebSocket! Client requests a pre-signed S3 URL, uploads encrypted media via HTTP, and sends only the tiny CDN URL + decryption key over the chat WebSocket.' }
        ]
      },
      {
        id: 'rc-2',
        title: 'Design a Collaborative Document Editor (OT vs CRDT)',
        difficulty: 'Advanced',
        companyTags: ['Google Docs', 'Figma', 'Notion'],
        statement: 'Design a real-time collaborative editor (Google Docs / Figma) where 100 concurrent users edit the same document simultaneously, including intermittent offline edits.',
        constraints: 'Sub-50ms local typing feel, deterministic convergence across all clients, full version history.',
        scaleNumbers: '100 Concurrent Editors/doc • < 50ms Local Paint • Snapshot every 1k Ops',
        coreIdea: 'Apply edits optimistically to the local client immediately, then broadcast delta operations (not full document snapshots) to a single Document Coordinator server (pinned via consistent hashing by doc_id) that resolves concurrent conflicts using Operational Transformation (OT) or Conflict-Free Replicated Data Types (CRDTs).',
        solutionType: 'architecture',
        complexity: 'Tradeoff: OT needs a central authority (simpler memory); CRDTs work peer-to-peer/offline (higher metadata overhead)',
        solution: `1. DOCUMENT PINNING (Stateful Coordinator):
   - Route all WebSockets for doc_id=X to the same Collab Server instance (via consistent hashing + sticky routing) so active document state lives in RAM.

2. CONFLICT RESOLUTION (OT vs CRDT):
   - OT (Google Docs): Server acts as single source of truth, assigns revision numbers, and transforms incoming ops against concurrent ops applied since client's base revision.
   - CRDT (Figma/Yjs): Each character/object has a globally unique fractional/Lamport ID; concurrent inserts/deletes commute mathematically without needing central transformation.

3. PERSISTENCE & COMPACTION:
   - Append every operation to an immutable Operation Log (Kafka / DB).
   - Periodically compact operations into a full Document Snapshot in S3 (e.g., every 1,000 ops) so new joiners load Snapshot + tiny tail of recent ops.`,
        interviewDeepDives: [
          { q: 'Why do CRDTs suffer from memory bloat over long-lived documents?', a: 'Deleted characters must be kept as "tombstones" so concurrent offline edits referencing those positions still converge. Periodically garbage-collect tombstones once all active peers acknowledge a stable version.' },
          { q: 'What happens if the pinned Collab Coordinator crashes mid-session?', a: 'Clients reconnect with jitter; the new Coordinator elected via consistent hashing loads the latest S3 Snapshot + replays the tail of the Operation Log in < 200ms.' }
        ]
      },
      {
        id: 'rc-3',
        title: 'Design a Live Event Chat Fan-Out (1M+ Concurrent Viewers)',
        difficulty: 'Hard',
        companyTags: ['YouTube Live', 'Twitch', 'Disney+ Hotstar'],
        statement: 'During a World Cup final, 1.5 Million viewers are watching the same live stream and sending 20k chat messages/sec. How do you broadcast chat without melting your Pub/Sub layer?',
        constraints: 'Keep broadcast latency < 500ms, prevent client browser freeze, bounded server egress.',
        scaleNumbers: '1.5M Viewers • 20k Ingest/s -> 25 Display/s • 200ms Micro-Batches',
        coreIdea: 'Naive N-to-N fan-out (20k msg/s * 1.5M viewers = 30 Billion deliveries/sec) is physically impossible. Use a Hierarchical Tree Fan-Out (Root Aggregator -> Regional Brokers -> Edge Gateways) combined with Server-Side Micro-Batching & Probabilistic Sampling (capping display to ~25 readable msgs/sec per viewer).',
        solutionType: 'architecture',
        complexity: 'Key Insight: Humans cannot read 20,000 chat messages/sec—rate-shape and batch at the root',
        solution: `1. INGESTION & RATE-SHAPING (Product + Infra Co-Design):
   - Ingest all 20k msgs/sec into a Room Aggregator (or shard viewers into virtual sub-rooms of 5,000 users).
   - For a single global chat, prioritize VIP/moderator messages and sample/drop excess chatter to a human-readable ~25 msgs/sec.

2. HIERARCHICAL TREE FAN-OUT + MICRO-BATCHING:
   - Root Aggregator bundles messages every 200ms into a single compressed Protobuf/JSON frame (5 frames/sec instead of 20k).
   - Broadcasts frame down a 2-tier tree: Root -> 50 Regional Fan-out Nodes -> 500 Edge SSE/WebSocket Gateways -> 1.5M viewers.

3. PROTOCOL CHOICE:
   - Use Server-Sent Events (SSE) over HTTP/2 or WebSockets; SSE simplifies unidirectional fan-out over standard CDN/L7 load balancers.`,
        interviewDeepDives: [
          { q: 'What if a viewer sends a message that gets sampled out—won\'t they think chat is broken?', a: 'Always echo the sender\'s own message optimistically in their local UI so they see their post immediately, even if it wasn\'t sampled into the global broadcast.' },
          { q: 'How do you handle a sudden 500k-viewer spike when a goal is scored?', a: 'Auto-degrade batch interval from 200ms -> 500ms and tighten sampling rate from 25 -> 10 msgs/sec to keep egress bandwidth flat.' }
        ]
      },
      {
        id: 'rc-4',
        title: 'Design WhatsApp / Slack Presence & Typing Indicators at Scale',
        difficulty: 'Advanced',
        companyTags: ['WhatsApp', 'Slack', 'Discord'],
        statement: 'Design the "Online / Last Seen" presence indicator and "User is typing..." system for 100M concurrent users without triggering broadcast storms on flaky mobile networks.',
        constraints: 'Tolerate rapid mobile tunnel disconnects, avoid O(N^2) fan-out in 50k-member workspaces.',
        scaleNumbers: '100M Online Users • 30s Heartbeat TTL • Debounced Offline Transitions',
        coreIdea: 'Never push presence changes eagerly to all 50,000 members of a workspace. Combine Heartbeat Leases with Disconnect Debouncing (wait 30s before marking offline), Lazy Subscription (only subscribe to presence for users currently visible on your screen), and fire-and-forget ephemeral typing events.',
        solutionType: 'architecture',
        complexity: 'Key Insight: Presence is viewport-scoped, not workspace-scoped; debounce flaky mobile disconnects',
        solution: `1. HEARTBEAT & DEBOUNCING:
   - Active clients piggyback lightweight heartbeats every 20s onto their existing WebSocket; Presence Service sets Redis key presence:{user_id} = timestamp with a 45s TTL.
   - If a mobile socket drops in an elevator, DO NOT broadcast "Offline" immediately; wait for the 45s TTL grace window so brief reconnects generate ZERO fan-out.

2. LAZY VIEWPORT SUBSCRIPTIONS (Anti-Storm):
   - For 1:1 chats / small friend lists, subscribe to presence changes only when the user actually opens the chat list or conversation.
   - For huge Slack/Discord servers (10k+ members), never broadcast global presence; client sends a batched GET /presence?ids=[30_visible_users] for whoever is scrolled into the viewport.

3. EPHEMERAL TYPING INDICATORS:
   - Never persist typing events to DB or Kafka. Throttle client to emit at most 1 "typing" packet every 3 seconds; receiver auto-clears the indicator after 5s of silence.`,
        interviewDeepDives: [
          { q: 'Why does a 100k-member Slack workspace crash if you broadcast every login/logout?', a: 'At 1,000 reconnects/sec * 100k members = 100M WebSocket frames/sec just for green dots! Lazy viewport pulling reduces that by 99.9%.' },
          { q: 'How do you store "Last Seen" timestamps efficiently without hammering Postgres?', a: 'Keep live timestamps in Redis and flush dirty "last_seen" timestamps to Cassandra/Postgres in batched background jobs every 5 minutes (or only upon TTL expiry).' }
        ]
      }
    ]
  },

  // =========================================================================
  // 10. DISTRIBUTED SCHEDULING, JOB QUEUES & WORKFLOW ENGINES
  // =========================================================================
  {
    id: 'distributed-scheduling',
    title: 'Distributed Scheduling & Workflow Engines',
    category: 'Distributed Infra',
    shortDesc: 'Durable execution, millions of delayed timers, lease heartbeats, and fair queuing.',
    coreIdea: 'Reliable background execution requires decoupling job submission from execution via durable, partitioned queues and time-indexed schedulers. Workers acquire time-bounded leases (Visibility Timeouts) and renew heartbeats; if a worker dies mid-job, the lease expires and another worker safely retries the idempotent task.',
    mechanics: [
      'Two-Tier Time-Bucket Scheduling: Partition far-future timers by (floor(run_at / 60s), rand_shard) so top-of-the-hour bursts don\'t create hot partitions; load the next 2 minutes into an in-memory Timing Wheel / Kafka.',
      'Visibility Timeout + Heartbeats: Workers lease a job for 30s and send async heartbeats for long tasks. If a worker crashes, the lease expires and another worker safely retries the idempotent job.',
      'Deterministic Replay (Durable Execution): Persist every external side-effect result in an append-only Event History Log. On crash, a new worker replays the history log to restore exact execution state without re-running completed side effects.',
      'Fair Multi-Tenant Queuing: Replace global FIFO queues with Virtual Per-Tenant Queues scheduled via Deficit Round-Robin (DRR) or Shuffle Sharding so huge tenants never starve small ones.'
    ],
    realWorldExamples: [
      { company: 'Temporal / Uber Cadence', usage: 'Durable workflow execution via Event Sourcing + Deterministic Replay for multi-day financial and ride workflows.' },
      { company: 'AWS SQS & Lambda', usage: 'Shuffle-sharded distributed queues with visibility timeouts, DLQs, and fair multi-tenant isolation.' },
      { company: 'Shopify & Stripe', usage: 'Fair-scheduled background job queues and idempotent recurring subscription billing engines.' },
      { company: 'Airbnb', usage: 'Distributed delayed schedulers for check-in reminders, review windows, and automated host payouts.' }
    ],
    signals: [
      'Delayed notifications, subscription billing timers, or cron jobs at millions of tasks/sec.',
      'Long-running multi-step business workflows (days/weeks) that must survive server restarts -> Durable Execution.',
      'Multi-tenant background job processing where one huge customer must not starve small customers.'
    ],
    advancedNuances: [
      'Why DB Polling (SELECT ... FOR UPDATE SKIP LOCKED) breaks at huge scale: High index contention and lock thrashing. Partition timers into Time Buckets (e.g., 1-minute shards) or use Hierarchical Timing Wheels in memory backed by a durable log.',
      'Visibility Timeout vs Heartbeat: Static 30s timeouts fail for variable-length jobs (either too short -> duplicate runs, or too long -> slow crash recovery). Use short leases + async worker heartbeats.',
      'Noisy Neighbor Starvation: A single FIFO queue lets Tenant A enqueue 1M jobs and block Tenant B for hours. Use Shuffle Sharding or Deficit Round-Robin (DRR) fair queuing.',
      'Top-of-the-Hour Thundering Herd: 80% of cron jobs are scheduled at 00:00 UTC! Always salt time buckets across N shards and apply jitter where exact second isn\'t mandatory.'
    ],
    revisionChecklist: [
      'For Delayed Timers at 100M scale, always propose 2-Tier Time-Bucket Partitioning (salted per minute) + Lookahead Pollers.',
      'Explain Visibility Timeout + Heartbeats + Dead Letter Queues (DLQ) for worker crash recovery.',
      'For Long-Running Workflows (days/weeks), pitch Temporal-style Event Sourcing + Deterministic Replay (0 worker RAM during sleep).',
      'For Multi-Tenant Queues, always mention Deficit Round-Robin (DRR) or Shuffle Sharding to prevent noisy-neighbor starvation.'
    ],
    metrics: [
      { label: 'Semantics', value: 'At-Least-Once' },
      { label: 'Crash Recovery', value: 'Lease Expiry' },
      { label: 'Fairness', value: 'DRR / Shuffle Shard' }
    ],
    problems: [
      {
        id: 'ds-1',
        title: 'Design a Distributed Delayed Job & Cron Scheduler',
        difficulty: 'Advanced',
        companyTags: ['Airbnb', 'AWS EventBridge', 'Uber'],
        statement: 'Design a distributed scheduler supporting 100M active delayed jobs (delays from 5 seconds to 1 year) firing with < 1 second jitter at 100k executions/sec.',
        constraints: 'Zero lost timers on node crash, exact-time-ish firing, horizontal scalability.',
        scaleNumbers: '100M Pending Timers • 100k Execs/sec • < 1s Jitter • Salted 1m Buckets',
        coreIdea: 'Use Two-Tier Time-Bucket Partitioning: Store far-future jobs in a sharded DB partitioned by (time_bucket_minute, shard_id). A lightweight Poller fleet loads the upcoming 5-minute window into Kafka / In-Memory Timing Wheels for sub-second dispatch to stateless Workers.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: 2-tier storage avoids scanning 100M future rows while keeping near-term dispatch sub-second',
        solution: `1. LONG-TERM STORAGE (Time-Bucket Sharding):
   - Persist jobs in Cassandra/Sharded Postgres with Partition Key = (floor(run_at / 60s), rand_bucket_0_to_N).
   - Spreading a single minute across N buckets prevents hot partitions at top-of-the-hour spikes (e.g., 00:00 UTC).

2. NEAR-TERM DISPATCH (Lookahead Pollers):
   - Scheduler Coordinators claim (time_bucket, shard_id) leases via etcd/DB.
   - 2 minutes before execution, Poller scans the bucket, pushes due jobs into a fast Execution Queue (Kafka/SQS) or in-memory Hierarchical Timing Wheel.

3. EXECUTION & CRASH RECOVERY:
   - Workers pull jobs, execute idempotently, and ACK.
   - If a Worker crashes, Visibility Timeout expires and job is redelivered; after max_retries, move to Dead Letter Queue (DLQ) with alerting.`,
        interviewDeepDives: [
          { q: 'What if a Lookahead Poller crashes halfway through scanning a 1-minute bucket?', a: 'Its etcd bucket lease expires within 10 seconds; another Poller claims the bucket, re-scans pending jobs, and pushes them (workers deduplicate via job_id).' },
          { q: 'How do you cancel a scheduled job efficiently?', a: 'Write a tombstone/CANCELLED status by job_id (either in the bucket row if run_at is known, or in a lightweight Cancellation Set checked by workers right before execution).' }
        ]
      },
      {
        id: 'ds-2',
        title: 'Design a Durable Workflow Engine (Temporal-style)',
        difficulty: 'Advanced',
        companyTags: ['Temporal', 'Uber Cadence', 'Netflix Conductor'],
        statement: 'Design a workflow orchestration platform where developers write multi-step business workflows (e.g., 30-day onboarding drip or order fulfillment) that seamlessly resume after crashes or deployments.',
        constraints: 'Workflows can sleep for weeks, survive arbitrary worker restarts, guarantee deterministic replay.',
        scaleNumbers: 'Millions of Open Workflows • 0 Worker RAM during Sleep • Event Sourcing',
        coreIdea: 'Event Sourcing + Deterministic Replay. Every external side effect (Activity result, Timer fired, Signal received) is persisted as an immutable History Event in a sharded History Service. If a worker crashes, a new worker replays the History Log to reconstruct exact in-memory state in milliseconds without re-executing completed Activities.',
        solutionType: 'architecture',
        complexity: 'Key Constraint: Workflow orchestration code MUST be deterministic (no raw rand()/now() outside SDK)',
        solution: `1. CORE ARCHITECTURE (History + Matching + Workers):
   - History Service: Sharded by workflow_id (consistent hashing). Maintains the append-only Event History Log and Workflow State Machine.
   - Matching Service: Manages Task Queues (Workflow Tasks vs Activity Tasks).
   - Stateless Workers: Execute user code; never hold durable state locally.

2. DETERMINISTIC REPLAY ON FAILURE:
   - Step 1 (ChargeCard) succeeds -> History records ActivityCompleted(result=$50).
   - Worker crashes before Step 2 (ShipItem).
   - New Worker fetches History Log, replays workflow code: SDK intercepts ChargeCard(), returns cached $50 immediately without calling Stripe again, and dispatches Step 2.

3. LONG-RUNNING TIMERS:
   - sleep(30 days) consumes ZERO worker RAM/threads—it simply persists a TimerStarted event in the History Service and frees the worker until the timer fires.`,
        interviewDeepDives: [
          { q: 'What happens if a developer deploys a code change while 100k workflows are mid-flight?', a: 'Changing step order breaks deterministic replay! Use SDK Versioning APIs (e.g., workflow.getVersion()) so old executions follow the legacy branch while new executions take the new branch.' },
          { q: 'How do you handle a workflow that loops forever (e.g., monthly billing for 10 years)?', a: 'Use "Continue-As-New": every ~1,000 events, atomically close the current execution and start a fresh child execution carrying only the minimal state, preventing unbounded History Log growth.' }
        ]
      },
      {
        id: 'ds-3',
        title: 'Design a Multi-Tenant Async Task Queue with Fair Scheduling',
        difficulty: 'Hard',
        companyTags: ['AWS SQS', 'Shopify', 'Cloudflare Queues'],
        statement: 'Design a multi-tenant background job system (like SQS/Sidekiq at scale) where Enterprise Tenant A occasionally dumps 10M image-processing jobs, yet Tenant B\'s 5 jobs must still start within 2 seconds.',
        constraints: 'Strict tenant isolation, high worker utilization, no manual queue-per-tenant provisioning.',
        scaleNumbers: '100k Tenants • 10M Spike from 1 Tenant • < 2s Start for Small Tenants',
        coreIdea: 'Replace a single global FIFO queue with Virtual Per-Tenant Queues scheduled via Deficit Round-Robin (DRR) or Shuffle Sharding, paired with Per-Tenant Concurrency Caps so no single tenant can monopolize the worker pool.',
        solutionType: 'architecture',
        complexity: 'Tradeoff: Slight scheduling coordination overhead vs. guaranteed p99 fairness for small tenants',
        solution: `1. VIRTUAL QUEUES & FAIR SCHEDULER:
   - Route incoming jobs into lightweight logical queues keyed by tenant_id (e.g., Redis Streams / sharded DB queues).
   - Maintain a Ready-Tenants Ring of tenants with pending work.
   - Dispatcher uses Weighted Fair Queuing / DRR to dequeue 1 batch per active tenant in round-robin order—Tenant B's 5 jobs run immediately alongside Tenant A's 10M backlog.

2. SHUFFLE SHARDING (Blast Radius & Isolation):
   - Assign each tenant a random subset of K=4 worker shards out of N=100 total shards.
   - Even if Tenant A saturates all 4 of its shards, the probability of Tenant B sharing the exact same 4 shards is vanishingly small (~1 in 4 million).

3. CONCURRENCY CAPS & AUTOSCALING:
   - Enforce a soft per-tenant max in-flight limit (e.g., max 30% of pool when other tenants are waiting; burst to 100% when idle).`,
        interviewDeepDives: [
          { q: 'Why does Shuffle Sharding work so well without provisioning dedicated hardware per tenant?', a: 'With N=100 shards and K=4 per tenant, there are C(100,4) = 3.9 million unique combinations—giving near-dedicated isolation at shared-pool cost.' },
          { q: 'What if Tenant A\'s jobs are 10x heavier (CPU time) than Tenant B\'s?', a: 'Use Deficit Round-Robin (DRR) weighted by actual execution time consumed rather than raw job count, so heavy jobs consume more scheduling credits.' }
        ]
      },
      {
        id: 'ds-4',
        title: 'Design an Automated Subscription Billing & Payout Engine',
        difficulty: 'Advanced',
        companyTags: ['Stripe Billing', 'Uber Payouts', 'Airbnb'],
        statement: 'Design a recurring billing and host/driver payout engine handling 50M monthly subscriptions with smart dunning retries (Day 1, 3, 7), proration, and zero duplicate charges.',
        constraints: 'Must survive mid-cycle crashes, handle month-end spikes (1st of month), exact ledger auditability.',
        scaleNumbers: '50M Subscriptions • 1st-of-Month Spike • Deterministic Cycle Keys',
        coreIdea: 'Combine a Time-Bucketed Scheduler (with jittered billing windows across the day to smooth 1st-of-month spikes) with Durable Workflows (Temporal) that manage the multi-day dunning state machine and derive deterministic Idempotency Keys from (subscription_id, billing_cycle_date).',
        solutionType: 'architecture',
        complexity: 'Key Insight: Deterministic Idempotency Key (sub_id + cycle_date) eliminates double-billing across retries & crashes',
        solution: `1. DETERMINISTIC IDEMPOTENCY:
   - Never generate a random UUID inside a retryable worker! Derive the invoice/charge idempotency key deterministically from (subscription_id, cycle_start_date).
   - Even if the scheduler fires twice for the same cycle, the Payment Service deduplicates it automatically.

2. SMOOTHING 1ST-OF-MONTH SPIKES:
   - Spread renewals across a 24-hour window (or bill on the user's signup anniversary date) and throttle downstream bank/PSP calls using per-issuer rate limiters.

3. SMART DUNNING WORKFLOW (Durable Execution):
   - Launch a Durable Workflow per failed invoice: retries on optimal days (e.g., Day 1, Day 3, Day 7 after payday), updates card via Account Updater webhooks, and gracefully suspends service if all retries fail.`,
        interviewDeepDives: [
          { q: 'How do you handle a user upgrading their plan halfway through a billing cycle?', a: 'Send a Signal to the open billing workflow (or create an immutable Proration Line Item ledger entry) calculating unused time credit vs new plan delta atomically.' },
          { q: 'Why do banks decline a wave of midnight UTC recurring charges?', a: 'Issuing banks often run maintenance at midnight or flag synchronized bursts as fraud; jittering charges across local daytime hours improves authorization rates by 2–5%.' }
        ]
      }
    ]
  }
];
