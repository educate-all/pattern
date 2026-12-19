import java.util.*;
import java.util.concurrent.locks.ReentrantLock;

enum CarState { IDLE, MOVING_UP, MOVING_DOWN, DOOR_OPEN, MAINTENANCE, EMERGENCY }
enum Direction { UP, DOWN }

final class ElevatorCar {
    final int id;
    private int currentFloor = 0;
    private CarState state = CarState.IDLE;
    private final TreeSet<Integer> upStops = new TreeSet<>();
    private final TreeSet<Integer> downStops = new TreeSet<>(Collections.reverseOrder());
    private final ReentrantLock lock = new ReentrantLock();

    ElevatorCar(int id) {
        this.id = id;
    }

    public void addStop(int floor) {
        lock.lock();
        try {
            if (state == CarState.MAINTENANCE || state == CarState.EMERGENCY) {
                throw new IllegalStateException("Car " + id + " unavailable: " + state);
            }
            if (floor > currentFloor)
                upStops.add(floor);
            else if (floor < currentFloor)
                downStops.add(floor);
            else
                state = CarState.DOOR_OPEN;
        } finally {
            lock.unlock();
        }
    }

    public void step() {
        lock.lock();
        try {
            if (state == CarState.MAINTENANCE)
                return;
            if (state == CarState.EMERGENCY) {
                if (currentFloor > 0)
                    currentFloor--;
                else
                    state = CarState.DOOR_OPEN;
                return;
            }
            if (state == CarState.DOOR_OPEN) {
                state = chooseNextMovementState();
                return;
            }
            if (state == CarState.MOVING_UP || (state == CarState.IDLE && !upStops.isEmpty())) {
                state = CarState.MOVING_UP;
                currentFloor++;
                if (upStops.remove(currentFloor))
                    state = CarState.DOOR_OPEN;
            } else if (state == CarState.MOVING_DOWN
                || (state == CarState.IDLE && !downStops.isEmpty())) {
                state = CarState.MOVING_DOWN;
                currentFloor--;
                if (downStops.remove(currentFloor))
                    state = CarState.DOOR_OPEN;
            }
        } finally {
            lock.unlock();
        }
    }

    private CarState chooseNextMovementState() {
        if (!upStops.isEmpty())
            return CarState.MOVING_UP;
        if (!downStops.isEmpty())
            return CarState.MOVING_DOWN;
        return CarState.IDLE;
    }

    public void triggerEmergency() {
        lock.lock();
        try {
            upStops.clear();
            downStops.clear();
            state = CarState.EMERGENCY;
        } finally {
            lock.unlock();
        }
    }

    public int estimateCost(int floor, Direction dir) {
        lock.lock();
        try {
            if (state == CarState.MAINTENANCE || state == CarState.EMERGENCY)
                return Integer.MAX_VALUE;
            int dist = Math.abs(currentFloor - floor);
            boolean aligned = (state == CarState.IDLE)
                || (state == CarState.MOVING_UP && dir == Direction.UP && floor >= currentFloor)
                || (state == CarState.MOVING_DOWN && dir == Direction.DOWN
                    && floor <= currentFloor);
            return aligned ? dist : dist + 20; // Penalty for opposite direction
        } finally {
            lock.unlock();
        }
    }
}
