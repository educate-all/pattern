PriorityQueue<Integer> lower = new PriorityQueue<>(Collections.reverseOrder());
PriorityQueue<Integer> upper = new PriorityQueue<>();
lower.offer(value);
upper.offer(lower.poll());
if (upper.size() > lower.size())
    lower.offer(upper.poll());
double median = lower.size() > upper.size() ? lower.peek()
                                            : ((long) lower.peek() + upper.peek()) / 2.0;
