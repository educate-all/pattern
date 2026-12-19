// Positions are column + row. Each node has a title and optional detail.
// Prefixes identify decisions (?), successful outcomes (+) and alternate paths (!).
const LLD_DESIGNS = {
  'state-machine': {
    title: 'Seat lifecycle · one reservation at a time',
    note: 'The same confirm event has different outcomes depending on ownership and time. Evaluate both guards while holding the seat lock.',
    states: true,
    nodes: {
      A1: 'Available|No owner', B1: 'Held|Owner + deadline', C1: '!Reject confirm|Keep original hold',
      A2: '!Released|Clear owner', B2: '?Check deadline|Now ≤ deadline?', C2: '+Booked|Final sale'
    },
    edges: ['A1 B1 hold','B1 C1 not owner','B1 B2 confirm by owner','B2 C2 yes','B2 A2 expired','B1 A2 release','A2 A1 reset']
  },
  'order-payment-lifecycle': {
    title: 'Order states · payment, cancellation and refund',
    note: 'Read from Created. A timeout while payment is pending issues Cancel. Once paid, cancellation starts a refund. Only the refund callback closes it.',
    states: true,
    nodes: {
      A1: 'Created|New order', B1: 'Payment pending|PaymentRequested', C1: '+Paid|OrderPaid',
      A2: '!Cancelled|No fulfillment', B2: '!Refund pending|RefundInitiated', C2: '+Fulfilled|OrderFulfilled',
      B3: '+Refunded|OrderRefunded'
    },
    edges: ['A1 B1 start','A1 A2 cancel','B1 C1 success','B1 A2 payment failed / cancel','C1 C2 fulfill','C1 B2 cancel','B2 B3 refund completed'],
    race: [
      ['Payment wins', 'Payment commits PAID at v5. Cancel loses the version check, reloads v5 and requests a refund.'],
      ['Cancel wins', 'Cancel commits CANCELLED at v5. Reconcile a late capture with the payment provider and compensate it without reopening the order.'],
      ['Webhook repeats', 'Look up the event ID before applying a transition. Return the stored outcome without publishing a second outbox event.']
    ]
  },
  'multi-elevator-dispatch': {
    title: 'Hall call dispatch and car control',
    note: 'The controller assigns hall calls. Each car owns its two ordered stop queues. Cabin buttons add stops directly to that car.',
    nodes: {
      A1: 'Hall call|6 ↑', B1: 'Controller|Pending calls', C1: '!Maintenance|Requeue calls',
      A2: 'Car snapshots|Floor + direction', B2: '?Dispatch strategy|Eligible cars?', C2: '!Wait|No car available',
      A3: 'Car 1 · moving up|4 → 6 → 9', B3: 'Car 2 · moving down|8 → 3', C3: '!Emergency|All cars stop',
      A4: '+Door open|Serve floor 6', B4: 'Cabin button|Car 2 · floor 3'
    },
    edges: ['A1 B1 request','C1 B1 requeue','B1 B2 assign','A2 B2 score','B2 C2 none','B2 A3 best ETA','B2 B3 other calls','B4 B3 insert stop','A3 A4 arrive','C3 B3 override']
  },
  'distributed-approval-workflow': {
    title: 'One stage · concurrent votes and an SLA timer',
    note: 'Only the active stage accepts votes. A unique reviewer key prevents double counting. A version check serializes the timer and the vote that reaches quorum.',
    nodes: {
      A1: 'Reviewer A|Approve', B1: 'Stage instance|2 of 3 required', C1: 'Reviewer B|Approve',
      A2: '!Duplicate|Ignore vote', B2: '?Vote ledger|Distinct approvals', C2: '!Rejected|Close workflow',
      A3: '!Escalate|Notify delegate', B3: 'Waiting|Stage remains open', C3: '+Advance once|Start next stage'
    },
    edges: ['A1 B1 vote','C1 B1 vote','B1 B2 authorized','B2 A2 seen ID','B2 C2 veto','B2 B3 below quorum','B3 A3 timeout','B2 C3 quorum met']
  },
  'strategy-policy': {
    title: 'Policy selection and interchangeable limiters',
    note: 'A request captures one strategy reference. A concurrent configuration update replaces the registry entry for future requests. Both implementations return the same decision type.',
    nodes: {
      A1: 'Config update|New quota', B1: 'Tenant registry|Tenant → strategy', C1: 'API handler|Tenant + cost',
      B2: '?Limit strategy|tryAcquire(cost)',
      A3: 'Token bucket|Balance + clock', C3: 'Sliding window|Timestamp log',
      B4: '+Decision|Allow or retry delay'
    },
    edges: ['A1 B1 swap','C1 B1 resolve','B1 B2 snapshot','B2 A3 burst policy','B2 C3 strict window','A3 B4 result','C3 B4 result']
  },
  'multi-tenant-rate-limiter': {
    title: 'Two callers contend for one token',
    note: 'Assume no time elapses between arrivals. The tenant lock covers refill, comparison and debit. A different tenant can proceed concurrently.',
    nodes: {
      A1: 'Request 1|Tenant A · cost 1', B1: 'Tenant A lock|Serialize access', C1: 'Request 2|Tenant A · cost 1',
      A2: 'Clock|2 tokens / sec', B2: '?Refill and test|Balance ≥ cost?', C2: '!Deny second|Retry in 500 ms',
      B3: '+Allow first|Debit 1 → 0', A3: 'Tenant B lock|Separate balance', C3: 'Release A lock|Next caller enters'
    },
    edges: ['A1 B1 enters','C1 B1 waits','B1 B2 one at a time','A2 B2 elapsed','B2 C2 empty','B2 B3 sufficient','B3 C3 unlock','C2 C3 unlock','A2 A3 independent refill']
  },
  'dynamic-pricing-engine': {
    title: 'Rule composition · one winner per promotion group',
    note: 'Both promotions evaluate the same subtotal. Add only the winning adjustment to the receipt. An unmatched group leaves the subtotal intact.',
    nodes: {
      A1: 'Pricing context|Base 100', B1: 'Surge rule|× 1.5', C1: 'Subtotal|150',
      A2: 'Coupon A|Save 15', B2: 'Promo group|Snapshot 150', C2: 'Coupon B|Save 20',
      A3: '!No match|Keep 150', B3: '?Best saving|Compare deltas', C3: '+Receipt|150 − 20 = 130'
    },
    edges: ['A1 B1 demand','B1 C1 apply','C1 B2 freeze','B2 A2 evaluate','B2 C2 evaluate','A2 B3 −15','C2 B3 −20','B3 A3 none','B3 C3 B wins']
  },
  'l7-load-balancer': {
    title: 'Routing plane and background health checks',
    note: 'Health checks publish a fresh list without changing the list already held by a request. Release the selected backend’s in-flight count on both success and timeout.',
    nodes: {
      A1: 'HTTP request|Host + path', B1: 'Route table|Match service', C1: '!404|Unknown route',
      A2: '!503|No healthy nodes', B2: '?Backend pool|Healthy snapshot', C2: 'Health monitor|Probe A and B',
      A3: 'Backend A|2 in flight', B3: '?Least loaded|Compare counters', C3: 'Backend B|5 in flight',
      A4: '+Forward to A|Increment to 3', B4: 'Finally|Decrement to 2', C4: '!Timeout|Report failure'
    },
    edges: ['A1 B1 lookup','B1 C1 miss','B1 B2 matched','C2 B2 publish','B2 A2 empty','B2 B3 candidates','A3 B3 load','C3 B3 load','B3 A4 select A','A4 B4 complete','C4 B4 cleanup','A4 C4 timeout bottom']
  },
  'concurrency-locking': {
    title: 'Contended seats · lock ordering and atomic updates',
    note: 'Both threads acquire the lower seat ID first. A thread waiting for A cannot already hold B. This removes the circular wait for these two resources.',
    nodes: {
      A1: 'Thread 1|Requests A, B', B1: 'Canonical order|A before B', C1: 'Thread 2|Requests B, A',
      A2: 'Lock B|Hold A and B', B2: '?Lock A|Single owner', C2: '!Wait for A|Holds no locks',
      A3: '?Validate pair|Both available?', B3: '!Abort|Change neither', C3: 'Release B then A|Wake waiter',
      A4: '+Commit pair|Update both', B4: 'After commit|Locks still held'
    },
    edges: ['A1 B1 sort','C1 B1 sort','B1 B2 acquire','B2 A2 winner','B2 C2 busy','A2 A3 inspect','A3 B3 no','B3 C3 finally','C3 C2 signal','A3 A4 yes','A4 B4 done','B4 C3 finally']
  },
  'ticket-booking-engine': {
    title: 'Seat pair A + B · hold, confirm or release',
    note: 'The first lock scope creates the hold. The second checks ownership and expiry after payment. A late payment cannot overwrite a new reservation.',
    nodes: {
      A1: 'Checkout|Request B, A', B1: '?Lock A then B|Both available?', C1: '!Conflict|Leave both intact',
      A2: 'Payment provider|No seat locks held', B2: 'Held|Owner U · 5 min', C2: '!Release|Make pair available',
      A3: '!Late capture|Reconcile payment', B3: '?Relock pair|Owner + TTL valid?', C3: '+Booked|Confirm both'
    },
    edges: ['A1 B1 sort IDs','B1 C1 no','B1 B2 yes · hold then unlock','B2 A2 charge','B2 C2 cancel','A2 B3 paid','B3 A3 no','B3 C3 yes']
  },
  'thread-safe-lru-ttl': {
    title: 'Segment ownership and cache entry lifecycle',
    note: 'The hash map and list point to the same entries. Reads that promote a node are writes to the list. Eviction order is local to the segment.',
    nodes: {
      A1: 'Segment 1|Independent lock', B1: 'get(key)|Hash and mask', C1: 'Segment 0|Lock + map + list',
      A2: '!Miss|Return empty', B2: '?Map lookup|Entry present?', C2: '?TTL check|Past deadline?',
      A3: 'LRU tail|Evict on overflow', B3: '!Unlink entry|Delete map key', C3: '+MRU head|Promote and return'
    },
    edges: ['B1 A1 shard 1','C1 B2 lock','B2 A2 absent','B2 C2 found','C2 B3 expired','B3 A2 miss','C2 C3 live','A3 B3 evict','B1 C1 shard 0']
  },
  'in-memory-pubsub': {
    title: 'Shared topic log · independent consumer cursors',
    note: 'Append under the topic lock and wake readers. Run callbacks outside that lock. A slow subscriber can replay a retained offset without rewinding anyone else.',
    nodes: {
      A1: 'Publisher|Append event', B1: 'Topic log|Offsets 7, 8, 9', C1: 'Idle readers|Await new data',
      A2: 'Worker A|Read 7', C2: 'Worker B|Read 7',
      A3: '+Ack 7|Next offset 8', B3: 'Callback executor|Independent jobs', C3: '!Failure at 7|Keep offset 7',
      A4: '+Read 8|Group A advances', C4: 'Retry 7|Group B only'
    },
    edges: ['A1 B1 append','B1 C1 signal','B1 A2 pull','B1 C2 pull','A2 B3 submit','C2 B3 submit','B3 A3 A succeeds','B3 C3 B fails','A3 A4 continue','C3 C4 backoff']
  },
  'chain-pipeline': {
    title: 'Nested middleware · calls descend, responses unwind',
    note: 'Follow the left side down and the right side up. A short circuit skips every inner handler. Outer finally blocks still run on exceptions.',
    nodes: {
      A1: 'Trace|Start timer', C1: '+Response|Status + duration',
      A2: '?Auth|Check identity', B2: '!401|Reject token', C2: 'Trace cleanup|Stop timer',
      A3: '?Quota|Check allowance', B3: '!429|Limit exceeded', C3: 'Return status|Unwind stack',
      A4: 'Proxy|Send upstream', C4: 'Upstream result|Response body'
    },
    edges: ['A1 A2 next()','A2 B2 invalid','B2 C2 return','A2 A3 next()','A3 B3 deny','B3 C3 return','A3 A4 next()','A4 C4 reply or mapped error','C4 C3 resolve','C3 C2 finally','C2 C1 finish']
  },
  'api-gateway-pipeline': {
    title: 'Gateway dispatch · one request context',
    note: 'Each next() advances the index. Guard against repeated calls to prevent sending the request twice. All exits, including 429 and proxy errors, unwind through telemetry.',
    nodes: {
      A1: 'Telemetry|Start trace', B1: '?JWT auth|Valid token?', C1: '!401|No proxy call',
      A2: '!429|Retry later', B2: '?Rate limiter|Quota left?', C2: 'Finally|Record latency',
      A3: '!Proxy failure|Map upstream error', B3: 'Proxy|Await upstream', C3: '+Response|Status and body'
    },
    edges: ['A1 B1 next()','B1 C1 no','B1 B2 set principal','B2 A2 no','B2 B3 next()','B3 A3 throws','B3 C3 success','C3 C2 return','C1 C2 return']
  },
  'fraud-detection-pipeline': {
    title: 'Risk checks · stop as soon as a block is final',
    note: 'Example thresholds are 50 for review and 80 for blocking. With nonnegative contributions, reaching 80 makes later model calls unnecessary.',
    nodes: {
      A1: 'Transaction|Score 0', B1: '?Blocklist|Known bad actor?', C1: '!Hard block|Record reason',
      A2: 'Model|Add risk score', B2: '?Velocity|Total ≥ 80?', C2: '!Decline|Skip later rules',
      A3: '+Allow|Below 50', B3: '?Final score|Compare thresholds', C3: 'Manual review|50 to 79'
    },
    edges: ['A1 B1 screen','B1 C1 yes','B1 B2 no · add velocity','B2 C2 yes','B2 A2 no','A2 B3 accumulate','B3 A3 < 50','B3 C3 50–79','B3 C2 ≥ 80']
  },
  'composite-command-dag': {
    title: 'Ownership tree and dependency graph',
    note: 'On the left, a folder owns each child. On the right, arrows mean “feeds into”. A change to A1 reaches C1 by two routes, so schedule C1 only after B1 is ready.',
    nodes: {
      A1: 'Directory|/reports', B1: 'Edit command|Old + new input', C1: 'Undo stack|Reversible edits',
      A2: 'File|summary.csv', B2: 'A1|Source value', C2: 'B1|Uses A1',
      A3: 'Directory|/reports/archive', C3: '+C1|Uses A1 and B1'
    },
    edges: ['A1 A2 owns','B1 C1 push','B1 B2 execute','B2 C2 input','B2 C3 direct input','C2 C3 derived input','A1 A3 owns left']
  },
  'reactive-spreadsheet': {
    title: 'Formula edit and recalculation graph',
    note: 'The lower triangle shows dependencies in evaluation order. Count each upstream cell once for scheduling, even when a formula reads it twice.',
    nodes: {
      A1: 'Edit command|Save old input', B1: '?Cycle check|Proposed references', C1: '!Reject A1 = C1|Keep graph intact',
      A2: 'Undo stack|Restore on undo', B2: 'Commit edit|Update both indexes',
      A3: 'A1 = 3|Edited source', B3: 'B1 = A1 + A1|Value 6', B4: '+C1 = A1 + B1|Value 9'
    },
    edges: ['A1 B1 validate','B1 C1 cycle','B1 B2 acyclic','B2 A2 push','B2 A3 recalculate','A3 B3 feeds','A3 B4 direct','B3 B4 last input ready']
  },
  'in-memory-filesystem': {
    title: 'Recursive search · permissions before filters',
    note: 'Directory nodes own children. Prune restricted subtrees before walking them. On visible files, combine predicates without changing the traversal.',
    nodes: {
      B1: 'Directory /|Search recursively',
      A2: 'Directory /public|Traversal allowed', C2: '!Directory /private|Access denied',
      A3: 'File · notes.txt|12 KB', B3: '?Search filter|.txt AND ≥ 10 KB', C3: '!Prune subtree|No names exposed',
      A4: 'File · draft.txt|2 KB', B4: '!Skip draft.txt|Too small', C4: '+Return notes.txt|Both tests pass'
    },
    edges: ['B1 A2 visit','B1 C2 check ACL','C2 C3 stop','A2 A3 child','A3 B3 test','A2 A4 child left','A4 B3 test','B3 B4 false','B3 C4 true']
  },
  'object-pool': {
    title: 'Resource lifecycle · bounded capacity',
    note: 'Pending creations count toward the limit. A lease gives one borrower exclusive use. Wake a waiter when a resource becomes idle or capacity is freed.',
    states: true,
    nodes: {
      A1: 'Acquire|Deadline set', B1: '?Pool lock|Idle or spare slot?', C1: '!Wait|Until signal / timeout',
      A2: 'Idle resource|Ready to borrow', B2: 'Creating|Slot reserved', C2: '!Free slot|Decrement count',
      A3: 'Leased|One borrower', B3: '?Validate return|Reset succeeded?', C3: '!Discard|Close resource'
    },
    edges: ['A1 B1 borrow','B1 C1 full','B1 A2 reuse','B1 B2 reserve','B2 C2 failed','B2 A2 opened','A2 A3 grant','A3 B3 close','B3 A2 healthy','B3 C3 broken','C3 C2 removed','C2 C1 signal']
  },
  'db-connection-pool': {
    title: 'Borrow under contention · reserve before opening',
    note: 'Protect queue and counters with one lock. Open the physical connection outside that lock. On wake-up, recheck capacity using the original deadline.',
    nodes: {
      A1: 'Borrower A|Requests connection', B1: '?Pool lock|Idle queue empty?', C1: 'Borrower B|Same pool',
      A2: 'Idle queue|Remove one', B2: '?Capacity|Count < maximum?', C2: '!Condition wait|Timeout → error',
      A3: '+Lease|Close once', B3: 'Open connection|Outside lock', C3: '!Open failed|Undo reservation',
      A4: '?Return check|Reset and validate', B4: '+Enqueue idle|Signal waiter', C4: '!Retire broken|Free slot + signal'
    },
    edges: ['A1 B1 lock','C1 B1 lock','B1 A2 no','A2 A3 valid','B1 B2 yes','B2 C2 full','B2 B3 reserve + unlock','B3 A3 success','B3 C3 error','C3 C2 signal','A3 A4 close','A4 B4 healthy','A4 C4 broken bottom']
  }
};

function renderDesign(id) {
  return renderDesignMap(id, LLD_DESIGNS[id]);
}
