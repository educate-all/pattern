from enum import Enum, auto
from threading import RLock


class CarState(Enum):
    IDLE = auto()
    UP = auto()
    DOWN = auto()
    DOOR_OPEN = auto()
    MAINTENANCE = auto()
    EMERGENCY = auto()


class ElevatorCar:
    def __init__(self, car_id):
        self.id, self.floor, self.state = car_id, 0, CarState.IDLE
        self.up_stops, self.down_stops, self.lock = set(), set(), RLock()

    def add_stop(self, floor):
        with self.lock:
            if self.state in (CarState.MAINTENANCE, CarState.EMERGENCY):
                raise RuntimeError("car unavailable")
            if floor > self.floor:
                self.up_stops.add(floor)
            elif floor < self.floor:
                self.down_stops.add(floor)
            else:
                self.state = CarState.DOOR_OPEN

    def step(self):
        with self.lock:
            if self.state == CarState.MAINTENANCE:
                return
            if self.state == CarState.EMERGENCY:
                self.floor = max(0, self.floor - 1)
                if self.floor == 0:
                    self.state = CarState.DOOR_OPEN
                return
            if self.state == CarState.DOOR_OPEN:
                self.state = (
                    CarState.UP
                    if self.up_stops
                    else CarState.DOWN
                    if self.down_stops
                    else CarState.IDLE
                )
                return
            if self.up_stops and (self.state != CarState.DOWN or not self.down_stops):
                self.state = CarState.UP
                self.floor += 1
                if self.floor in self.up_stops:
                    self.up_stops.remove(self.floor)
                    self.state = CarState.DOOR_OPEN
            elif self.down_stops:
                self.state = CarState.DOWN
                self.floor -= 1
                if self.floor in self.down_stops:
                    self.down_stops.remove(self.floor)
                    self.state = CarState.DOOR_OPEN
            else:
                self.state = CarState.IDLE

    def trigger_emergency(self):
        with self.lock:
            self.up_stops.clear()
            self.down_stops.clear()
            self.state = CarState.EMERGENCY

    def estimate_cost(self, floor, direction):
        with self.lock:
            if self.state in (CarState.MAINTENANCE, CarState.EMERGENCY):
                return float('inf')
            aligned = (
                self.state == CarState.IDLE
                or (self.state == CarState.UP and direction == 'UP' and floor >= self.floor)
                or (self.state == CarState.DOWN and direction == 'DOWN' and floor <= self.floor)
            )
            return abs(self.floor - floor) + (0 if aligned else 20)
