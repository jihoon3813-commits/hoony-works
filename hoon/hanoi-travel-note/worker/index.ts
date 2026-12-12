import handler from "vinext/server/fetch-handler";

// This ZIP is a local development workspace. Only a trusted deployment
// gateway should supply identity headers to the production app.
export default {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    if (import.meta.env.DEV) {
      const local = new Request(request);
      for (const key of Array.from(local.headers.keys())) {
        if (key.startsWith("oai-authenticated-user-"))
          local.headers.delete(key);
      }
      return handler.fetch(local, env, ctx);
    }
    return handler.fetch(request, env, ctx);
  },
};
