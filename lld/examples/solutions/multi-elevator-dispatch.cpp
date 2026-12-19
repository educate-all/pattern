#include <bits/stdc++.h>
using namespace std;
enum class CarState { Idle, Up, Down, DoorOpen, Maintenance, Emergency };
enum class Direction { Up, Down };
class ElevatorCar {
    int id, floor = 0;
    CarState state = CarState::Idle;
    set<int> up, down;
    mutable mutex lock;

   public:
    explicit ElevatorCar(int id) : id(id) {
    }
    void addStop(int target) {
        lock_guard<mutex> g(lock);
        if (state == CarState::Maintenance || state == CarState::Emergency)
            throw logic_error("car unavailable");
        if (target > floor)
            up.insert(target);
        else if (target < floor)
            down.insert(target);
        else
            state = CarState::DoorOpen;
    }
    void step() {
        lock_guard<mutex> g(lock);
        if (state == CarState::Maintenance)
            return;
        if (state == CarState::Emergency) {
            if (floor > 0)
                --floor;
            else
                state = CarState::DoorOpen;
            return;
        }
        if (state == CarState::DoorOpen) {
            state = !up.empty() ? CarState::Up : !down.empty() ? CarState::Down : CarState::Idle;
            return;
        }
        if (!up.empty() && (state != CarState::Down || down.empty())) {
            state = CarState::Up;
            if (up.erase(++floor))
                state = CarState::DoorOpen;
        } else if (!down.empty()) {
            state = CarState::Down;
            if (down.erase(--floor))
                state = CarState::DoorOpen;
        } else
            state = CarState::Idle;
    }
    void emergency() {
        lock_guard<mutex> g(lock);
        up.clear();
        down.clear();
        state = CarState::Emergency;
    }
    int estimate(int requestedFloor, Direction dir) const {
        lock_guard<mutex> g(lock);
        if (state == CarState::Maintenance || state == CarState::Emergency)
            return INT_MAX;
        bool aligned =
            state == CarState::Idle ||
            (state == CarState::Up && dir == Direction::Up && requestedFloor >= floor) ||
            (state == CarState::Down && dir == Direction::Down && requestedFloor <= floor);
        return abs(floor - requestedFloor) + (aligned ? 0 : 20);
    }
};
