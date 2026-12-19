from dataclasses import dataclass, field


@dataclass
class GatewayRequest:
    path: str
    token: str = ""


@dataclass
class GatewayContext:
    request: GatewayRequest
    status: int = 200
    user: str = ""
    attributes: dict = field(default_factory=dict)


class GatewayPipeline:
    def __init__(self):
        self.middleware = []

    def use(self, middleware):
        self.middleware.append(middleware)
        return self

    def execute(self, context, terminal):
        def dispatch(index):
            if index == len(self.middleware):
                return terminal(context)
            return self.middleware[index](context, lambda: dispatch(index + 1))

        return dispatch(0)


# pipeline.use(lambda ctx, next_: (setattr(ctx, "user", "verified"), next_()) if ctx.request.token else (_ for _ in ()).throw(PermissionError("unauthorized")))
