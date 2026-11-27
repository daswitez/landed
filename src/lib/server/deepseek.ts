import "server-only";
import { env } from "./env";

/** Minimal DeepSeek client (OpenAI-compatible chat completions API). Server only. */
export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

export type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };

export type Tool = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

/** Max tokens the model may write per reply (≈ 3 short paragraphs). Keeps cost and abuse bounded. */
export const MAX_REPLY_TOKENS = 350;

export async function deepseekChat(messages: ChatMessage[], tools?: Tool[]) {
  const res = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.deepseekApiKey}`,
    },
    body: JSON.stringify({
      model: env.deepseekModel,
      messages,
      tools,
      temperature: 0.3,
      max_tokens: MAX_REPLY_TOKENS,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    throw new Error(`DeepSeek ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    choices: { message: { content: string | null; tool_calls?: ToolCall[] }; finish_reason: string }[];
  };
  return data.choices[0].message;
}
