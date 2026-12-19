from dataclasses import dataclass
from threading import Condition, Thread, Lock


@dataclass(frozen=True)
class Message:
    offset: int
    payload: str


class TopicLog:
    def __init__(self):
        self.messages, self.condition = [], Condition()

    def append(self, payload):
        with self.condition:
            offset = len(self.messages)
            self.messages.append(Message(offset, payload))
            self.condition.notify_all()
            return offset

    def await_message(self, offset):
        with self.condition:
            self.condition.wait_for(lambda: offset < len(self.messages))
            return self.messages[offset]


class InMemoryPubSub:
    def __init__(self):
        self.topics, self.lock = {}, Lock()

    def _topic(self, name):
        with self.lock:
            return self.topics.setdefault(name, TopicLog())

    def publish(self, name, payload):
        return self._topic(name).append(payload)

    def subscribe(self, name, handler):
        log = self._topic(name)

        def consume():
            offset = 0
            while True:
                handler(log.await_message(offset))
                offset += 1

        Thread(target=consume, daemon=True).start()
