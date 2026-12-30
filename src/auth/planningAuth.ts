// Operator-selected authorization server. Identity maps to one existing grant.
export type PlanningProvider = Record<
  | "issuer"
  | "endpoint"
  | "client"
  | "secret"
  | "chatClient"
  | "subject"
  | "grant",
  string
>;

export function readProvider(raw?: string): PlanningProvider | undefined {
  if (!raw) return;
  try {
    const p = JSON.parse(raw);
    for (const field of [
      "issuer",
      "endpoint",
      "client",
      "secret",
      "chatClient",
      "subject",
      "grant",
    ])
      if (typeof p?.[field] !== "string" || !p[field].trim()) throw Error();
    for (const field of ["issuer", "endpoint"]) {
      const u = new URL(p[field]);
      if (
        u.protocol !== "https:" ||
        u.username ||
        u.password ||
        u.hash ||
        u.search
      )
        throw Error();
    }
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(p.grant))
      throw Error();
    return p;
  } catch {
    throw Error("Invalid MCP_PLANNING_PROVIDER settings");
  }
}

export function planningAuth(
  p: PlanningProvider,
  origin: string,
  send: typeof fetch = fetch,
) {
  let running = 0;
  const audience = origin + "/mcp";
  const encode = (v: string) => new URLSearchParams({ v }).toString().slice(2);
  const auth =
    "Basic " +
    Buffer.from(encode(p.client) + ":" + encode(p.secret)).toString("base64");
  return async (token: string) => {
    if (running >= 4 || token.length > 8192) return;
    running++;
    try {
      const response = await send(p.endpoint, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(4000),
        headers: { Authorization: auth },
        body: new URLSearchParams({ token, token_type_hint: "access_token" }),
      });
      if (!response.ok) return;
      const c = await response.json();
      const audiences = Array.isArray(c.aud) ? c.aud : [c.aud];
      if (
        c.active === true &&
        c.iss === p.issuer &&
        c.sub === p.subject &&
        c.client_id === p.chatClient &&
        audiences.includes(audience) &&
        typeof c.scope === "string" &&
        c.scope.split(" ").includes("planning") &&
        typeof c.exp === "number" &&
        (c.nbf === undefined ||
          (typeof c.nbf === "number" && c.nbf <= Date.now() / 1000)) &&
        c.exp > Date.now() / 1000
      )
        return p.grant;
      return;
    } catch {
      return;
    } finally {
      running--;
    }
  };
}
