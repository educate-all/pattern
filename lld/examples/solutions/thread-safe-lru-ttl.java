import java.util.*;
import java.util.concurrent.locks.ReentrantLock;

public class ShardedLruCache<K, V> {
    private static final class Node<K, V> {
        final K key;
        V value;
        long expiryNanos;
        Node<K, V> prev, next;

        Node(K key, V value, long expiryNanos) {
            this.key = key;
            this.value = value;
            this.expiryNanos = expiryNanos;
        }
    }

    private static final class Segment<K, V> {
        private final int capacity;
        private final Map<K, Node<K, V>> map = new HashMap<>();
        private final Node<K, V> head = new Node<>(null, null, 0);
        private final Node<K, V> tail = new Node<>(null, null, 0);
        private final ReentrantLock lock = new ReentrantLock();

        Segment(int capacity) {
            this.capacity = Math.max(1, capacity);
            head.next = tail;
            tail.prev = head;
        }

        V get(K key) {
            lock.lock();
            try {
                Node<K, V> node = map.get(key);
                if (node == null)
                    return null;
                if (System.nanoTime() > node.expiryNanos) {
                    removeNode(node);
                    map.remove(key);
                    return null;
                }
                moveToFront(node);
                return node.value;
            } finally {
                lock.unlock();
            }
        }

        void put(K key, V value, long ttlMs) {
            long expiry = System.nanoTime() + ttlMs * 1_000_000L;
            lock.lock();
            try {
                Node<K, V> existing = map.get(key);
                if (existing != null) {
                    existing.value = value;
                    existing.expiryNanos = expiry;
                    moveToFront(existing);
                    return;
                }
                if (map.size() >= capacity) {
                    Node<K, V> lru = tail.prev;
                    if (lru != head) {
                        removeNode(lru);
                        map.remove(lru.key);
                    }
                }
                Node<K, V> fresh = new Node<>(key, value, expiry);
                addToFront(fresh);
                map.put(key, fresh);
            } finally {
                lock.unlock();
            }
        }

        private void moveToFront(Node<K, V> n) {
            removeNode(n);
            addToFront(n);
        }

        private void addToFront(Node<K, V> n) {
            n.next = head.next;
            n.prev = head;
            head.next.prev = n;
            head.next = n;
        }

        private void removeNode(Node<K, V> n) {
            n.prev.next = n.next;
            n.next.prev = n.prev;
        }
    }

    private final Segment<K, V>[] segments;
    private final int mask;

    @SuppressWarnings("unchecked")
    public ShardedLruCache(int totalCapacity, int numShardsPowerOfTwo) {
        this.segments = new Segment[numShardsPowerOfTwo];
        this.mask = numShardsPowerOfTwo - 1;
        int perShard = Math.max(1, totalCapacity / numShardsPowerOfTwo);
        for (int i = 0; i < numShardsPowerOfTwo; i++) {
            segments[i] = new Segment<>(perShard);
        }
    }

    private Segment<K, V> segmentFor(K key) {
        int h = key.hashCode();
        h ^= (h >>> 16);
        return segments[h & mask];
    }

    public V get(K key) {
        return segmentFor(key).get(key);
    }
    public void put(K key, V value, long ttlMs) {
        segmentFor(key).put(key, value, ttlMs);
    }
}
