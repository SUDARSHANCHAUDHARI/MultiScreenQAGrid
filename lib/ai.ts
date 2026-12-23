import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";

export type AIProvider = "claude" | "openai";

export interface AICredentials {
  provider: AIProvider;
  apiKey: string;
}

export const MISSING_KEY_ERROR = "Add your own Anthropic or OpenAI API key first";

// Each caller supplies their own key. There is no server-side fallback key.
export function readCredentials(request: Request): AICredentials | null {
  const apiKey = request.headers.get("x-ai-key")?.trim();
  const provider = request.headers.get("x-ai-provider");
  if (!apiKey || (provider !== "claude" && provider !== "openai")) return null;
  return { provider, apiKey };
}

// Logs only the error name and status, because provider messages can echo part of the key.
export function describeAIError(
  err: unknown,
  fallback: { error: string; status: number }
): { error: string; status: number } {
  const status =
    err instanceof Anthropic.APIError || err instanceof OpenAI.APIError ? err.status : undefined;
  console.error("AI call failed", err instanceof Error ? err.name : "unknown", status ?? "");
  if (status === 401 || status === 403) {
    return { error: "The AI provider rejected your API key", status: 400 };
  }
  if (status === 429) {
    return { error: "Your AI provider rate limit or quota was reached", status: 429 };
  }
  return fallback;
}

// Explicit nulls stop the SDKs from adding credentials from the server's environment.
function openAIClient(apiKey: string): OpenAI {
  return new OpenAI({ apiKey, organization: null, project: null });
}

function anthropicClient(apiKey: string): Anthropic {
  return new Anthropic({ apiKey, authToken: null });
}

export async function analyzeScreensWithAI(
  { provider, apiKey }: AICredentials,
  screensJson: string
): Promise<string> {
  const systemPrompt = `You are an expert QA analyst for a digital signage monitoring platform.
Analyze the provided screen data and detect anomalies.
For each screen, identify issues based on: status (OK/WARNING/CRITICAL/OFFLINE), last seen timestamp (stale > 5 minutes), and metadata.
Return a JSON array of anomalies with this shape:
[
  {
    "screenId": "string",
    "screenName": "string",
    "type": "OFFLINE | PERFORMANCE | VISUAL | SYNC",
    "severity": "LOW | MEDIUM | HIGH | CRITICAL",
    "description": "string"
  }
]
Only include screens that have genuine issues. Return an empty array [] if everything looks healthy.`;

  const userPrompt = `Analyze these screens and detect anomalies:\n\n${screensJson}`;

  if (provider === "openai") {
    const client = openAIClient(apiKey);
    const response = await client.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
    });
    return response.choices[0]?.message?.content ?? "[]";
  }

  const client = anthropicClient(apiKey);
  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2048,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  });

  const block = response.content[0];
  if (block.type === "text") return block.text;
  return "[]";
}

export async function compareReleasesWithAI(
  { provider, apiKey }: AICredentials,
  beforeJson: string,
  afterJson: string
): Promise<string> {
  const systemPrompt = `You are an expert QA analyst for digital signage screens.
Compare two sets of screen data (before and after a release).
Identify which screens changed status, which degraded, and which improved.
Return a JSON array of diffs with this shape:
[
  {
    "screenId": "string",
    "screenName": "string",
    "statusBefore": "OK | WARNING | CRITICAL | OFFLINE",
    "statusAfter": "OK | WARNING | CRITICAL | OFFLINE",
    "changed": true
  }
]
Only include screens where statusBefore !== statusAfter (changed: true). Return [] if no changes.`;

  const userPrompt = `BEFORE screens:\n${beforeJson}\n\nAFTER screens:\n${afterJson}`;

  if (provider === "openai") {
    const client = openAIClient(apiKey);
    const response = await client.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
    });
    return response.choices[0]?.message?.content ?? "[]";
  }

  const client = anthropicClient(apiKey);
  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2048,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  });

  const block = response.content[0];
  if (block.type === "text") return block.text;
  return "[]";
}
