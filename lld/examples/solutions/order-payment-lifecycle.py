from dataclasses import dataclass, field
from enum import Enum, auto
from threading import Lock


class State(Enum):
    CREATED = auto()
    PAYMENT_PENDING = auto()
    PAID = auto()
    FULFILLED = auto()
    CANCELLED = auto()
    REFUND_PENDING = auto()
    REFUNDED = auto()


class Event(Enum):
    START_PAYMENT = auto()
    PAYMENT_SUCCEEDED = auto()
    PAYMENT_FAILED = auto()
    FULFILL = auto()
    CANCEL = auto()
    REFUND_COMPLETED = auto()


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
            if key in order.keys:
                return order.state
            rule = self.rules.get((order.state, event))
            if rule is None:
                raise ValueError(f"invalid transition: {order.state} + {event}")
            previous, (order.state, outbox_event) = order.state, rule
            order.version += 1
            order.keys.add(key)
            order.audit.append((previous, order.state, event))
            # Persist state and outbox event in the same database transaction.
            return order.state
