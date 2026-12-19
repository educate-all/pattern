// Each lane describes one request path, background flow, or ordered failure scenario.
const HLD_DIAGRAMS = {
  'consistent-hashing': [
    ['Replica placement', 'Hash key onto ring', 'Walk clockwise from key', 'Pick distinct physical nodes across AZs'],
  ],
  'ch-1': [
    ['Write quorum', 'Client PUT', 'Coordinator selects 3 clockwise replicas across AZs', 'Replicas persist to WAL + LSM', 'Acknowledge after 2 writes'],
    ['Read quorum', 'Client GET', 'Coordinator compares versions from 2 replicas', 'Return newest version', 'Repair stale replica asynchronously'],
    ['Replica unavailable', 'Coordinator writes a hint on a healthy node', 'Replay hint when target returns'],
    ['Background repair', 'Replicas compare Merkle trees', 'Sync divergent key ranges'],
  ],
  'ch-2': [
    ['Detect hot keys', 'Gateway samples per-key traffic', 'Heavy-hitter sketch flags hot keys'],
    ['Spread counter writes', 'Like or view', 'Salt the hot key', 'Increment one of 16 counter shards'],
    ['Build read model', 'Rollup worker sums shards every second', 'Publish cached total'],
    ['Absorb read bursts', 'Counter read', 'Check short-lived L1 cache', 'On miss, coalesce concurrent lookups for cached total'],
  ],
  'ch-3': [
    ['Copy while serving', 'Router still writes to source shard', 'Target loads throttled snapshot', 'Target applies WAL changes from snapshot position'],
    ['Cut over', 'Verify at a common log position', 'Fence source writes', 'Apply final WAL tail', 'Publish new owner and epoch'],
    ['Retire source', 'Route requests to target shard', 'Drain old connections', 'Clean up after safety window'],
  ],
  'ch-4': [
    ['Store messages', 'Message write', 'Compute time bucket', 'ScyllaDB partition by channel + bucket, sorted by message ID'],
    ['Read a channel', 'Latest messages request', 'Route by channel ID to data service', 'Coalesce equivalent reads', 'Fetch one page from ScyllaDB and share result'],
    ['Page older history', 'Client sends cursor', 'Read older IDs in current bucket', 'Continue into previous bucket when needed'],
  ],
  'caching-read-scaling': [
    ['Static or media request', 'Client', 'Edge CDN', 'Origin on cache miss'],
    ['Dynamic read', 'Client', 'API gateway + app', 'Check L1', 'Check shared L2 on miss', 'Read DB and refill on miss'],
    ['Write and invalidate', 'App commits to primary DB', 'CDC emits change', 'Invalidate affected cache entries'],
  ],
  'cr-1': [
    ['Publish', 'Author submits post', 'Post service persists post', 'Publish PostCreated to Kafka'],
    ['Regular author', 'Fan-out workers consume event', 'Push post IDs into active followers’ Redis timelines'],
    ['Celebrity author', 'Fan-out workers consume event', 'Append to author cache for pull on read'],
    ['Home timeline', 'Fetch follower timeline and followed celebrity posts in parallel', 'Merge and rank IDs', 'Batch hydrate post bodies', 'Return feed'],
  ],
  'cr-2': [
    ['Fresh hit', 'Request', 'L1 or shared cache', 'Return fresh value'],
    ['Soft TTL elapsed', 'Return stale value immediately', 'One refresh owner reads DB in background', 'Replace cached value'],
    ['Miss or hard expiry', 'Group requests for the same key in each app process', 'Cache refill owner reads DB', 'Refill cache and resolve waiters'],
  ],
  'cr-3': [
    ['Lease on miss', 'EU app misses Memcache', 'One reader gets lease; others retry', 'Read EU replica', 'Fill only if lease still valid'],
    ['Replicate and invalidate', 'Commit write in US', 'EU replica applies binlog', 'EU CDC invalidates value and outstanding fill lease'],
    ['Cold cluster', 'Mcrouter sees miss in cold cache', 'Try warm cache before DB'],
  ],
  'cr-4': [
    ['Personalized homepage', 'Batch or nearline jobs precompute rows', 'Replicate rows to EVCache', 'Homepage API reads same-AZ cache'],
    ['Content placement', 'Encode video at multiple bitrates', 'Forecast regional demand', 'Prefill Open Connect appliances in ISPs'],
    ['Playback', 'Player requests next segment from assigned appliance', 'Adapt bitrate to bandwidth', 'Switch to backup endpoint if needed'],
  ],
  'storage-engines-search': [
    ['LSM write path', 'Append WAL and update memtable', 'Flush immutable SSTable', 'Compact levels'],
    ['B-tree lookup', 'Start at root', 'Follow indexed key ranges', 'Read matching leaf page'],
    ['Spatial query', 'Map coordinates to a cell', 'Scan nearby cells', 'Filter by distance'],
    ['Full-text query', 'Find term posting lists', 'Combine candidate documents', 'Rank matches'],
  ],
  'se-1': [
    ['Ingest driver positions', 'Driver sends GPS ping', 'Regional gateway computes H3 cell', 'Update driver membership in sharded location store'],
    ['When a driver moves', 'Remove driver from old cell', 'Add driver to new cell in the same update'],
    ['When a driver stops reporting', 'Location TTL expires', 'Remove driver from matching candidates'],
    ['Match rider', 'Map pickup to H3 cell', 'Query neighboring cells in parallel', 'Rank drivers by route ETA', 'Acquire dispatch lease'],
  ],
  'se-2': [
    ['Ingest', 'Metrics agents', 'Distributor enforces tenant series limits', 'Ingestors append WAL and index labels', 'Flush compressed blocks to object storage'],
    ['Recent query', 'Query gateway', 'Fetch recent samples from ingestors'],
    ['Historical query', 'Query gateway', 'Fetch blocks or rollups through store gateways'],
    ['Downsample', 'Compact object-store blocks', 'Publish 5-minute and 1-hour rollups'],
  ],
  'se-3': [
    ['Index documents', 'Hash document ID', 'Update owning Lucene shard', 'Replicate across AZs'],
    ['Query phase', 'Coordinator scatters query to shard replicas', 'Shards return BM25 top IDs and scores', 'Coordinator merges global shortlist'],
    ['Fetch phase', 'Fetch shortlisted documents from owning shards', 'Rerank hydrated candidates', 'Return top results'],
  ],
  'se-4': [
    ['Build spatial index', 'Postgres POI updates', 'Split dense QuadTree nodes into four', 'Publish snapshot to query replicas'],
    ['Find nearby places', 'Locate leaf for user coordinates', 'Expand to nearby leaves within radius', 'Hydrate candidate details from Redis or DB', 'Filter and rank by distance'],
  ],
  'eda-cdc-cqrs': [
    ['Command', 'Order service', 'Commit order and outbox together in Postgres'],
    ['Event relay', 'Committed outbox in WAL', 'Debezium', 'Kafka topic keyed by order ID'],
    ['Projection and query', 'Projection consumer deduplicates events', 'Update read model', 'Query API reads projection'],
  ],
  'ed-1': [
    ['Commit together', 'App begins transaction', 'Insert order and outbox event', 'Commit both or roll back both'],
    ['Relay committed events', 'Postgres WAL', 'Debezium replication slot', 'Kafka record keyed by aggregate ID'],
    ['Handle redelivery', 'Consumer receives event', 'Apply side effect with durable event-ID deduplication'],
  ],
  'ed-2': [
    ['Merchant update', 'Catalog or inventory service', 'Commit update to authoritative Postgres'],
    ['Build search documents', 'Catalog, price and stock changes', 'Debezium + Kafka', 'Join latest entity data in Flink', 'Bulk index Elasticsearch'],
    ['Browse and buy', 'Browse via Elasticsearch', 'Checkout verifies live price and stock', 'Reserve inventory transactionally'],
  ],
  'ed-3': [
    ['Forward path', 'Orchestrator persists saga state', 'Reserve flight provisionally', 'Reserve hotel provisionally', 'Take payment and confirm reservations'],
    ['Hotel reservation fails', 'Orchestrator records failure', 'Enter compensating state', 'Retry idempotent CancelFlight', 'Mark saga compensated'],
  ],
  'ed-4': [
    ['Apply order transition', 'Customer, restaurant or courier command', 'Order FSM checks state and expected version', 'Commit new state and outbox event'],
    ['Dispatch driver', 'CDC publishes restaurant acceptance to Kafka by order ID', 'Dispatch matches driver based on prep ETA'],
    ['Settle or refund', 'CDC publishes delivery or cancellation to Kafka by order ID', 'Billing settles payout or issues refund'],
    ['Update customer tracking', 'Order events', 'Redis read projection', 'Push status over WebSocket or SSE'],
  ],
  'rate-limiting': [
    ['Traffic admission', 'Client request', 'Edge rate limiter', 'Priority admission under load', 'Service worker'],
    ['Overload response', 'Quota exceeded or service saturated', 'Return 429 for quota or 503 for overload'],
    ['Async work', 'Producer appends to bounded durable queue', 'Workers consume at downstream capacity', 'Queue pressure feeds back to producers'],
  ],
  'rl-1': [
    ['Gateway fast path', 'Route by user ID', 'Consume a local token', 'Forward if allowed; otherwise return 429 with Retry-After'],
    ['Refill local allocation', 'Gateway requests token batch', 'Regional Redis refills and debits shared bucket atomically', 'Gateway spends granted tokens locally'],
    ['Redis unavailable', 'Gateway uses conservative local limits', 'Resume shared leasing on recovery'],
  ],
  'rl-2': [
    ['Control retries', 'Client sets request deadline', 'Retry within budget with backoff and jitter', 'Circuit breaker stops calls while unhealthy'],
    ['Protect critical work', 'Gateway classifies priority', 'Shed low-priority traffic when saturated', 'Admit checkout within capacity'],
    ['Bound wasted work', 'Use bounded queue and drop overly delayed requests', 'Propagate remaining deadline', 'Abort expired work before DB access'],
  ],
  'rl-3': [
    ['Steady state', 'Producer appends to Kafka', 'Consumer pulls a bounded batch', 'Sink persists batch', 'Commit corresponding offsets'],
    ['Sink slows down', 'Consumer pauses partition fetches', 'Keep group heartbeats active', 'Resume after queue drains'],
    ['Poison record', 'Consumer isolates bad event', 'Persist to dead-letter queue', 'Advance offset after durable handoff'],
  ],
  'rl-4': [
    ['Join waiting room', 'Fan opens CDN page', 'Verify login and bot checks', 'Issue signed queue position'],
    ['Poll status', 'Controller publishes now-serving cutoff to CDN', 'Browser polls shared status at edge'],
    ['Admit and book', 'Eligible fan exchanges queue token', 'Checkout validates short-lived admission JWT', 'Seat service handles reservation'],
  ],
  'multi-region-dr': [
    ['Regional serving', 'Anycast or GeoDNS', 'Healthy regional cell router', 'Local cell compute, cache and DB'],
    ['Data replication', 'Home-region writes', 'Async replication', 'Remote read replicas'],
    ['Recovery', 'Detect region outage', 'Evacuate traffic', 'Promote and fence write ownership where required'],
  ],
  'mr-1': [
    ['Read session or profile', 'Route to healthy regional edge', 'Verify JWT with cached JWKS and revocation state', 'Read local replica'],
    ['Write account change', 'Edge resolves home region from routing directory', 'Proxy to home-region primary', 'Replicate changes to read replicas'],
    ['Recover home region', 'Detect home-region failure', 'Promote eligible standby', 'Reroute writes to the new primary'],
    ['Revoke session', 'Publish revocation to Kafka', 'Update regional Redis until JWT expiry'],
  ],
  'mr-2': [
    ['Tenant request', 'Router extracts tenant ID', 'Resolve cell using local assignment map', 'Serve from assigned cell with private compute, DB, cache and brokers'],
    ['Control plane', 'Publish tenant-to-cell mapping', 'Routers retain last known mapping during outages'],
    ['Roll out changes', 'Deploy to canary cell', 'Expand in waves if metrics pass', 'Halt and roll back on errors'],
  ],
  'mr-3': [
    ['Residency routing', 'Resolve workspace residency region', 'Route to EU workspace cell', 'Keep PII, data stores and logs in-region'],
    ['Cross-region workspace read', 'US browser requests EU workspace', 'US edge proxies over mTLS', 'EU cell authorizes and reads', 'Stream response without US disk caching'],
    ['Global references', 'Regional PII vault resolves identity', 'Global services reference opaque user IDs'],
  ],
  'mr-4': [
    ['Bookmark state', 'Write locally at LOCAL_QUORUM', 'Replicate asynchronously', 'Restore playback position in another region'],
    ['Evacuate US-East', 'Health checks mark region unhealthy', 'GeoDNS shifts fresh traffic to healthy regions'],
    ['Handle cached DNS', 'Healthy edge receives lingering US-East traffic', 'Proxy over backbone to US-West'],
    ['Protect playback', 'Surviving regions use prewarmed headroom', 'Shed expensive recommendations', 'Prioritize authentication and playback start'],
  ],
  'stream-processing': [
    ['Live path', 'Edge events', 'Partitioned Kafka log', 'Event-time windows + watermark', 'Merge partial aggregates', 'Update serving store'],
    ['Late events', 'Window processor identifies late arrivals', 'Emit corrections or queue reconciliation'],
    ['Replay', 'Archive raw events', 'Replay or backfill into corrected aggregates'],
  ],
  'sp-1': [
    ['Capture clicks', 'Validate click at edge', 'Append to Kafka', 'Archive raw events in S3'],
    ['Live reporting', 'Deduplicate by click ID', 'Aggregate salted ad windows in parallel', 'Merge by ad + window', 'Upsert OLAP totals'],
    ['Late data and billing', 'Route post-watermark clicks to correction output', 'Reconcile against raw archive', 'Finalize billing ledger'],
  ],
  'sp-2': [
    ['Build features asynchronously', 'Transaction events', 'Kafka + Flink rolling windows', 'Online feature store'],
    ['Score checkout synchronously', 'Checkout calls fraud service', 'Fetch user/card/device features in parallel', 'Apply rules and live model', 'Allow, step up or decline'],
    ['Model timeout', 'Fraud service hits model deadline', 'Use rules-only decision'],
    ['Evaluate a new model', 'Score asynchronously in shadow mode', 'Log prediction for evaluation'],
  ],
  'sp-3': [
    ['Schedule crawl', 'Seed or discovered URL', 'Canonicalize and deduplicate', 'Prioritize in URL frontier', 'Wait for host’s robots and rate limits'],
    ['Fetch and store', 'Fetcher claims ready URL', 'Resolve DNS and fetch page', 'Archive raw HTML'],
    ['Discover links', 'Parse page and check near-duplicate content', 'Extract links within depth and host budgets', 'Send URLs back to frontier'],
  ],
  'sp-4': [
    ['Collect views', 'Edge batches view events', 'Kafka', 'Flink window partials keyed by salted video ID'],
    ['Live counts', 'Merge salted counts by video', 'Upsert totals to ClickHouse or Cassandra'],
    ['Unique viewers', 'Build per-video HyperLogLog sketches', 'Merge sketches to estimate unique viewers'],
    ['Trending by country', 'Local sliding-window sketches emit candidate videos', 'Merge candidates per country', 'Publish top 100 to Redis'],
  ],
  'consensus-locking': [
    ['Acquire authority', 'Worker requests lease from quorum', 'Quorum issues monotonically increasing token'],
    ['Fence stale writes', 'New worker writes with token 34', 'Storage atomically writes and records token 34', 'Storage rejects old worker’s token 33'],
    ['Deduplicate retries', 'Client retries with same operation key', 'Durable key lookup returns stored outcome or in-progress state'],
  ],
  'cl-1': [
    ['First payment attempt', 'Client sends stable idempotency key', 'Create IN_PROGRESS record under unique key', 'Call payment provider with same key'],
    ['Duplicate attempt', 'Look up existing key', 'Return prior result or in-progress response'],
    ['Timeout and settlement', 'Record unknown outcome', 'Reconcile via provider query or webhook', 'Finalize state and append ledger entries once'],
  ],
  'cl-2': [
    ['Timeline', 'Worker 1 acquires etcd lease with token 33', 'Worker 1 pauses and lease expires', 'Worker 2 acquires lease with token 34'],
    ['New owner writes', 'Storage receives token 34', 'Commit mutation and advance fence atomically'],
    ['Old owner resumes', 'Storage receives token 33', 'Reject because 33 is below stored fence 34'],
  ],
  'cl-3': [
    ['Elect leader', 'Candidates attempt CAS on leased etcd key', 'Quorum grants lease to winner', 'Leader renews; followers watch key'],
    ['Recover from partition', 'Old leader loses access to quorum', 'Lease expires', 'Majority elects new leader with higher revision'],
    ['Fence dispatch', 'New leader advances sink’s fence', 'Sink validates revision on job dispatch', 'Reject delayed commands from former leader'],
  ],
  'cl-4': [
    ['Hold seat', 'Many users select one seat', 'Redis SET NX with hold token and TTL', 'One user proceeds; remaining attempts fail'],
    ['Book after payment', 'Payment succeeds', 'Insert booking in Postgres under unique event + seat constraint', 'Confirm winner; refund if booking conflicts'],
    ['Update seat map', 'Hold, expiry and booking events', 'Refresh Redis seat-map projection'],
  ],
  'realtime-comms': [
    ['Send', 'Sender WebSocket', 'Gateway + chat service', 'Persist message in channel store', 'ACK sender'],
    ['Deliver online', 'Fan-out resolves active devices', 'Gateway topics', 'Recipient WebSockets'],
    ['Recover delivery', 'Notify offline device', 'Reconnect with last received message ID', 'Fetch missing messages from durable history'],
  ],
  'rc-1': [
    ['Register connection', 'Device opens WebSocket', 'Gateway updates Redis device-to-gateway mapping with TTL'],
    ['Send and acknowledge', 'Alice sends message', 'Chat service assigns channel message ID', 'Persist in ScyllaDB', 'ACK Alice'],
    ['Direct or small group', 'Fan-out looks up recipient device gateways', 'Publish to gateway topics', 'Deliver to online devices or send offline push'],
    ['Large channel', 'Publish to shared channel topic', 'Subscribed gateways deliver to active devices'],
    ['Catch up after reconnect', 'Device sends per-channel cursor', 'Read missed messages from ScyllaDB'],
  ],
  'rc-2': [
    ['Apply concurrent edits', 'Clients send optimistic operations', 'Route by document ID to same coordinator', 'Transform by revision (OT) or merge by ID (CRDT)', 'Persist operation and broadcast delta'],
    ['Compact and rejoin', 'Compact operation log into snapshot', 'Joining client loads snapshot', 'Replay operations after snapshot revision'],
  ],
  'rc-3': [
    ['Shape incoming chat', 'Viewer sends message', 'Room aggregator prioritizes moderators and samples excess traffic', 'Bundle accepted messages every 200 ms'],
    ['Fan out', 'Root broadcasts one compressed frame', 'Regional relays distribute frame', 'Edge gateways stream over SSE or WebSocket', 'Viewers receive batches'],
  ],
  'rc-4': [
    ['Record presence', 'WebSocket heartbeat every 20 seconds', 'Presence service refreshes 45-second Redis TTL', 'Mark offline on expiry'],
    ['Read visible users', 'Client opens chat or scrolls roster', 'Subscribe for small lists or batch-fetch visible user IDs', 'Read presence from Redis'],
    ['Typing', 'Client sends throttled typing signal', 'Gateway relays to conversation participants', 'Receiver clears after 5 seconds of silence'],
  ],
  'distributed-scheduling': [
    ['Schedule', 'Persist future job by time bucket and shard', 'Leased poller selects near-term work', 'Release due jobs to execution queue'],
    ['Execute', 'Worker claims job and runs idempotently', 'ACK on success'],
    ['Recover unacknowledged work', 'Visibility timeout or consumer recovery', 'Redeliver', 'Dead-letter if retries are exhausted'],
    ['Resume workflow', 'Persist workflow events and durable timers', 'Rebuild state by replaying history', 'Resume at next runnable step'],
  ],
  'ds-1': [
    ['Persist schedule', 'Submit job or cron occurrence', 'Write run_at and job ID to time-bucket shard'],
    ['Dispatch due work', 'Poller leases bucket shard', 'Load near-term jobs into timing wheel', 'Enqueue jobs when due'],
    ['Execute and recover', 'Worker claims and executes by job ID', 'ACK success; redeliver after timeout', 'Dead-letter after retry limit'],
  ],
  'ds-2': [
    ['Schedule tasks', 'History service applies workflow transition', 'Append event to durable history', 'Matching queues workflow or activity task', 'Worker polls and reports completion to history'],
    ['Recover worker crash', 'New worker receives workflow task', 'Replay history', 'Reuse recorded activity result', 'Schedule next unfinished step'],
    ['Wait on timer', 'Persist TimerStarted and release worker', 'Timer becomes due', 'Record TimerFired and enqueue workflow task'],
  ],
  'ds-3': [
    ['Queue by tenant', 'Ingress routes jobs by tenant ID', 'Persist in tenant’s logical queue', 'Add tenant to ready ring'],
    ['Dispatch fairly', 'Weighted scheduler rotates among ready tenants', 'Check tenant in-flight cap', 'Dispatch batch to tenant’s assigned worker shards'],
    ['Release capacity', 'Worker completes job', 'Decrement tenant in-flight count', 'Make remaining work eligible for next round'],
  ],
  'ds-4': [
    ['Renew subscription', 'Jitter renewals across billing window', 'Derive stable invoice key from subscription and cycle', 'Create invoice once', 'Charge through issuer rate limiter with stable key'],
    ['Retry failed invoice', 'Start durable workflow for invoice', 'Wait until next retry or card update', 'Retry payment', 'Suspend subscription after retries are exhausted'],
    ['Settle proceeds', 'Successful charge is recorded', 'Schedule payout for settled balance', 'Reconcile payout status with provider'],
  ],
};

function renderHldDiagram(id, title) {
  const lanes = HLD_DIAGRAMS[id].map(([label, ...steps]) => `
    <div class="hld-flow">
      <div class="hld-flow-label">${escapeHtml(label)}</div>
      <ol class="hld-flow-steps" aria-label="${escapeHtml(label)}">
        ${steps.map((step, index) => `<li>
          ${index ? '<svg class="hld-flow-arrow" viewBox="0 0 20 12" aria-hidden="true"><path d="M2 6h15m-5-4 5 4-5 4"/></svg>' : ''}
          <span>${escapeHtml(step)}</span>
        </li>`).join('')}
      </ol>
    </div>`).join('');

  return `<div class="hld-diagram" role="group" aria-label="${escapeHtml(title)}">
    ${id === 'consistent-hashing' ? renderHashRing() : ''}
    ${id === 'consistent-hashing' || id === 'ch-1' ? renderQuorum(id) : renderDesignMap(id, HLD_TOPOLOGIES[id])}
    <details><summary class="cursor-pointer text-sm font-semibold text-cyan-300">Request and recovery flows</summary>
      <div class="grid gap-3 mt-3">${lanes}</div>
    </details>
  </div>`;
}

function formatHldDiagram(id) {
  const ring = id === 'consistent-hashing'
    ? 'Ring order: A (v0) → Key 1 → B (v0) → Key 2 → C (v0) → C (v1) → A (v0)\n\n'
    : '';
  const design = HLD_TOPOLOGIES[id];
  const architecture = design ? design.title + "\n" + design.note + "\n" + design.edges.map(edge => {
    const [a, b, ...label] = edge.split(" ");
    return design.nodes[a].split("|")[0].replace(/^[+!?]/, "") + " → " + design.nodes[b].split("|")[0].replace(/^[+!?]/, "") + " (" + label.join(" ").replace(/ (bottom|left)$/, "") + ")";
  }).join("\n") : quorumDescription;
  return ring + architecture + "\n\n" + HLD_DIAGRAMS[id].map(([label, ...steps]) =>
    label + '\n' + steps.join(' → ')
  ).join('\n\n');
}

function renderHashRing() {
  return `<svg class="hld-hash-ring" viewBox="0 0 340 264" role="img" aria-label="Clockwise hash ring. Key 1 belongs to node B, and key 2 belongs to node C. Node C appears twice as virtual nodes.">
    <defs>
      <marker id="hld-ring-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M0 0 L10 5 L0 10 Z" fill="#67e8f9"/>
      </marker>
    </defs>
    <circle cx="170" cy="132" r="93" fill="none" stroke="#3c7187" stroke-width="3"/>
    <path d="M240 73 A93 93 0 0 1 262 120 M231 200 A93 93 0 0 1 182 224" fill="none" stroke="#67e8f9" stroke-width="2" marker-end="url(#hld-ring-arrow)"/>
    <g fill="#a5b4fc">
      <circle cx="170" cy="39" r="5"/><circle cx="263" cy="132" r="5"/>
      <circle cx="170" cy="225" r="5"/><circle cx="77" cy="132" r="5"/>
    </g>
    <g fill="#67e8f9">
      <circle cx="236" cy="66" r="5"/><circle cx="236" cy="198" r="5"/>
    </g>
    <g fill="#e0f2fe" font-size="13" text-anchor="middle">
      <text x="170" y="24">Node A · v0</text><text x="302" y="136">B · v0</text>
      <text x="170" y="250">Node C · v0</text><text x="40" y="136">C · v1</text>
      <text x="265" y="61">Key 1</text><text x="265" y="215">Key 2</text>
      <text x="170" y="126">Hash ring</text><text x="170" y="145">Clockwise</text>
    </g>
  </svg>`;
}
