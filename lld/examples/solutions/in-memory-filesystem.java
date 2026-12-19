import java.util.*;
import java.util.concurrent.locks.*;

enum Permission { READ, WRITE }

abstract class FSNode {
    final String name;
    final Map<String, Set<Permission>> acl = new HashMap<>();

    FSNode(String name) {
        this.name = name;
    }

    public void grant(String user, Permission perm) {
        acl.computeIfAbsent(user, k -> EnumSet.noneOf(Permission.class)).add(perm);
    }

    public boolean canAccess(String user, Permission perm) {
        return acl.isEmpty() || acl.getOrDefault(user, Collections.emptySet()).contains(perm);
    }

    abstract long getSize();
    abstract boolean isDirectory();
}

final class FileNode extends FSNode {
    private String content = "";
    FileNode(String name) {
        super(name);
    }
    void setContent(String content) {
        this.content = content;
    }
    String getContent() {
        return content;
    }
    @Override
    long getSize() {
        return content.length();
    }
    @Override
    boolean isDirectory() {
        return false;
    }
}

final class DirectoryNode extends FSNode {
    final TreeMap<String, FSNode> children = new TreeMap<>();
    DirectoryNode(String name) {
        super(name);
    }
    @Override
    long getSize() {
        long total = 0;
        for (FSNode child : children.values())
            total += child.getSize();
        return total;
    }
    @Override
    boolean isDirectory() {
        return true;
    }
}

@FunctionalInterface
interface SearchFilter {
    boolean matches(FSNode node);
    default SearchFilter and(SearchFilter other) {
        return n -> this.matches(n) && other.matches(n);
    }
    default SearchFilter or(SearchFilter other) {
        return n -> this.matches(n) || other.matches(n);
    }
}

public class InMemoryFileSystem {
    private final DirectoryNode root = new DirectoryNode("/");
    private final ReentrantReadWriteLock rwLock = new ReentrantReadWriteLock();

    public void writeFile(String path, String content, String user) {
        rwLock.writeLock().lock();
        try {
            String[] parts = splitPath(path);
            DirectoryNode dir = traverseOrCreateDirs(parts, parts.length - 1, user);
            if (!dir.canAccess(user, Permission.WRITE))
                throw new SecurityException("Write denied");
            String fileName = parts[parts.length - 1];
            FileNode file = (FileNode) dir.children.computeIfAbsent(fileName, FileNode::new);
            file.setContent(content);
        } finally {
            rwLock.writeLock().unlock();
        }
    }

    public List<String> search(String startPath, SearchFilter filter, String user) {
        rwLock.readLock().lock();
        try {
            FSNode start = resolve(startPath);
            List<String> results = new ArrayList<>();
            dfsSearch(start, startPath.equals("/") ? "" : startPath, filter, user, results);
            return results;
        } finally {
            rwLock.readLock().unlock();
        }
    }

    private void dfsSearch(
        FSNode node, String path, SearchFilter filter, String user, List<String> out) {
        if (!node.canAccess(user, Permission.READ))
            return;
        if (!node.isDirectory() && filter.matches(node))
            out.add(path);
        if (node.isDirectory()) {
            for (FSNode child : ((DirectoryNode) node).children.values()) {
                dfsSearch(child, path + "/" + child.name, filter, user, out);
            }
        }
    }

    private DirectoryNode traverseOrCreateDirs(String[] parts, int depth, String user) {
        DirectoryNode curr = root;
        for (int i = 0; i < depth; i++) {
            FSNode next = curr.children.computeIfAbsent(parts[i], DirectoryNode::new);
            if (!next.isDirectory())
                throw new IllegalStateException("Not a directory: " + parts[i]);
            curr = (DirectoryNode) next;
        }
        return curr;
    }

    private FSNode resolve(String path) {
        if (path.equals("/"))
            return root;
        FSNode curr = root;
        for (String p : splitPath(path)) {
            if (!curr.isDirectory())
                throw new IllegalArgumentException("Invalid path: " + path);
            curr = ((DirectoryNode) curr).children.get(p);
            if (curr == null)
                throw new IllegalArgumentException("Not found: " + path);
        }
        return curr;
    }

    private String[] splitPath(String path) {
        return Arrays.stream(path.split("/")).filter(s -> !s.isEmpty()).toArray(String[] ::new);
    }
}
