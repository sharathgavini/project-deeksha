// Stateless Streamable HTTP. No browser session or owner argument is
// authoritative here. Only an unexpired grant can select the account.
import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { weeklyTools, weeklyCall } from "../planning/weekly/tools.ts";
import { noteCall, noteTools } from "../planning/dailyNote.ts";
import { appGrant, keyDigest } from "../auth/access.ts";
import { clock, day, plain } from "../contracts/checks.ts";
import type { Permission } from "../contracts/access.ts";
import type { Query } from "../db/database.ts";
import { readBody, reply } from "../http.ts";

const kinds = { jobs: "posting", applications: "application", logs: "log" };
const descriptions = {
  summaries: "Counts of entries by status and current revision",
  pending: "Next 50 pending entries, without notes",
  jobs: "Most recent 25 job postings",
  applications: "Most recent 25 applications",
  logs: "Most recent 25 learning logs",
  schedule:
    "Propose moving one pending entry. The owner must approve in Deeksha.",
};
const text = { type: "string" };
const move = {
  entry: text,
  day: text,
  time: text,
  rev: { type: "integer" },
  key: text,
};
const tools = (scopes: Permission[]) =>
  scopes
    .filter((name) => name !== "planning" && name !== "note")
    .map((name) => {
      const properties = name === "schedule" ? move : {};
      return {
        name,
        description: descriptions[name],
        inputSchema: {
          type: "object",
          properties,
          required: Object.keys(properties),
          additionalProperties: false,
        },
      };
    });

export async function mcp(
  query: Query,
  req: IncomingMessage,
  res: ServerResponse,
  origin: string,
  verifyPlanning?: (token: string) => Promise<string | undefined>,
  today?: () => string,
) {
  if (req.method === "GET") {
    res.writeHead(405, { Allow: "POST" });
    res.end();
    return;
  }
  if (
    req.method !== "POST" ||
    (req.headers.origin && req.headers.origin !== origin) ||
    req.headers["content-type"]?.split(";")[0] !== "application/json"
  )
    return reply(res, [403]);
  const bearer = req.headers.authorization?.match(/^Bearer ([^\s]+)$/i)?.[1];
  const denied = () => {
    if (verifyPlanning)
      res.setHeader(
        "WWW-Authenticate",
        `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`,
      );
    return reply(res, [401]);
  };
  if (!bearer) return denied();
  const b = await readBody(req);
  if (typeof b === "number") return reply(res, [b]);
  type Grant = {
    id: string;
    owner: number;
    scopes: Permission[];
  };
  let grant: Grant | undefined;
  if (/^[a-f0-9]{64}$/.test(bearer))
    [grant] = await query<Grant>(
      "SELECT id,owner,scopes FROM access_keys WHERE digest=$1 AND expires>now() AND scopes<>'[]'::jsonb",
      [keyDigest(bearer)],
    );
  else if (verifyPlanning) {
    const id = await verifyPlanning(bearer);
    if (id)
      [grant] = await query<Grant>(
        "SELECT id,owner,scopes FROM access_keys WHERE id=$1 AND expires>now() AND " +
          appGrant,
        [id],
      );
  }
  if (!grant) return denied();
  const { id, method, params } = b;
  if (b.jsonrpc !== "2.0") return reply(res, [400]);
  if (method === "notifications/initialized") {
    res.writeHead(202);
    res.end();
    return;
  }
  if (typeof id !== "number" && typeof id !== "string")
    return reply(res, [400]);
  const ok = (result: unknown) =>
    reply(res, [200, { jsonrpc: "2.0", id, result }]);
  if (method === "initialize")
    return ok({
      protocolVersion: "2025-06-18",
      capabilities: { tools: {} },
      serverInfo: { name: "Deeksha", version: "1.0" },
    });
  if (method === "ping") return ok({});
  if (method === "tools/list")
    return ok({
      tools: [
        ...tools(grant.scopes),
        ...(grant.scopes.includes("planning") ? weeklyTools : []),
        ...(grant.scopes.includes("note") ? noteTools : []),
      ],
    });
  if (method !== "tools/call" || !plain(params))
    return reply(res, [
      200,
      {
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: "Unknown method" },
      },
    ]);
  const name = params.name;
  if (
    grant.scopes.includes("planning") &&
    weeklyTools.some((t) => t.name === name)
  ) {
    const [status, value] = await weeklyCall(
      query,
      String(grant.owner),
      grant.id,
      String(name),
      params.arguments,
    );
    return status === 200
      ? ok({ content: [{ type: "text", text: JSON.stringify(value) }] })
      : reply(res, [status]);
  }
  if (grant.scopes.includes("note") && noteTools.some((t) => t.name === name)) {
    const [status, value] = await noteCall(
      query,
      String(grant.owner),
      grant.id,
      String(name),
      params.arguments ?? {},
      today,
    );
    return status === 200
      ? ok({ content: [{ type: "text", text: JSON.stringify(value) }] })
      : reply(res, [status]);
  }
  if (
    name === "planning" ||
    name === "note" ||
    !grant.scopes.includes(name as Permission)
  )
    return reply(res, [403]);
  const args = params.arguments ?? {};
  if (!plain(args) || (name !== "schedule" && Object.keys(args).length))
    return reply(res, [400]);
  const owner = String(grant.owner);
  const answer = (result: unknown) =>
    ok({ content: [{ type: "text", text: JSON.stringify(result) }] });
  if (name === "schedule") {
    const { entry, key, rev, time } = args;
    if (
      Object.keys(args).length !== 5 ||
      typeof entry !== "string" ||
      !entry ||
      entry.length > 256 ||
      entry.includes("\0") ||
      typeof key !== "string" ||
      !/^[-\w]{1,100}$/.test(key) ||
      typeof rev !== "number" ||
      !Number.isInteger(rev) ||
      rev < 0 ||
      rev > 2147483647 ||
      !day(args.day) ||
      !clock(time)
    )
      return reply(res, [400]);
    const values = [grant.id, key, JSON.stringify(args)];
    // Return the original decision on retry, even if approval changed the revision.
    const previous = async () =>
      query(
        "SELECT id,state FROM move_requests WHERE grant_id=$1 AND nonce=$2 AND change=$3::jsonb",
        values,
      );
    const [known] = await previous();
    if (known) return answer(known);
    const [row] = await query(
      `INSERT INTO move_requests(grant_id,nonce,change,id)
 SELECT $1,$2,$3::jsonb,$4 FROM entries e JOIN users u ON u.id=e.owner
 WHERE e.owner=$5 AND e.id=$6 AND e.removed IS NULL AND e.status='Pending' AND u.rev=$7
 AND (SELECT count(*) FROM move_requests WHERE grant_id=$1)<100
 ON CONFLICT DO NOTHING RETURNING id,state`,
      [...values, randomUUID(), owner, entry, String(rev)],
    );
    const result = row ?? (await previous())[0];
    return result ? answer(result) : reply(res, [409]);
  }
  if (name === "summaries")
    return answer(
      await query(
        "SELECT u.rev,e.status,count(e.id)::int AS count FROM users u LEFT JOIN entries e ON e.owner=u.id AND e.removed IS NULL WHERE u.id=$1 GROUP BY u.rev,e.status",
        [owner],
      ),
    );
  if (name === "pending")
    return answer(
      await query(
        "SELECT e.id,e.title,e.day,e.at_time,u.rev FROM entries e JOIN users u ON u.id=e.owner WHERE e.owner=$1 AND e.status='Pending' AND e.removed IS NULL ORDER BY e.day,e.at_time,e.id LIMIT 50",
        [owner],
      ),
    );
  return answer(
    await query(
      "SELECT id,parent,body FROM records WHERE owner=$1 AND kind=$2 AND NOT archived ORDER BY seq DESC LIMIT 25",
      [owner, kinds[name as keyof typeof kinds]],
    ),
  );
}
