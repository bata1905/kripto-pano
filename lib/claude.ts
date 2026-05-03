const ANTHROPIC_VERSION = "2023-06-01";

export async function claudeMessagesText(params: {
  system?: string;
  user: string;
  maxTokens?: number;
}): Promise<string> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    throw new Error("ANTHROPIC_API_KEY tanımlı değil");
  }

  const model =
    process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-6";

  const body: Record<string, unknown> = {
    model,
    max_tokens: params.maxTokens ?? 2048,
    messages: [{ role: "user", content: params.user }],
  };
  if (params.system) {
    body.system = params.system;
  }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": ANTHROPIC_VERSION,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Claude API ${res.status}: ${t.slice(0, 400)}`);
  }

  const json = (await res.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  const parts = json.content ?? [];
  const text = parts
    .filter((p) => p.type === "text" && p.text)
    .map((p) => p.text as string)
    .join("\n")
    .trim();

  if (!text) throw new Error("Claude boş yanıt döndü");
  return text;
}
