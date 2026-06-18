import Anthropic from "@anthropic-ai/sdk";
import { Hono } from "hono";
import { z } from "zod";
import { list_sessions, search_library, start_playback } from "../lib/library";
import { getProvider } from "../lib/providers";
import type { LibraryItem } from "../lib/providers";
import type { ChatResponse, Recommendation } from "../types";

const client = new Anthropic();
const MODEL = "claude-opus-4-6";

const mediaRouter = new Hono();

mediaRouter.get("/tools/sessions", async (c) => {
  return c.json({ data: await list_sessions() });
});

mediaRouter.get("/tools/resume", async (c) => {
  return c.json({ data: await getProvider().getResume() });
});

const playbackSchema = z.object({ itemId: z.string(), sessionId: z.string() });

mediaRouter.post("/tools/playback", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = playbackSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: { message: "Invalid request body", code: "INVALID_BODY" } },
      400
    );
  }
  const { itemId, sessionId } = parsed.data;
  return c.json({ data: start_playback(itemId, sessionId) });
});

function stripFences(text: string): string {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

function fallbackRecommendations(library: LibraryItem[]): Recommendation[] {
  return library.slice(0, 4).map((item) => ({
    itemId: item.itemId,
    title: item.title,
    year: item.year,
    runtimeMinutes: item.runtimeMinutes,
    genre: item.genre,
    badgeText: "Recommended for you",
    gradientSeed: item.itemId,
  }));
}

mediaRouter.get("/tools/recommendations", async (c) => {
  const provider = getProvider();
  const [library, resume] = await Promise.all([
    provider.listLibrary(),
    provider.getResume(),
  ]);

  try {
    if (library.length === 0) {
      throw new Error("Library is empty; cannot generate recommendations");
    }
    const system = `You are a media recommendation engine for a personal streaming library.

The user's full library (JSON):
${JSON.stringify(library)}

The user's in-progress "resume" queue (JSON):
${JSON.stringify(resume)}

Pick exactly 4 recommendations the user has NOT finished watching. Reason about mood, genre similarity, and what pairs well with what they're already watching. Prefer a varied, appealing mix.

Return STRICT JSON ONLY — a JSON array of exactly 4 objects, each with this exact shape:
{"itemId": string, "title": string, "year": number, "runtimeMinutes": number, "genre": string, "badgeText": string, "gradientSeed": string}

Rules:
- itemId, title, year, runtimeMinutes, genre MUST be copied exactly from a matching library item.
- gradientSeed MUST equal that item's itemId.
- badgeText is a SHORT model-generated reason (max ~3 words), e.g. "For your mood", "Similar to Dune", "Late-night pick".
- Output ONLY the JSON array. No prose, no markdown fences, no commentary.`;

    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 4000,
      // Picking 4 titles is a light task — low effort keeps this fast on screen load.
      output_config: { effort: "low" },
      system,
      messages: [{ role: "user", content: "Give me my 4 recommendations now." }],
    });

    const textBlock = response.content.find(
      (b): b is Anthropic.TextBlock => b.type === "text"
    );
    if (!textBlock) throw new Error("No text block in response");

    const parsed = JSON.parse(stripFences(textBlock.text)) as Recommendation[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error("Parsed recommendations not a non-empty array");
    }

    return c.json({ data: parsed.slice(0, 4) });
  } catch (err) {
    console.error("[recommendations] falling back:", err);
    return c.json({ data: fallbackRecommendations(library) });
  }
});

const chatTools: Anthropic.Tool[] = [
  {
    name: "search_library",
    description:
      "Search the user's media library by a case-insensitive substring of title or genre. Returns matching items with their itemId.",
    input_schema: {
      type: "object",
      properties: { query: { type: "string", description: "Search text" } },
      required: ["query"],
    },
  },
  {
    name: "list_sessions",
    description:
      "List the user's playback device sessions (TVs, tablets, etc). Use to find an active device's sessionId.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "start_playback",
    description:
      "Start playing a library item on a device session. Provide the itemId (from search_library) and a sessionId (from list_sessions).",
    input_schema: {
      type: "object",
      properties: {
        itemId: { type: "string" },
        sessionId: { type: "string" },
      },
      required: ["itemId", "sessionId"],
    },
  },
];

async function executeChatTool(
  name: string,
  input: unknown
): Promise<{ result: string; playback?: ChatResponse["played"] }> {
  const obj = (input ?? {}) as Record<string, unknown>;
  switch (name) {
    case "search_library": {
      const query = typeof obj.query === "string" ? obj.query : "";
      return { result: JSON.stringify(await search_library(query)) };
    }
    case "list_sessions":
      return { result: JSON.stringify(await list_sessions()) };
    case "start_playback": {
      const itemId = typeof obj.itemId === "string" ? obj.itemId : "";
      const sessionId = typeof obj.sessionId === "string" ? obj.sessionId : "";
      const playbackResult = await start_playback(itemId, sessionId);
      const played =
        playbackResult.status === "playing" && playbackResult.nowPlaying
          ? {
              itemId: playbackResult.nowPlaying.itemId,
              title: playbackResult.nowPlaying.title,
              deviceName: playbackResult.nowPlaying.deviceName,
            }
          : undefined;
      return { result: JSON.stringify(playbackResult), playback: played };
    }
    default:
      return { result: JSON.stringify({ error: `Unknown tool: ${name}` }) };
  }
}

const chatSchema = z.object({
  message: z.string().min(1),
  sessionId: z.string().optional(),
});

mediaRouter.post("/chat", async (c) => {
  {
    const body = await c.req.json().catch(() => null);
    const parsedBody = chatSchema.safeParse(body);
    if (!parsedBody.success) {
      return c.json(
        { error: { message: "Invalid request body", code: "INVALID_BODY" } },
        400
      );
    }
    const { message, sessionId } = parsedBody.data;

    const sessions = await list_sessions();
    const activeSession =
      (sessionId
        ? sessions.find((s) => s.sessionId === sessionId)
        : undefined) ?? sessions.find((s) => s.active);
    const defaultSessionId = activeSession?.sessionId ?? sessions[0]?.sessionId ?? "s1";

    const system = `You are a helpful media assistant for a personal streaming app.

You can search the user's library, list their devices, and start playback.

When the user asks to play something:
1. Call search_library to find the matching item and its itemId.
2. Call start_playback with that itemId and sessionId "${defaultSessionId}" (the user's active device). Only call list_sessions if you need to choose a different device.
Keep replies short, friendly, and conversational. Confirm what you played and on which device.`;

    const messages: Anthropic.MessageParam[] = [
      { role: "user", content: message },
    ];

    let played: ChatResponse["played"] = null;
    let reply = "";

    try {
      for (let i = 0; i < 8; i++) {
        const response = await client.messages.create({
          model: MODEL,
          max_tokens: 4000,
          thinking: { type: "adaptive" },
          system,
          tools: chatTools,
          messages,
        });

        if (response.stop_reason === "pause_turn") {
          messages.push({ role: "assistant", content: response.content });
          continue;
        }

        const toolUseBlocks = response.content.filter(
          (b): b is Anthropic.ToolUseBlock => b.type === "tool_use"
        );

        if (toolUseBlocks.length === 0) {
          reply = response.content
            .filter((b): b is Anthropic.TextBlock => b.type === "text")
            .map((b) => b.text)
            .join("\n")
            .trim();
          break;
        }

        messages.push({ role: "assistant", content: response.content });

        const toolResults: Anthropic.ToolResultBlockParam[] = [];
        for (const block of toolUseBlocks) {
          const { result, playback } = await executeChatTool(block.name, block.input);
          if (playback) played = playback;
          toolResults.push({
            type: "tool_result",
            tool_use_id: block.id,
            content: result,
          });
        }
        messages.push({ role: "user", content: toolResults });
      }
    } catch (err) {
      console.error("[chat] error:", err);
      return c.json(
        { error: { message: "Chat request failed", code: "CHAT_ERROR" } },
        500
      );
    }

    const responseBody: ChatResponse = {
      reply: reply || "Sorry, I couldn't come up with a response.",
      played,
    };
    return c.json({ data: responseBody });
  }
});

export { mediaRouter };
