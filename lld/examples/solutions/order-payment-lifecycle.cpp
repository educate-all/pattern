#include <bits/stdc++.h>
using namespace std;

enum class State { Created, PaymentPending, Paid, Fulfilled, Cancelled, RefundPending, Refunded };
enum class Event {
    StartPayment,
    PaymentSucceeded,
    PaymentFailed,
    Fulfill,
    Cancel,
    RefundCompleted
};
struct Order {
    State state = State::Created;
    uint64_t version = 0;
    unordered_set<string> keys;
    vector<string> audit;
    mutex lock;
};
struct Rule {
    State next;
    string outboxEvent;
};

class OrderLifecycleEngine {
    unordered_map<State, unordered_map<Event, Rule>> rules;
    mutex storeLock;
    unordered_map<string, shared_ptr<Order>> orders;
    shared_ptr<Order> get(const string& id) {
        lock_guard<mutex> g(storeLock);
        auto& p = orders[id];
        if (!p)
            p = make_shared<Order>();
        return p;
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
        auto order = get(id);
        lock_guard<mutex> g(order->lock);
        if (order->keys.count(key))
            return order->state;
        auto from = rules.find(order->state);
        if (from == rules.end() || !from->second.count(event))
            throw logic_error("invalid transition");
        State previous = order->state;
        const Rule& rule = from->second.at(event);
        order->state = rule.next;
        ++order->version;
        order->keys.insert(key);
        order->audit.push_back(to_string((int)previous) + " -> " + to_string((int)order->state));
        // Persist state, idempotency key, audit, and outbox event atomically.
        return order->state;
    }
};
