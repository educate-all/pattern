interface GatewayRequest {
  path: string;
  headers: Record<string, string>;
}

interface GatewayResponse {
  status: number;
  body: string;
  headers: Record<string, string>;
}

interface GatewayContext {
  request: GatewayRequest;
  response: GatewayResponse;
  principal?: string;
  traceId: string;
}

type NextFn = () => Promise<void>;
type Middleware = (ctx: GatewayContext, next: NextFn) => Promise<void>;

class GatewayPipeline {
  private readonly middlewares: Middleware[] = [];

  public use(mw: Middleware): this {
    this.middlewares.push(mw);
    return this;
  }

  public async execute(
    ctx: GatewayContext,
    terminal: (ctx: GatewayContext) => Promise<void>,
  ): Promise<void> {
    let lastIndex = -1;

    const dispatch = async (index: number): Promise<void> => {
      if (index <= lastIndex) {
        throw new Error('next() called multiple times in the same middleware');
      }
      lastIndex = index;

      if (index === this.middlewares.length) {
        await terminal(ctx);
        return;
      }
      const mw = this.middlewares[index];
      await mw(ctx, () => dispatch(index + 1));
    };

    await dispatch(0);
  }
}

// Example Onion Telemetry Middleware (Pre + Post processing)
const telemetryMiddleware: Middleware = async (ctx, next) => {
  const start = Date.now();
  try {
    await next();
  } catch (err) {
    ctx.response = { status: 500, body: 'Internal Gateway Error', headers: {} };
  } finally {
    const durationMs = Date.now() - start;
    ctx.response.headers['X-Trace-Id'] = ctx.traceId;
    ctx.response.headers['X-Latency-Ms'] = String(durationMs);
  }
};

// Example Short-Circuit Auth Middleware
const authMiddleware: Middleware = async (ctx, next) => {
  const token = ctx.request.headers['authorization'];
  if (!token) {
    ctx.response = { status: 401, body: 'Unauthorized', headers: {} };
    return; // Short-circuit: do NOT call next()
  }
  ctx.principal = 'user-from-jwt';
  await next();
};
