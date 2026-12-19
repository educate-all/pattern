const LLD_EXAMPLES = {
  'state-machine': 'Start with a transition table. For a pending order, cancellation releases the reservation. For a paid order, the same command starts a refund. Give each row a guard, destination and emitted event. Test every missing row too. An invalid command must leave the version and event log unchanged.',
  'strategy-policy': 'A token bucket can admit a short burst while a sliding window caps the exact count over a rolling interval. Both can return an allow decision and retry delay. Let the tenant registry choose the algorithm once per request. When switching algorithms, decide how much previous usage carries over so a policy update cannot silently reset a quota.',
  'concurrency-locking': 'Write down the smallest operation that must appear indivisible. Holding seats A and B requires checking both before changing either. Acquire both locks in seat order, update the pair, then release in reverse order. Payment can take seconds, so represent the reservation with a timed hold and release the locks before contacting the provider.',
  'chain-pipeline': 'Place tracing outside authentication and the proxy inside it. A rejected request still gets a trace, but never reaches the proxy. Give each stage two choices, either finish the response or invoke the next stage once. Put cleanup in a finally block so a thrown exception also closes the trace.',
  'composite-command-dag': 'A directory owns its children, while a formula can share a dependency with many other formulas. Use tree traversal for ownership and a graph for shared references. Represent an edit as a command that retains the old input. Undo should run the same validation and recalculation as a fresh edit so derived values stay consistent.',
  'object-pool': 'With a limit of three, two checked-out connections and one connection still opening consume all capacity. Count a pending creation before releasing the lock for network I/O. A fourth caller must wait or time out. If opening fails, release the reservation and wake a waiter. Track pending, idle and borrowed counts separately to diagnose saturation.'
};

const LLD_FLOWS = {
  'order-payment-lifecycle': {
    check: 'Deliver the same payment webhook twice. Store its ID and result in the transaction with the order update. A retry should return the original result and produce only one OrderPaid row, even if the first response was lost.'
  },
  'multi-elevator-dispatch': {
    check: 'Take the assigned car offline before pickup. Keep the call pending until a car actually serves it. Tag assignments with a generation so a late acknowledgement from the old car cannot clear the replacement assignment.'
  },
  'distributed-approval-workflow': {
    check: 'Start with one approval and submit the remaining two concurrently. Enforce one vote per reviewer and stage instance. Only the transaction that closes the stage should enqueue the next stage, even when both votes satisfy quorum.'
  },
  'multi-tenant-rate-limiter': {
    check: 'Freeze the clock with one token left and race two requests. Exactly one should pass. At two tokens per second, a rejected unit request from an empty bucket can retry after 500 ms. Verify a second tenant still has its own balance.'
  },
  'dynamic-pricing-engine': {
    check: 'For the exclusive offers, expect 130. Calculate both savings from the same subtotal and apply only the winner. Reverse the rule registration order and verify the same total and winning rule ID. Define a stable tie-breaker for equal savings.'
  },
  'l7-load-balancer': {
    check: 'Remove a backend while a request is in flight. New selections should skip it. Keep the original node reference until completion so the request can decrement its in-flight count even on timeout. Verify the count returns to zero.'
  },
  'ticket-booking-engine': {
    check: 'Race requests for [A, B] and [B, A]. One should acquire the pair and the other should fail without a partial hold. Advance the clock beyond expiry and let a new user reserve both. A late confirmation from the first user must fail.'
  },
  'thread-safe-lru-ttl': {
    check: 'In a segment of capacity two, insert A and B, read A, then insert C. B should be evicted. Repeat with A expired before the read. A should disappear and B should survive. Check that every map entry owns exactly one list node.'
  },
  'in-memory-pubsub': {
    check: 'Block group B and publish another message. Group A should still consume offset 8. If B performed a side effect before failing, retrying can repeat it. Deduplicate by group, topic and offset at the destination.'
  },
  'api-gateway-pipeline': {
    check: 'Use a proxy that counts calls. Expect zero calls for missing credentials and one for a valid request within quota. Then make the proxy throw. The outer tracing middleware should record one completion even on that exception.'
  },
  'fraud-detection-pipeline': {
    check: 'Set the block threshold to 80 and return scores of 30 and 50. Expect a block at equality and zero calls to later checks. Early exit on score is sound if remaining rules cannot reduce the score or the policy makes crossing irreversible.'
  },
  'reactive-spreadsheet': {
    check: 'C1 depends on A1 directly and through B1. Count distinct upstream cells for scheduling, but retain both A1 terms when evaluating B1. Verify C1 runs once after B1. The rejected edit should preserve all values and undo history.'
  },
  'in-memory-filesystem': {
    check: 'Place matching files in a public folder and a restricted sibling. Search as an unprivileged user with a name and size filter. Only the public file should appear. Check that counts and pagination also exclude hidden matches.'
  },
  'db-connection-pool': {
    check: 'Use a pool of size one and force the first open to fail while another caller waits. The waiter should be able to open a replacement within its original timeout. Close that lease twice and verify only one idle connection is available.'
  }
};

function renderSolutionFlow(id) {
  const { check } = LLD_FLOWS[id];
  return `<section>
      ${renderDesign(id)}
      <div class="p-5">
        <h4 class="text-sm font-bold mb-1">How to test the design</h4>
        <p class="text-sm leading-relaxed">${escapeHtml(check)}</p>
      </div>
    </section>`;
}
