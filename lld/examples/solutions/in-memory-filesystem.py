from dataclasses import dataclass, field
from threading import RLock


@dataclass
class Node:
    name: str
    directory: bool
    content: str = ""
    children: dict = field(default_factory=dict)
    acl: dict = field(default_factory=dict)


class InMemoryFileSystem:
    def __init__(self):
        self.root, self.lock = Node("/", True), RLock()

    def _parts(self, path):
        return [p for p in path.split("/") if p]

    def _resolve(self, path, user, create_dirs=False):
        node = self.root
        for part in self._parts(path):
            if not node.directory:
                raise NotADirectoryError(part)
            if part not in node.children:
                if not create_dirs:
                    raise FileNotFoundError(path)
                node.children[part] = Node(part, True)
            node = node.children[part]
        return node

    def grant(self, path, user, permission):
        with self.lock:
            self._resolve(path, "root").acl.setdefault(user, set()).add(permission)

    def write_file(self, path, content, user):
        with self.lock:
            parts = self._parts(path)
            if not parts:
                raise ValueError("file path required")
            parent = self._resolve("/" + "/".join(parts[:-1]), user, create_dirs=True)
            if user != "root" and "WRITE" not in parent.acl.get(user, set()):
                raise PermissionError(path)
            node = parent.children.setdefault(parts[-1], Node(parts[-1], False))
            if user != "root" and "WRITE" not in node.acl.get(user, set()):
                raise PermissionError(path)
            node.content = content

    def read_file(self, path, user):
        with self.lock:
            node = self._resolve(path, user)
            if user != "root" and "READ" not in node.acl.get(user, set()):
                raise PermissionError(path)
            return node.content

    def search(self, start, user, predicate):
        with self.lock:
            root = self._resolve(start, user)
            result = []

            def visit(node, path):
                if user == "root" or "READ" in node.acl.get(user, set()):
                    if predicate(node):
                        result.append(path)
                    if node.directory:
                        for child in node.children.values():
                            visit(child, path.rstrip("/") + "/" + child.name)

            visit(root, start)
            return result
