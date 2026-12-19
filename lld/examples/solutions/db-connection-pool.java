import java.util.*;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.locks.*;

interface RawConnection {
    boolean isValid();
    void closePhysical();
    void execute(String sql);
}

interface ConnectionFactory {
    RawConnection create();
}

public class ConnectionPool {
    private final int maxSize;
    private final ConnectionFactory factory;
    private final Deque<RawConnection> idle = new ArrayDeque<>();
    private final ReentrantLock lock = new ReentrantLock();
    private final Condition available = lock.newCondition();
    private int totalCreated = 0;
    private boolean shutdown = false;

    public ConnectionPool(int maxSize, ConnectionFactory factory) {
        this.maxSize = maxSize;
        this.factory = factory;
    }

    public PooledConnection borrow(long timeoutMs) throws InterruptedException, TimeoutException {
        long deadlineNanos = System.nanoTime() + timeoutMs * 1_000_000L;

        while (true) {
            RawConnection candidate = null;
            boolean shouldCreate = false;

            lock.lock();
            try {
                if (shutdown)
                    throw new IllegalStateException("Pool is shut down");

                while (idle.isEmpty() && totalCreated >= maxSize) {
                    long remaining = deadlineNanos - System.nanoTime();
                    if (remaining <= 0) {
                        throw new TimeoutException("Timed out waiting for DB connection");
                    }
                    available.awaitNanos(remaining);
                    if (shutdown)
                        throw new IllegalStateException("Pool is shut down");
                }

                if (!idle.isEmpty()) {
                    candidate = idle.pollFirst(); // LIFO keeps hot connections warm
                } else if (totalCreated < maxSize) {
                    totalCreated++; // Reserve slot BEFORE releasing lock
                    shouldCreate = true;
                }
            } finally {
                lock.unlock();
            }

            if (shouldCreate) {
                try {
                    return new PooledConnection(factory.create(), this);
                } catch (RuntimeException ex) {
                    releaseBrokenSlot();
                    throw ex;
                }
            }

            // Validate outside lock to avoid stalling pool
            if (candidate != null && candidate.isValid()) {
                return new PooledConnection(candidate, this);
            } else if (candidate != null) {
                candidate.closePhysical();
                releaseBrokenSlot();
            }
        }
    }

    void returnConnection(RawConnection conn) {
        if (!conn.isValid()) {
            conn.closePhysical();
            releaseBrokenSlot();
            return;
        }
        lock.lock();
        try {
            if (shutdown) {
                conn.closePhysical();
                totalCreated--;
            } else {
                idle.addFirst(conn);
                available.signal();
            }
        } finally {
            lock.unlock();
        }
    }

    private void releaseBrokenSlot() {
        lock.lock();
        try {
            totalCreated--;
            available.signal();
        } finally {
            lock.unlock();
        }
    }

    public void shutdown() {
        lock.lock();
        try {
            shutdown = true;
            while (!idle.isEmpty()) {
                idle.poll().closePhysical();
                totalCreated--;
            }
            available.signalAll();
        } finally {
            lock.unlock();
        }
    }

    public static final class PooledConnection implements AutoCloseable {
        private final RawConnection delegate;
        private final ConnectionPool pool;
        private final AtomicBoolean closed = new AtomicBoolean(false);

        PooledConnection(RawConnection delegate, ConnectionPool pool) {
            this.delegate = delegate;
            this.pool = pool;
        }

        public void execute(String sql) {
            if (closed.get())
                throw new IllegalStateException("Connection already returned");
            delegate.execute(sql);
        }

        @Override
        public void close() {
            // Idempotent return prevents double-return corruption
            if (closed.compareAndSet(false, true)) {
                pool.returnConnection(delegate);
            }
        }
    }
}
