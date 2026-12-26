// Settings from the environment. Anything unsafe stops the server at the start.
export function readConfig(env: NodeJS.ProcessEnv) {
  const { DATABASE_URL, INVITE, ORIGIN, DEMO } = env;
  if (!INVITE || INVITE.length < 16 || !ORIGIN || (!DEMO && !DATABASE_URL))
    throw Error("Set INVITE, ORIGIN and DATABASE_URL");
  const demo = DEMO === "1";
  if (!demo && !ORIGIN.startsWith("https://"))
    throw Error("Require HTTPS through your reverse proxy");
  if (demo && !ORIGIN.startsWith("http://127.0.0.1:"))
    throw Error("Demo is loopback only");
  return {
    invitation: INVITE,
    origin: ORIGIN,
    databaseUrl: DATABASE_URL,
    // An in-memory database that is gone when the server stops.
    demo,
    port: demo ? Number(new URL(ORIGIN).port || 3000) : 3000,
    host: demo ? "127.0.0.1" : "0.0.0.0",
    model:
      env.LOCAL_MODEL_URL && env.LOCAL_MODEL
        ? { url: env.LOCAL_MODEL_URL, name: env.LOCAL_MODEL }
        : null,
  };
}
export type Config = ReturnType<typeof readConfig>;
