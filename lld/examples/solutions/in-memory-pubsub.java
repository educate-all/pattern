import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.*;
import java.util.function.Consumer;

final class EventMessage {
    final long offset;
    final String payload;
    EventMessage(long offset, String payload) {
        this.offset = offset;
        this.payload = payload;
    }
}

final class TopicLog {
    private final List<EventMessage> log = new ArrayList<>();
    private final ReentrantLock lock = new ReentrantLock();
    private final Condition newMessage = lock.newCondition();

    public long append(String payload) {
        lock.lock();
        try {
            long offset = log.size();
            log.add(new EventMessage(offset, payload));
            newMessage.signalAll();
            return offset;
        } finally {
            lock.unlock();
        }
    }

    public EventMessage awaitMessage(long offset) throws InterruptedException {
        lock.lock();
        try {
            while (offset >= log.size()) {
                newMessage.await();
            }
            return log.get((int) offset);
        } finally {
            lock.unlock();
        }
    }
}

public class InMemoryPubSub {
    private final ConcurrentHashMap<String, TopicLog> topics = new ConcurrentHashMap<>();
    private final ExecutorService workers = Executors.newCachedThreadPool();

    public void createTopic(String name) {
        topics.putIfAbsent(name, new TopicLog());
    }

    public long publish(String topicName, String payload) {
        TopicLog topic = topics.get(topicName);
        if (topic == null)
            throw new IllegalArgumentException("Unknown topic: " + topicName);
        return topic.append(payload);
    }

    public AtomicLong subscribe(String topicName, Consumer<EventMessage> handler) {
        TopicLog topic = topics.get(topicName);
        if (topic == null)
            throw new IllegalArgumentException("Unknown topic: " + topicName);
        AtomicLong offset = new AtomicLong(0);

        workers.submit(() -> {
            while (!Thread.currentThread().isInterrupted()) {
                try {
                    long current = offset.get();
                    EventMessage msg = topic.awaitMessage(current);
                    handler.accept(msg);
                    offset.compareAndSet(current, current + 1);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                } catch (Exception ex) {
                    // Dead-letter / retry policy hook so one bad message does not crash worker
                }
            }
        });
        return offset; // Caller can reset offset.set(0) for replay
    }
}
