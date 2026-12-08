import type { ToolCall, ToolDef } from './types';

export interface PluginMeta {
  id: string;
  name: string;
  description: string;
}

export const PLUGINS: PluginMeta[] = [
  {
    id: 'calculator',
    name: 'ماشین‌حساب',
    description: 'محاسبات دقیق ریاضی و درصد را انجام می‌دهد.',
  },
  {
    id: 'datetime',
    name: 'تاریخ و زمان',
    description: 'تاریخ شمسی و میلادی امروز و ساعت دقیق را به مدل می‌دهد.',
  },
  {
    id: 'webfetch',
    name: 'خواندن صفحه وب',
    description: 'محتوای متنی یک آدرس اینترنتی را برای مدل می‌خواند.',
  },
];

export function buildTools(enabled: string[]): ToolDef[] {
  const tools: ToolDef[] = [];
  if (enabled.includes('calculator')) {
    tools.push({
      type: 'function',
      function: {
        name: 'calculator',
        description:
          'Evaluate an arithmetic expression. Use for any math, percentage or unit calculation.',
        parameters: {
          type: 'object',
          properties: {
            expression: {
              type: 'string',
              description: 'Expression using numbers and + - * / ( ) %, e.g. (12*8)/3',
            },
          },
          required: ['expression'],
        },
      },
    });
  }
  if (enabled.includes('datetime')) {
    tools.push({
      type: 'function',
      function: {
        name: 'current_datetime',
        description: 'Get the current date and time (both Gregorian and Jalali).',
        parameters: { type: 'object', properties: {} },
      },
    });
  }
  if (enabled.includes('webfetch')) {
    tools.push({
      type: 'function',
      function: {
        name: 'fetch_url',
        description: 'Fetch a public web page and return its readable text.',
        parameters: {
          type: 'object',
          properties: {
            url: { type: 'string', description: 'Absolute https URL' },
          },
          required: ['url'],
        },
      },
    });
  }
  return tools;
}

export interface ToolResult {
  content: string;
  summary: string;
  ok: boolean;
}

export async function runTool(call: ToolCall): Promise<ToolResult> {
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(call.args || '{}');
  } catch {
    args = {};
  }
  try {
    switch (call.name) {
      case 'calculator': {
        const expression = String(args.expression ?? '').slice(0, 240);
        if (!/^[0-9+\-*/().,%\s^]+$/.test(expression)) {
          return { ok: false, content: 'فقط عبارت ریاضی ساده پشتیبانی می‌شود', summary: 'عبارت نامعتبر' };
        }
        const normalized = expression.replace(/\^/g, '**').replace(/(\d)%/g, '($1/100)');
        // eslint-disable-next-line no-new-func
        const value = Function(`"use strict";return (${normalized});`)();
        const result = typeof value === 'number' ? String(Number(value.toFixed(10))) : String(value);
        return { ok: true, content: `${expression} = ${result}`, summary: `${expression} = ${result}` };
      }
      case 'current_datetime': {
        const now = new Date();
        const jalali = now.toLocaleDateString('fa-IR', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });
        const time = now.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
        const content = `تاریخ شمسی: ${jalali}\nساعت: ${time}\nISO: ${now.toISOString()}\nمنطقه زمانی: ${
          Intl.DateTimeFormat().resolvedOptions().timeZone || 'نامشخص'
        }`;
        return { ok: true, content, summary: `${jalali} — ${time}` };
      }
      case 'fetch_url': {
        const url = String(args.url ?? '');
        if (!/^https?:\/\//i.test(url)) {
          return { ok: false, content: 'آدرس باید با http یا https شروع شود', summary: 'آدرس نامعتبر' };
        }
        const res = await fetch(url, { headers: { Accept: 'text/html,text/plain' } });
        if (!res.ok) {
          return { ok: false, content: `دریافت صفحه ناموفق بود (${res.status})`, summary: `خطای ${res.status}` };
        }
        const body = await res.text();
        const text = stripHtml(body).slice(0, 6000);
        return { ok: true, content: text || 'محتوایی پیدا نشد', summary: `خواندن ${url}` };
      }
      default:
        return { ok: false, content: `ابزار ${call.name} وجود ندارد`, summary: 'ابزار ناشناخته' };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const friendly = /Failed to fetch|NetworkError|Load failed/i.test(message)
      ? 'دسترسی به این آدرس از داخل برنامه ممکن نشد (محدودیت CORS)'
      : message;
    return { ok: false, content: friendly, summary: 'اجرای ابزار ناموفق بود' };
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
