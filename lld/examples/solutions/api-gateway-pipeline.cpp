#include <bits/stdc++.h>
using namespace std;
struct GatewayRequest {
    string path, token;
};
struct GatewayContext {
    GatewayRequest request;
    int status = 200;
    string user;
    unordered_map<string, string> attributes;
};
using Next = function<void()>;
using Middleware = function<void(GatewayContext&, Next)>;
class GatewayPipeline {
    vector<Middleware> middleware;
    void dispatch(size_t i, GatewayContext& ctx, const function<void(GatewayContext&)>& terminal) {
        if (i == middleware.size()) {
            terminal(ctx);
            return;
        }
        middleware[i](ctx, [&, i] { dispatch(i + 1, ctx, terminal); });
    }

   public:
    GatewayPipeline& use(Middleware m) {
        middleware.push_back(move(m));
        return *this;
    }
    void execute(GatewayContext& ctx, const function<void(GatewayContext&)>& terminal) {
        dispatch(0, ctx, terminal);
    }
};
// pipeline.use([](auto&ctx,auto next){ if(ctx.request.token.empty()) throw runtime_error("unauthorized"); ctx.user="verified"; next(); });
