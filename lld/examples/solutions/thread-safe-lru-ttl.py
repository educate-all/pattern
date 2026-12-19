from collections import OrderedDict
from threading import RLock
from time import monotonic


class LruTtlCache:
    def __init__(self, capacity):
        if capacity <= 0:
            raise ValueError("capacity must be positive")
        self.capacity, self.items, self.lock = capacity, OrderedDict(), RLock()

    def get(self, key):
        with self.lock:
            item = self.items.get(key)
            if item is None:
                return None
            value, expires = item
            if expires <= monotonic():
                del self.items[key]
                return None
            self.items.move_to_end(key, last=False)
            return value

    def put(self, key, value, ttl_seconds):
        with self.lock:
            self.items.pop(key, None)
            self.items[key] = (value, monotonic() + ttl_seconds)
            self.items.move_to_end(key, last=False)
            while len(self.items) > self.capacity:
                self.items.popitem(last=True)
