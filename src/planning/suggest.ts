import type { Config } from "../config.ts";
import type { Api } from "../contracts/api.ts";
import type { Answer } from "../http.ts";

// Asks a model on the local network which area an entry belongs to.
export async function suggestArea(
  model: NonNullable<Config["model"]>,
  text: unknown,
): Promise<Answer<Api["classify"]["response"]>> {
  const r = await fetch(model.url + "/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      model: model.name,
      max_tokens: 12,
      messages: [
        {
          role: "system",
          content:
            "Reply with one category only: Inbox, Planner, Learn, Career, Health, Create, Life.",
        },
        { role: "user", content: String(text).slice(0, 500) },
      ],
    }),
  });
  if (!r.ok) return [503];
  const answer = (await r.json()) as {
    choices?: { message?: { content?: unknown } }[];
  };
  const category = answer.choices?.[0]?.message?.content;
  return typeof category === "string"
    ? [200, { category: category.trim() }]
    : [503];
}
