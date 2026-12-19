from dataclasses import dataclass, field
from random import sample
from threading import Lock


@dataclass
class Backend:
    id: str
    weight: int = 1
    healthy: bool = True
    inflight: int = 0


class LoadBalancer:
    def __init__(self):
        self.nodes, self.lock = [], Lock()

    def register(self, node):
        with self.lock:
            self.nodes.append(node)

    def mark_health(self, node_id, healthy):
        with self.lock:
            for node in self.nodes:
                if node.id == node_id:
                    node.healthy = healthy

    def route(self):
        with self.lock:
            live = [n for n in self.nodes if n.healthy]
            if not live:
                raise RuntimeError("no healthy backends")
            a, b = (live[0], live[0]) if len(live) == 1 else sample(live, 2)
            chosen = min((a, b), key=lambda n: n.inflight)
            chosen.inflight += 1
            return chosen

    def release(self, node):
        with self.lock:
            node.inflight = max(0, node.inflight - 1)
