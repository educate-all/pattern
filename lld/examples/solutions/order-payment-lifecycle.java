import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

enum OrderState { CREATED, PAYMENT_PENDING, PAID, FULFILLED, CANCELLED, REFUND_PENDING, REFUNDED }

enum OrderEvent {
    START_PAYMENT,
    PAYMENT_SUCCEEDED,
    PAYMENT_FAILED,
    FULFILL,
    CANCEL,
    REFUND_COMPLETED
}

final class Order {
    final String id;
    OrderState state;
    long version;
    final Set<String> processedIdempotencyKeys = ConcurrentHashMap.newKeySet();
    final List<String> auditLog = new ArrayList<>();

    Order(String id) {
        this.id = id;
        this.state = OrderState.CREATED;
        this.version = 0L;
    }
}

final class TransitionRule {
    final OrderState nextState;
    final String outboxEventType;

    TransitionRule(OrderState nextState, String outboxEventType) {
        this.nextState = nextState;
        this.outboxEventType = outboxEventType;
    }
}

public class OrderLifecycleEngine {
    private final Map<OrderState, Map<OrderEvent, TransitionRule>> transitions =
        new EnumMap<>(OrderState.class);
    private final Map<String, Order> store = new ConcurrentHashMap<>();

    public OrderLifecycleEngine() {
        register(OrderState.CREATED, OrderEvent.START_PAYMENT, OrderState.PAYMENT_PENDING,
            "PaymentRequested");
        register(OrderState.CREATED, OrderEvent.CANCEL, OrderState.CANCELLED, "OrderCancelled");
        register(
            OrderState.PAYMENT_PENDING, OrderEvent.PAYMENT_SUCCEEDED, OrderState.PAID, "OrderPaid");
        register(OrderState.PAYMENT_PENDING, OrderEvent.PAYMENT_FAILED, OrderState.CANCELLED,
            "PaymentFailed");
        register(
            OrderState.PAYMENT_PENDING, OrderEvent.CANCEL, OrderState.CANCELLED, "OrderCancelled");
        register(OrderState.PAID, OrderEvent.FULFILL, OrderState.FULFILLED, "OrderFulfilled");
        register(OrderState.PAID, OrderEvent.CANCEL, OrderState.REFUND_PENDING, "RefundInitiated");
        register(OrderState.REFUND_PENDING, OrderEvent.REFUND_COMPLETED, OrderState.REFUNDED,
            "OrderRefunded");
    }

    private void register(OrderState from, OrderEvent event, OrderState to, String outboxEvent) {
        transitions.computeIfAbsent(from, k -> new EnumMap<>(OrderEvent.class))
            .put(event, new TransitionRule(to, outboxEvent));
    }

    public OrderState applyEvent(String orderId, OrderEvent event, String idempotencyKey) {
        Order order = store.computeIfAbsent(orderId, Order::new);

        // Per-entity synchronization simulates row-level CAS in a DB transaction
        synchronized (order) {
            if (order.processedIdempotencyKeys.contains(idempotencyKey)) {
                return order.state; // Idempotent replay
            }

            Map<OrderEvent, TransitionRule> allowed = transitions.get(order.state);
            TransitionRule rule = (allowed != null) ? allowed.get(event) : null;
            if (rule == null) {
                throw new IllegalStateException(
                    "Invalid transition: " + order.state + " + " + event);
            }

            OrderState previous = order.state;
            order.state = rule.nextState;
            order.version++;
            order.processedIdempotencyKeys.add(idempotencyKey);
            order.auditLog.add(
                Instant.now() + " " + previous + " -> " + order.state + " via " + event);

            // Enqueue rule.outboxEventType atomically in same transaction
            return order.state;
        }
    }
}
