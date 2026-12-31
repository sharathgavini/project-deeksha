import { readProvider } from "./auth/planningAuth.ts";
// Settings from the environment. Anything unsafe stops the server at the start.
export function readConfig(env: NodeJS.ProcessEnv) {
  const { DATABASE_URL, INVITE, ORIGIN, DEMO } = env;
  if (!INVITE || !ORIGIN || (!DEMO && !DATABASE_URL))
    throw Error("Set INVITE, ORIGIN and DATABASE_URL");
  if (INVITE.length < 16) throw Error("INVITE needs 16 characters or more");
  if (env.ACCESS_ADMIN_ID && !/^[1-9][0-9]{0,9}$/.test(env.ACCESS_ADMIN_ID))
    throw Error("ACCESS_ADMIN_ID must be an existing account number");
  const demo = DEMO === "1";
  if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET))
    throw Error("Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET together");
  if (!demo && !ORIGIN.startsWith("https://"))
    throw Error("Require HTTPS through your reverse proxy");
  if (demo && !ORIGIN.startsWith("http://127.0.0.1:"))
    throw Error("Demo is loopback only");
  // Every request that changes something is compared with this address. In any
  // other form than the one browsers send, the server would refuse them all.
  if (!demo && (!URL.canParse(ORIGIN) || new URL(ORIGIN).origin !== ORIGIN))
    throw Error(
      "ORIGIN must be the address alone, in small letters, such as https://deeksha.example, without a slash at the end or :443",
    );
  return {
    provider: readProvider(env.MCP_PLANNING_PROVIDER),
    ...(env.ACCESS_ADMIN_ID ? { adminId: env.ACCESS_ADMIN_ID } : {}),
    ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            id: env.GOOGLE_CLIENT_ID,
            secret: env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {}),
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
