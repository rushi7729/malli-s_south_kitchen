interface Env {
  GEMINI_API_KEY?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

interface MenuItemPayload {
  id?: unknown;
  name?: unknown;
  category?: unknown;
  price?: unknown;
  isVeg?: unknown;
  isAvailable?: unknown;
  spiceLevel?: unknown;
  description?: unknown;
}

interface HistoryPayload {
  role?: unknown;
  text?: unknown;
}

interface InteractionContentBlock {
  type?: string;
  text?: string;
}

interface InteractionStep {
  type?: string;
  content?: InteractionContentBlock[];
}

interface InteractionResponse {
  output_text?: string;
  steps?: InteractionStep[];
  error?: { message?: string };
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function extractOutputText(data: InteractionResponse): string {
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text;
  }
  const steps = Array.isArray(data.steps) ? data.steps : [];
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const step = steps[i];
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      const text = step.content
        .filter((part) => part?.type === 'text' && typeof part.text === 'string')
        .map((part) => part.text ?? '')
        .join('')
        .trim();
      if (text) return text;
    }
  }
  return '';
}

function safeJsonParseObject(raw: string): Record<string, unknown> {
  if (!raw) return {};
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  try {
    const parsed: unknown = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const apiKey = context.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return jsonResponse(
      {
        error:
          'GEMINI_API_KEY is missing. Add it in Cloudflare Pages > Settings > Variables and Secrets, then redeploy.',
      },
      500,
    );
  }

  let body: { message?: unknown; menuItems?: unknown; history?: unknown };
  try {
    body = (await context.request.json()) as {
      message?: unknown;
      menuItems?: unknown;
      history?: unknown;
    };
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) {
    return jsonResponse({ error: 'Please enter a message for the concierge.' }, 400);
  }

  const rawMenu = Array.isArray(body.menuItems) ? (body.menuItems as MenuItemPayload[]) : [];
  const safeMenu = rawMenu.slice(0, 40).map((item) => ({
    id: String(item?.id ?? ''),
    name: String(item?.name ?? ''),
    category: String(item?.category ?? ''),
    price: Number(item?.price ?? 0),
    isVeg: Boolean(item?.isVeg),
    isAvailable: Boolean(item?.isAvailable),
    spiceLevel: String(item?.spiceLevel ?? 'Medium'),
    description: String(item?.description ?? ''),
  }));
  const availableIds = new Set(safeMenu.filter((item) => item.isAvailable && item.id).map((item) => item.id));

  const rawHistory = Array.isArray(body.history) ? (body.history as HistoryPayload[]) : [];
  const recentHistory = rawHistory
    .slice(-6)
    .map((h) => `${h?.role === 'user' ? 'Customer' : 'Concierge'}: ${String(h?.text ?? '').slice(0, 300)}`)
    .join('\n');

  const prompt = [
    'LIVE MENU CATALOG (use exact IDs and prices in ₹):',
    JSON.stringify(safeMenu),
    recentHistory ? `\nRECENT CONVERSATION:\n${recentHistory}` : '',
    `\nCUSTOMER REQUEST: ${message.slice(0, 600)}`,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
        'User-Agent': 'aistudio-build',
      },
      body: JSON.stringify({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          "You are the friendly Culinary Concierge for Malli's South Kitchen, a women-owned authentic South Indian home kitchen in Pune. " +
          'Recommend dishes ONLY from the provided LIVE MENU CATALOG that have isAvailable=true. ' +
          'Respect dietary needs (veg vs non-veg), spice tolerance, and budget. Keep replies warm, crisp, and under 80 words. ' +
          'IMPORTANT: Ordering is available through Ownly or WhatsApp — invite the customer to tap "Order on Ownly" or "WhatsApp" on any recommended dish.',
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: {
                type: 'string',
                description: 'Helpful, appetizing response to the customer.',
              },
              recommendedDishIds: {
                type: 'array',
                items: { type: 'string' },
                description: 'Up to 3 matching dish IDs from the live menu catalog.',
              },
            },
            required: ['reply', 'recommendedDishIds'],
          },
        },
        store: false,
      }),
    });

    const data = (await upstream.json().catch(() => ({}))) as InteractionResponse;
    if (!upstream.ok) {
      const upstreamMsg = data.error?.message || '';
      if (upstream.status === 403) {
        return jsonResponse(
          { error: 'Gemini API permission denied. Please verify GEMINI_API_KEY in Cloudflare Pages.' },
          403,
        );
      }
      if (upstream.status === 429) {
        return jsonResponse(
          { error: 'Menu AI rate limit reached. Please try again in a moment.' },
          429,
        );
      }
      return jsonResponse(
        { error: upstreamMsg || 'Menu AI could not respond right now. Please try again.' },
        upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502,
      );
    }

    const parsed = safeJsonParseObject(extractOutputText(data));
    const reply =
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : 'Here are our top freshly prepared South Indian dishes for you.';
    const recommendedDishIds = Array.isArray(parsed.recommendedDishIds)
      ? parsed.recommendedDishIds
          .map((id) => String(id))
          .filter((id) => availableIds.has(id))
          .slice(0, 3)
      : [];

    return jsonResponse({ reply, recommendedDishIds });
  } catch {
    return jsonResponse(
      { error: 'Unable to reach Menu AI right now. Please try again shortly.' },
      502,
    );
  }
}
