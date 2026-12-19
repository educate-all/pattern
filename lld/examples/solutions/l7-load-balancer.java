import java.util.*;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.*;

final class BackendNode {
    final String id;
    final int weight;
    final AtomicInteger activeConnections = new AtomicInteger(0);
    final AtomicBoolean healthy = new AtomicBoolean(true);

    BackendNode(String id, int weight) {
        this.id = id;
        this.weight = weight;
    }
}

interface RoutingStrategy {
    BackendNode select(List<BackendNode> healthyNodes);
}

// Power of Two Choices: O(1) time, avoids thundering herd of full Least-Connections scan
final class PowerOfTwoChoicesStrategy implements RoutingStrategy {
    @Override
    public BackendNode select(List<BackendNode> healthyNodes) {
        int n = healthyNodes.size();
        if (n == 0)
            throw new IllegalStateException("No healthy backends available");
        if (n == 1)
            return healthyNodes.get(0);

        ThreadLocalRandom rnd = ThreadLocalRandom.current();
        int i = rnd.nextInt(n);
        int j = rnd.nextInt(n - 1);
        if (j >= i)
            j++;

        BackendNode a = healthyNodes.get(i);
        BackendNode b = healthyNodes.get(j);
        return a.activeConnections.get() <= b.activeConnections.get() ? a : b;
    }
}

public class L7LoadBalancer {
    private final List<BackendNode> allNodes = new ArrayList<>();
    private final AtomicReference<List<BackendNode>> healthySnapshot =
        new AtomicReference<>(Collections.emptyList());
    private volatile RoutingStrategy strategy;

    public L7LoadBalancer(RoutingStrategy strategy) {
        this.strategy = strategy;
    }

    public synchronized void registerNode(BackendNode node) {
        allNodes.add(node);
        refreshHealthySnapshot();
    }

    public synchronized void markHealth(String nodeId, boolean isHealthy) {
        for (BackendNode node : allNodes) {
            if (node.id.equals(nodeId)) {
                node.healthy.set(isHealthy);
            }
        }
        refreshHealthySnapshot();
    }

    private void refreshHealthySnapshot() {
        List<BackendNode> next = new ArrayList<>();
        for (BackendNode node : allNodes) {
            if (node.healthy.get())
                next.add(node);
        }
        healthySnapshot.set(Collections.unmodifiableList(next));
    }

    public BackendNode route() {
        BackendNode chosen = strategy.select(healthySnapshot.get());
        chosen.activeConnections.incrementAndGet();
        return chosen;
    }

    public void release(BackendNode node) {
        node.activeConnections.decrementAndGet();
    }
}
