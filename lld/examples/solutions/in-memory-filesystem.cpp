#include <algorithm>
#include <functional>
#include <map>
#include <memory>
#include <mutex>
#include <shared_mutex>
#include <set>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

enum class Permission { Read, Write };

struct Node {
    explicit Node(std::string nodeName) : name(std::move(nodeName)) {
    }
    virtual ~Node() = default;

    std::string name;
    std::map<std::string, std::set<Permission>> acl;

    bool allows(const std::string& user, Permission permission) const {
        if (user == "root")
            return true;
        const auto it = acl.find(user);
        return it != acl.end() && it->second.count(permission) != 0;
    }

    virtual bool isDirectory() const = 0;
    virtual std::size_t size() const = 0;
};

struct File final : Node {
    using Node::Node;
    std::string content;

    bool isDirectory() const override {
        return false;
    }
    std::size_t size() const override {
        return content.size();
    }
};

struct Directory final : Node {
    using Node::Node;
    std::map<std::string, std::shared_ptr<Node>> children;

    bool isDirectory() const override {
        return true;
    }
    std::size_t size() const override {
        std::size_t total = 0;
        for (const auto& [_, child] : children)
            total += child->size();
        return total;
    }
};

using SearchFilter = std::function<bool(const Node&)>;

SearchFilter byName(std::string name) {
    return [name = std::move(name)](const Node& node) { return node.name == name; };
}

SearchFilter byExtension(std::string extension) {
    return [extension = std::move(extension)](const Node& node) {
        if (node.isDirectory())
            return false;
        const auto& name = node.name;
        const auto dot = name.find_last_of('.');
        return dot != std::string::npos && name.substr(dot) == extension;
    };
}

SearchFilter minSize(std::size_t bytes) {
    return [bytes](const Node& node) { return node.size() >= bytes; };
}

SearchFilter operator&&(SearchFilter left, SearchFilter right) {
    return [left = std::move(left), right = std::move(right)](const Node& node) {
        return left(node) && right(node);
    };
}

class FileSystem {
   public:
    FileSystem() : root_(std::make_shared<Directory>("")) {
    }

    void mkdir(const std::string& path, const std::string& user) {
        std::unique_lock<std::shared_mutex> guard(mutex_);
        auto current = root_;
        for (const auto& part : split(path)) {
            require(*current, user, Permission::Write);
            auto it = current->children.find(part);
            if (it == current->children.end()) {
                it = current->children.emplace(part, std::make_shared<Directory>(part)).first;
            }
            current = std::dynamic_pointer_cast<Directory>(it->second);
            if (!current)
                throw std::runtime_error("path component is a file: " + part);
        }
    }

    void writeFile(const std::string& path, const std::string& content, const std::string& user) {
        std::unique_lock<std::shared_mutex> guard(mutex_);
        const auto parts = split(path);
        if (parts.empty())
            throw std::invalid_argument("file path is required");
        auto parent = resolveDirectory(parts, parts.size() - 1, user, true);
        require(*parent, user, Permission::Write);

        auto it = parent->children.find(parts.back());
        if (it == parent->children.end()) {
            it = parent->children.emplace(parts.back(), std::make_shared<File>(parts.back())).first;
        }
        auto file = std::dynamic_pointer_cast<File>(it->second);
        if (!file)
            throw std::runtime_error("path is a directory: " + path);
        require(*file, user, Permission::Write);
        file->content = content;
    }

    std::string readFile(const std::string& path, const std::string& user) const {
        std::shared_lock<std::shared_mutex> guard(mutex_);
        auto file = std::dynamic_pointer_cast<File>(resolve(path));
        if (!file)
            throw std::runtime_error("path is a directory: " + path);
        require(*file, user, Permission::Read);
        return file->content;
    }

    std::vector<std::string> ls(const std::string& path, const std::string& user) const {
        std::shared_lock<std::shared_mutex> guard(mutex_);
        auto directory = std::dynamic_pointer_cast<Directory>(resolve(path));
        if (!directory)
            throw std::runtime_error("path is a file: " + path);
        require(*directory, user, Permission::Read);
        std::vector<std::string> names;
        for (const auto& [name, _] : directory->children)
            names.push_back(name);
        return names;
    }

    void grant(const std::string& path, const std::string& user, Permission permission) {
        std::unique_lock<std::shared_mutex> guard(mutex_);
        resolve(path)->acl[user].insert(permission);
    }

    std::vector<std::string> search(const std::string& startPath, const SearchFilter& filter,
                                    const std::string& user) const {
        std::shared_lock<std::shared_mutex> guard(mutex_);
        auto start = resolve(startPath);
        std::vector<std::string> results;
        searchFrom(start, startPath == "/" ? "" : startPath, filter, user, results);
        return results;
    }

   private:
    std::shared_ptr<Directory> root_;
    mutable std::shared_mutex mutex_;

    static std::vector<std::string> split(const std::string& path) {
        std::vector<std::string> parts;
        std::size_t begin = 0;
        while (begin < path.size()) {
            begin = path.find_first_not_of('/', begin);
            if (begin == std::string::npos)
                break;
            const auto end = path.find('/', begin);
            const auto part = path.substr(begin, end - begin);
            if (part == "." || part == "..")
                throw std::invalid_argument("dot segments are not supported");
            parts.push_back(part);
            if (end == std::string::npos)
                break;
            begin = end + 1;
        }
        return parts;
    }

    static void require(const Node& node, const std::string& user, Permission permission) {
        if (!node.allows(user, permission))
            throw std::runtime_error("permission denied");
    }

    std::shared_ptr<Directory> resolveDirectory(const std::vector<std::string>& parts,
                                                std::size_t count, const std::string& user,
                                                bool create) {
        auto current = root_;
        for (std::size_t i = 0; i < count; ++i) {
            require(*current, user, create ? Permission::Write : Permission::Read);
            auto it = current->children.find(parts[i]);
            if (it == current->children.end()) {
                if (!create)
                    throw std::runtime_error("path not found");
                it = current->children.emplace(parts[i], std::make_shared<Directory>(parts[i]))
                         .first;
            }
            current = std::dynamic_pointer_cast<Directory>(it->second);
            if (!current)
                throw std::runtime_error("path component is a file: " + parts[i]);
        }
        return current;
    }

    std::shared_ptr<Node> resolve(const std::string& path) const {
        auto current = std::static_pointer_cast<Node>(root_);
        for (const auto& part : split(path)) {
            auto directory = std::dynamic_pointer_cast<Directory>(current);
            if (!directory)
                throw std::runtime_error("path component is a file: " + part);
            const auto it = directory->children.find(part);
            if (it == directory->children.end())
                throw std::runtime_error("path not found: " + path);
            current = it->second;
        }
        return current;
    }

    void searchFrom(const std::shared_ptr<Node>& node, const std::string& path,
                    const SearchFilter& filter, const std::string& user,
                    std::vector<std::string>& results) const {
        if (!node->allows(user, Permission::Read))
            return;
        if (!node->isDirectory() && filter(*node))
            results.push_back(path);
        auto directory = std::dynamic_pointer_cast<Directory>(node);
        if (!directory)
            return;
        for (const auto& [name, child] : directory->children) {
            searchFrom(child, path + "/" + name, filter, user, results);
        }
    }
};
