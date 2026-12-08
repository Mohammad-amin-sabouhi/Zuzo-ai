import type { ApiMessage, Provider, ToolCall, ToolDef } from './types';

export function normalizeBaseUrl(base: string): string {
  let url = (base || '').trim().replace(/\s+/g, '');
  if (!url) return '';
  url = url.replace(/\/+$/, '');
  url = url.replace(/\/chat\/completions$/i, '');
  url = url.replace(/\/completions$/i, '');
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  return url;
}

function headers(provider: Provider): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  const key = (provider.apiKey || '').trim();
  if (key) h.Authorization = `Bearer ${key}`;
  return h;
}

const STATUS_MESSAGES: Record<number, string> = {
  400: 'درخواست نامعتبر بود',
  401: 'کلید API نامعتبر است',
  403: 'دسترسی به این پروایدر مجاز نیست',
  404: 'آدرس Base URL یا نام مدل پیدا نشد',
  413: 'حجم درخواست بیش از حد مجاز است',
  422: 'پارامترهای درخواست پذیرفته نشد',
  429: 'محدودیت تعداد درخواست یا اعتبار به پایان رسیده',
  500: 'خطای داخلی سرور پروایدر',
  502: 'پروایدر پاسخ معتبری برنگرداند',
  503: 'سرویس پروایدر موقتاً در دسترس نیست',
};

async function readError(res: Response): Promise<string> {
  let detail = '';
  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      detail =
        json?.error?.message ||
        json?.error?.error ||
        json?.message ||
        json?.detail ||
        (typeof json?.error === 'string' ? json.error : '') ||
        '';
    } catch {
      detail = text.slice(0, 300);
    }
  } catch {
    /* ignore */
  }
  const base = STATUS_MESSAGES[res.status] || `خطای سرور (${res.status})`;
  return detail ? `${base}: ${detail}` : base;
}

export type StreamEvent =
  | { type: 'text'; value: string }
  | { type: 'reasoning'; value: string }
  | { type: 'tool_calls'; value: ToolCall[] }
  | { type: 'usage'; input: number; output: number };

export interface StreamOptions {
  provider: Provider;
  model: string;
  messages: ApiMessage[];
  signal?: AbortSignal;
  tools?: ToolDef[];
  temperature?: number;
}

interface ToolAccumulator {
  [index: number]: { id: string; name: string; args: string };
}

export async function* streamChat(opts: StreamOptions): AsyncGenerator<StreamEvent> {
  const base = normalizeBaseUrl(opts.provider.baseUrl);
  if (!base) throw new Error('آدرس Base URL پروایدر تنظیم نشده است');
  if (!opts.model) throw new Error('مدلی انتخاب نشده است');
  const url = `${base}/chat/completions`;

  const payload: Record<string, unknown> = {
    model: opts.model,
    messages: opts.messages,
    stream: true,
    stream_options: { include_usage: true },
  };
  if (opts.tools && opts.tools.length) {
    payload.tools = opts.tools;
    payload.tool_choice = 'auto';
  }
  if (typeof opts.temperature === 'number') payload.temperature = opts.temperature;

  let res = await fetch(url, {
    method: 'POST',
    headers: headers(opts.provider),
    body: JSON.stringify(payload),
    signal: opts.signal,
  }).catch((err: unknown) => {
    throw new Error(networkMessage(err));
  });

  if (!res.ok && res.status === 400) {
    // Some compatible servers reject stream_options — retry without it.
    const first = await readError(res);
    const retry = { ...payload };
    delete retry.stream_options;
    res = await fetch(url, {
      method: 'POST',
      headers: headers(opts.provider),
      body: JSON.stringify(retry),
      signal: opts.signal,
    }).catch((err: unknown) => {
      throw new Error(networkMessage(err));
    });
    if (!res.ok) throw new Error(await readError(res));
    void first;
  } else if (!res.ok) {
    throw new Error(await readError(res));
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json') || !res.body) {
    const json = await res.json().catch(() => null);
    const choice = json?.choices?.[0];
    const text = choice?.message?.content;
    if (typeof text === 'string' && text) yield { type: 'text', value: text };
    const usage = json?.usage;
    if (usage) {
      yield {
        type: 'usage',
        input: Number(usage.prompt_tokens) || 0,
        output: Number(usage.completion_tokens) || 0,
      };
    }
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finished = false;
  const toolAcc: ToolAccumulator = {};

  try {
    while (!finished) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith(':') || line.startsWith('event:')) continue;
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data) continue;
        if (data === '[DONE]') {
          finished = true;
          break;
        }
        let json: any;
        try {
          json = JSON.parse(data);
        } catch {
          continue;
        }
        if (json?.error) {
          throw new Error(json.error?.message || 'خطای پروایدر در میانه پاسخ');
        }
        const delta = json?.choices?.[0]?.delta;
        if (delta) {
          const reasoning = delta.reasoning_content || delta.reasoning;
          if (typeof reasoning === 'string' && reasoning) {
            yield { type: 'reasoning', value: reasoning };
          }
          if (typeof delta.content === 'string' && delta.content) {
            yield { type: 'text', value: delta.content };
          }
          if (Array.isArray(delta.tool_calls)) {
            for (const call of delta.tool_calls) {
              const index = typeof call.index === 'number' ? call.index : 0;
              const current = toolAcc[index] || { id: '', name: '', args: '' };
              if (call.id) current.id = call.id;
              if (call.function?.name) current.name = call.function.name;
              if (call.function?.arguments) current.args += call.function.arguments;
              toolAcc[index] = current;
            }
          }
        }
        if (json?.usage) {
          yield {
            type: 'usage',
            input: Number(json.usage.prompt_tokens) || 0,
            output: Number(json.usage.completion_tokens) || 0,
          };
        }
      }
    }
  } finally {
    try {
      reader.cancel();
    } catch {
      /* stream already closed */
    }
  }

  const calls = Object.values(toolAcc)
    .filter((c) => c.name)
    .map((c, i) => ({ id: c.id || `call_${Date.now()}_${i}`, name: c.name, args: c.args || '{}' }));
  if (calls.length) yield { type: 'tool_calls', value: calls };
}

function networkMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (/abort/i.test(message)) return 'درخواست متوقف شد';
  if (/Failed to fetch|NetworkError|ERR_|Load failed/i.test(message)) {
    return 'اتصال به پروایدر برقرار نشد. Base URL و اینترنت را بررسی کنید';
  }
  return message;
}

export interface ConnectionResult {
  ok: boolean;
  message: string;
  models?: string[];
}

export async function testConnection(provider: Provider): Promise<ConnectionResult> {
  const base = normalizeBaseUrl(provider.baseUrl);
  if (!base) return { ok: false, message: 'آدرس Base URL را وارد کنید' };
  try {
    const res = await fetch(`${base}/models`, { headers: headers(provider) });
    if (res.ok) {
      const json = await res.json().catch(() => null);
      const models: string[] = Array.isArray(json?.data)
        ? json.data.map((m: any) => String(m?.id ?? '')).filter(Boolean)
        : [];
      return {
        ok: true,
        message: models.length
          ? `اتصال برقرار شد — ${models.length} مدل در دسترس است`
          : 'اتصال برقرار شد',
        models,
      };
    }
    if (res.status === 401 || res.status === 403) {
      return { ok: false, message: 'کلید API پذیرفته نشد' };
    }
    // Some gateways block /models: validate by sending a tiny completion.
    if (provider.models[0]) {
      const chat = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: headers(provider),
        body: JSON.stringify({
          model: provider.models[0],
          messages: [{ role: 'user', content: 'سلام' }],
          max_tokens: 1,
          stream: false,
        }),
      });
      if (chat.ok) return { ok: true, message: 'اتصال برقرار شد' };
      return { ok: false, message: await readError(chat) };
    }
    return { ok: false, message: await readError(res) };
  } catch (err) {
    return { ok: false, message: networkMessage(err) };
  }
}

export async function fetchModels(provider: Provider): Promise<string[]> {
  const base = normalizeBaseUrl(provider.baseUrl);
  if (!base) return [];
  try {
    const res = await fetch(`${base}/models`, { headers: headers(provider) });
    if (!res.ok) return [];
    const json = await res.json().catch(() => null);
    if (!Array.isArray(json?.data)) return [];
    return json.data.map((m: any) => String(m?.id ?? '')).filter(Boolean);
  } catch {
    return [];
  }
}

export interface ImageResult {
  dataUrl?: string;
  url?: string;
  revisedPrompt?: string;
}

export async function generateImage(opts: {
  provider: Provider;
  model: string;
  prompt: string;
  size: string;
  signal?: AbortSignal;
}): Promise<ImageResult[]> {
  const base = normalizeBaseUrl(opts.provider.baseUrl);
  if (!base) throw new Error('آدرس Base URL پروایدر تنظیم نشده است');
  const body: Record<string, unknown> = {
    model: opts.model,
    prompt: opts.prompt,
    n: 1,
    size: opts.size,
    response_format: 'b64_json',
  };
  let res = await fetch(`${base}/images/generations`, {
    method: 'POST',
    headers: headers(opts.provider),
    body: JSON.stringify(body),
    signal: opts.signal,
  }).catch((err: unknown) => {
    throw new Error(networkMessage(err));
  });
  if (!res.ok && (res.status === 400 || res.status === 422)) {
    const retry = { ...body };
    delete retry.response_format;
    res = await fetch(`${base}/images/generations`, {
      method: 'POST',
      headers: headers(opts.provider),
      body: JSON.stringify(retry),
      signal: opts.signal,
    }).catch((err: unknown) => {
      throw new Error(networkMessage(err));
    });
  }
  if (!res.ok) throw new Error(await readError(res));
  const json = await res.json().catch(() => null);
  const items = Array.isArray(json?.data) ? json.data : [];
  if (!items.length) throw new Error('پروایدر تصویری برنگرداند');
  return items.map((item: any) => ({
    dataUrl: item?.b64_json ? `data:image/png;base64,${item.b64_json}` : undefined,
    url: item?.url,
    revisedPrompt: item?.revised_prompt,
  }));
}

export async function generateVideo(opts: {
  provider: Provider;
  model: string;
  prompt: string;
  seconds: number;
  size: string;
  signal?: AbortSignal;
  onStatus?: (status: string) => void;
}): Promise<string> {
  const base = normalizeBaseUrl(opts.provider.baseUrl);
  if (!base) throw new Error('آدرس Base URL پروایدر تنظیم نشده است');
  const start = await fetch(`${base}/videos`, {
    method: 'POST',
    headers: headers(opts.provider),
    body: JSON.stringify({
      model: opts.model,
      prompt: opts.prompt,
      seconds: String(opts.seconds),
      size: opts.size,
    }),
    signal: opts.signal,
  }).catch((err: unknown) => {
    throw new Error(networkMessage(err));
  });
  if (start.status === 404) {
    throw new Error('این پروایدر از تولید ویدیو پشتیبانی نمی‌کند');
  }
  if (!start.ok) throw new Error(await readError(start));
  const created = await start.json().catch(() => null);
  const id = created?.id || created?.video_id;
  if (!id) {
    const direct = created?.url || created?.data?.[0]?.url;
    if (direct) return direct;
    throw new Error('شناسه ویدیو از پروایدر دریافت نشد');
  }
  const deadline = Date.now() + 8 * 60 * 1000;
  let lastStatus = 'queued';
  while (Date.now() < deadline) {
    await sleep(4000, opts.signal);
    const poll = await fetch(`${base}/videos/${id}`, {
      headers: headers(opts.provider),
      signal: opts.signal,
    }).catch((err: unknown) => {
      throw new Error(networkMessage(err));
    });
    if (!poll.ok) continue;
    const json = await poll.json().catch(() => null);
    lastStatus = String(json?.status || 'processing');
    opts.onStatus?.(lastStatus);
    if (lastStatus === 'failed') throw new Error('ساخت ویدیو ناموفق بود');
    if (lastStatus === 'completed' || lastStatus === 'succeeded') {
      const url = json?.url || json?.video_url || json?.data?.[0]?.url;
      if (url) return url;
      throw new Error('ویدیو آماده شد اما لینکی برنگشت');
    }
  }
  throw new Error('زمان ساخت ویدیو به پایان رسید');
}

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('درخواست متوقف شد'));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new Error('درخواست متوقف شد'));
      },
      { once: true },
    );
  });
}
