import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

enum SeatStatus { AVAILABLE, HELD, BOOKED }

final class Seat {
    final String seatId;
    final ReentrantLock lock = new ReentrantLock();
    SeatStatus status = SeatStatus.AVAILABLE;
    String ownerUserId;
    long holdExpiresAtMs;

    Seat(String seatId) {
        this.seatId = seatId;
    }

    boolean isEffectivelyAvailable(long nowMs) {
        return status == SeatStatus.AVAILABLE
            || (status == SeatStatus.HELD && nowMs > holdExpiresAtMs);
    }
}

public class SeatReservationService {
    private final Map<String, Seat> seats = new ConcurrentHashMap<>();

    public void registerSeat(String seatId) {
        seats.put(seatId, new Seat(seatId));
    }

    public boolean holdSeats(String userId, List<String> seatIds, long ttlMs) {
        // Deduplicate & sort canonically to prevent AB-BA deadlocks
        List<String> sortedIds = new ArrayList<>(new TreeSet<>(seatIds));
        List<Seat> locked = new ArrayList<>(sortedIds.size());

        try {
            for (String id : sortedIds) {
                Seat seat = seats.get(id);
                if (seat == null)
                    return false;
                seat.lock.lock();
                locked.add(seat);
            }

            long now = System.currentTimeMillis();
            for (Seat s : locked) {
                if (!s.isEffectivelyAvailable(now)) {
                    return false; // All-or-nothing
                }
            }

            for (Seat s : locked) {
                s.status = SeatStatus.HELD;
                s.ownerUserId = userId;
                s.holdExpiresAtMs = now + ttlMs;
            }
            return true;
        } finally {
            for (int i = locked.size() - 1; i >= 0; i--) {
                locked.get(i).lock.unlock();
            }
        }
    }

    public boolean confirmBooking(String userId, List<String> seatIds) {
        List<String> sortedIds = new ArrayList<>(new TreeSet<>(seatIds));
        List<Seat> locked = new ArrayList<>(sortedIds.size());
        try {
            for (String id : sortedIds) {
                Seat seat = seats.get(id);
                if (seat == null)
                    return false;
                seat.lock.lock();
                locked.add(seat);
            }
            long now = System.currentTimeMillis();
            for (Seat s : locked) {
                if (s.status != SeatStatus.HELD || !userId.equals(s.ownerUserId)
                    || now > s.holdExpiresAtMs) {
                    return false;
                }
            }
            for (Seat s : locked) {
                s.status = SeatStatus.BOOKED;
                s.holdExpiresAtMs = Long.MAX_VALUE;
            }
            return true;
        } finally {
            for (int i = locked.size() - 1; i >= 0; i--) {
                locked.get(i).lock.unlock();
            }
        }
    }
}
