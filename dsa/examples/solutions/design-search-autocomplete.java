import java.util.*;

class AutocompleteSystem {
    private static class Node {
        Map<Character, Node> next = new HashMap<>();
        Map<String, Integer> counts = new HashMap<>();
    }
    private final Node root = new Node();
    private final StringBuilder current = new StringBuilder();
    private Node cursor = root;
    public AutocompleteSystem(String[] sentences, int[] times) {
        for (int i = 0; i < sentences.length; i++)
            addSentence(sentences[i], times[i]);
    }
    private void addSentence(String sentence, int count) {
        Node node = root;
        for (char c : sentence.toCharArray()) {
            node = node.next.computeIfAbsent(c, x -> new Node());
            node.counts.put(sentence, node.counts.getOrDefault(sentence, 0) + count);
        }
    }
    public List<String> input(char c) {
        if (c == '#') {
            addSentence(current.toString(), 1);
            current.setLength(0);
            cursor = root;
            return new ArrayList<>();
        }
        current.append(c);
        if (cursor != null)
            cursor = cursor.next.get(c);
        if (cursor == null)
            return new ArrayList<>();
        List<String> matches = new ArrayList<>(cursor.counts.keySet());
        matches.sort((a, b) -> {
            int byCount = Integer.compare(cursor.counts.get(b), cursor.counts.get(a));
            return byCount != 0 ? byCount : a.compareTo(b);
        });
        return matches.subList(0, Math.min(3, matches.size()));
    }
}
