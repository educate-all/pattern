import java.util.*;
import java.util.function.Consumer;

record GatewayRequest(String path, String token) {
}
final class GatewayContext {
    final GatewayRequest request;
    int status = 200;
    String user;
    final Map<String, Object> attributes = new HashMap<>();
    GatewayContext(GatewayRequest r) {
        request = r;
    }
}
interface Next {
    void run() throws Exception;
}
interface Middleware {
    void handle(GatewayContext context, Next next) throws Exception;
}
class GatewayPipeline {
    private final List<Middleware> middleware = new ArrayList<>();
    public GatewayPipeline use(Middleware m) {
        middleware.add(m);
        return this;
    }
    public GatewayContext execute(GatewayContext ctx, Runnable terminal) throws Exception {
        dispatch(ctx, 0, terminal);
        return ctx;
    }
    private void dispatch(GatewayContext ctx, int i, Runnable terminal) throws Exception {
        if (i == middleware.size()) {
            terminal.run();
            return;
        }
        middleware.get(i).handle(ctx, () -> dispatch(ctx, i + 1, terminal));
    }
}
// Example: pipeline.use((ctx,next)->{ if(ctx.request.token()==null) throw new SecurityException(); ctx.user="verified"; next.run(); });
