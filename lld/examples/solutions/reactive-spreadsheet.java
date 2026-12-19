import java.util.*;

interface Command {
    void execute();
    void undo();
}
final class Cell {
    String raw = "";
    double value;
}
class SpreadsheetEngine {
    private final Map<String, Cell> cells = new HashMap<>();
    private final Map<String, Set<String>> dependents = new HashMap<>();
    private final Deque<Command> undo = new ArrayDeque<>(), redo = new ArrayDeque<>();
    public synchronized void setCell(String id, String raw) {
        String previous = cells.containsKey(id) ? cells.get(id).raw : "";
        Command c = new Command() {
            public void execute() {
                apply(id, raw);
            }
            public void undo() {
                apply(id, previous);
            }
        };
        c.execute();
        undo.push(c);
        redo.clear();
    }
    public synchronized void undo() {
        if (!undo.isEmpty()) {
            Command c = undo.pop();
            c.undo();
            redo.push(c);
        }
    }
    public synchronized void redo() {
        if (!redo.isEmpty()) {
            Command c = redo.pop();
            c.execute();
            undo.push(c);
        }
    }
    public synchronized double getValue(String id) {
        return cells.getOrDefault(id, new Cell()).value;
    }
    private void apply(String id, String raw) {
        Set<String> refs = extract(raw);
        for (String ref : refs)
            if (ref.equals(id) || reachable(ref, id, new HashSet<>()))
                throw new IllegalArgumentException("cycle");
        for (Set<String> ds : dependents.values())
            ds.remove(id);
        cells.computeIfAbsent(id, k -> new Cell()).raw = raw;
        for (String r : refs)
            dependents.computeIfAbsent(r, k -> new HashSet<>()).add(id);
        recompute(id, new HashSet<>());
    }
    private void recompute(String id, Set<String> seen) {
        if (!seen.add(id))
            return;
        Cell c = cells.get(id);
        c.value = evaluate(c.raw);
        for (String d : dependents.getOrDefault(id, Set.of()))
            recompute(d, seen);
    }
    private boolean reachable(String from, String to, Set<String> seen) {
        if (from.equals(to))
            return true;
        if (!seen.add(from))
            return false;
        for (String n : dependents.getOrDefault(from, Collections.emptySet()))
            if (reachable(n, to, seen))
                return true;
        return false;
    }
    private Set<String> extract(String raw) {
        Set<String> out = new HashSet<>();
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("[A-Z]+[0-9]+").matcher(raw);
        while (m.find())
            out.add(m.group());
        return out;
    }
    private double evaluate(String raw) {
        if (!raw.startsWith("="))
            try {
                return Double.parseDouble(raw);
            } catch (Exception e) {
                return 0;
            }
        double total = 0;
        StringTokenizer terms = new StringTokenizer(raw.substring(1), "+");
        while (terms.hasMoreTokens()) {
            String term = terms.nextToken().trim();
            try {
                total += Double.parseDouble(term);
            } catch (NumberFormatException e) {
                total += getValue(term);
            }
        }
        return total;
    }
}
