import { getAccessToken, refreshAccessToken, ApiError } from './apiClient';
import { API_BASE_URL } from './env';

export interface ChatMetaEvent {
  routedDomains: string[];
  externalService: boolean;
  providerName: string;
  modelUsed: string | null;
  manualFallback: boolean;
}

export interface ChatToolResultEvent {
  name: string;
  ok: boolean;
  result?: unknown;
  error?: string;
}

export interface ParsedSseEvent {
  event: string;
  data: unknown;
}

export interface PendingConfirmationView {
  pendingActionId: string;
  summary: string;
  expiresAt?: string;
  toolName: string;
}

export function parseSseBuffer(buffer: string): {
  events: ParsedSseEvent[];
  remainder: string;
} {
  const normalized = buffer.replace(/\r\n/g, '\n');
  const blocks = normalized.split('\n\n');
  const remainder = blocks.pop() ?? '';
  const events: ParsedSseEvent[] = [];

  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of trimmed.split('\n')) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) continue;
    const rawData = dataLines.join('\n');
    try {
      events.push({ event: eventName, data: JSON.parse(rawData) as unknown });
    } catch {
      events.push({ event: eventName, data: rawData });
    }
  }

  return { events, remainder };
}

export function extractPendingConfirmation(
  toolResult: ChatToolResultEvent
): PendingConfirmationView | null {
  if (!toolResult.ok || !toolResult.result || typeof toolResult.result !== 'object') {
    return null;
  }
  const obj = toolResult.result as Record<string, unknown>;
  if (!obj.requiresConfirmation) return null;

  const nested =
    obj.pendingAction && typeof obj.pendingAction === 'object'
      ? (obj.pendingAction as Record<string, unknown>)
      : obj.action && typeof obj.action === 'object'
        ? (obj.action as Record<string, unknown>)
        : null;

  const id =
    typeof obj.pendingActionId === 'string'
      ? obj.pendingActionId
      : typeof nested?.id === 'string'
        ? nested.id
        : null;
  if (!id) return null;

  const summary =
    typeof obj.summary === 'string'
      ? obj.summary
      : typeof nested?.summary === 'string'
        ? nested.summary
        : `Confirm ${toolResult.name}`;
  const expiresAt =
    typeof obj.expiresAt === 'string'
      ? obj.expiresAt
      : typeof nested?.expiresAt === 'string'
        ? nested.expiresAt
        : undefined;

  return { pendingActionId: id, summary, expiresAt, toolName: toolResult.name };
}

export interface StreamChatMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
}

export interface StreamChatHandlers {
  onMeta?: (meta: ChatMetaEvent) => void;
  onToolResult?: (result: ChatToolResultEvent) => void;
  onDelta?: (text: string) => void;
  onDone?: (payload: { reply: string; toolResults: ChatToolResultEvent[] }) => void;
}

function dispatchEvent(evt: ParsedSseEvent, handlers: StreamChatHandlers): void {
  if (evt.event === 'meta' && evt.data && typeof evt.data === 'object') {
    handlers.onMeta?.(evt.data as ChatMetaEvent);
  } else if (evt.event === 'tool_result' && evt.data && typeof evt.data === 'object') {
    handlers.onToolResult?.(evt.data as ChatToolResultEvent);
  } else if (evt.event === 'delta' && evt.data && typeof evt.data === 'object') {
    const text = (evt.data as { text?: unknown }).text;
    if (typeof text === 'string') handlers.onDelta?.(text);
  } else if (evt.event === 'done' && evt.data && typeof evt.data === 'object') {
    handlers.onDone?.(evt.data as { reply: string; toolResults: ChatToolResultEvent[] });
  }
}

export async function streamChatRequest(
  messages: StreamChatMessage[],
  handlers: StreamChatHandlers
): Promise<void> {
  const sendFetch = async (token: string | null) =>
    fetch(`${API_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ messages, stream: true }),
    });

  let res: Response;
  try {
    res = await sendFetch(getAccessToken());
    if (res.status === 401) {
      const refreshed = await refreshAccessToken();
      if (refreshed) res = await sendFetch(refreshed);
    }
  } catch {
    throw new ApiError('Unable to reach Verse AI server. Check your connection.', 0, 'OFFLINE');
  }

  if (!res.ok) {
    let message = `Verse AI request failed (${res.status}).`;
    let code: string | undefined;
    try {
      const errJson = (await res.json()) as {
        error?: { code?: string; message?: string; details?: Array<{ path?: string; message?: string }> };
      };
      if (errJson?.error?.message) {
        message = errJson.error.message;
      }
      if (Array.isArray(errJson?.error?.details) && errJson.error.details.length > 0) {
        const detailText = errJson.error.details
          .map((d) => `${d.path ? `${d.path}: ` : ''}${d.message ?? ''}`.trim())
          .filter(Boolean)
          .join('; ');
        if (detailText) message = `${message} (${detailText})`;
      }
      code = errJson?.error?.code;
    } catch {
      // keep default HTTP status message
    }
    throw new ApiError(message, res.status, code);
  }

  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('text/event-stream')) {
    const json = (await res.json()) as ChatMetaEvent & {
      reply: string;
      toolResults: ChatToolResultEvent[];
    };
    handlers.onMeta?.({
      routedDomains: json.routedDomains ?? [],
      externalService: Boolean(json.externalService),
      providerName: json.providerName ?? 'groq',
      modelUsed: json.modelUsed ?? null,
      manualFallback: Boolean(json.manualFallback),
    });
    for (const tr of json.toolResults ?? []) handlers.onToolResult?.(tr);
    handlers.onDelta?.(json.reply ?? '');
    handlers.onDone?.({ reply: json.reply ?? '', toolResults: json.toolResults ?? [] });
    return;
  }

  // Stream progressively when ReadableStream is available (web / modern runtimes).
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parsed = parseSseBuffer(buffer);
      buffer = parsed.remainder;
      for (const evt of parsed.events) dispatchEvent(evt, handlers);
    }
    if (buffer.trim()) {
      const tail = parseSseBuffer(`${buffer}\n\n`);
      for (const evt of tail.events) dispatchEvent(evt, handlers);
    }
    return;
  }

  // Fallback for runtimes without ReadableStream reader (e.g. certain native builds).
  const fullText = await res.text();
  const parsed = parseSseBuffer(`${fullText}\n\n`);
  for (const evt of parsed.events) dispatchEvent(evt, handlers);
}
