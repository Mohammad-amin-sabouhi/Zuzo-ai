import React, { useRef, useState } from 'react';
import { Clapperboard, Download, Film, Loader2, Menu, Sparkles } from 'lucide-react';
import { ModelSelect } from '../components/ModelSelect';
import { Markdown } from '../components/Markdown';
import { useStore } from '../lib/store';
import { generateVideo, streamChat } from '../lib/api';
import type { ModelRef } from '../lib/types';
import { cn, estimateTokens } from '../lib/utils';

const RATIOS = [
  { value: '1280x720', label: '۱۶:۹' },
  { value: '720x1280', label: '۹:۱۶' },
  { value: '1024x1024', label: 'مربع' },
];

const DIRECTOR_PROMPT = `تو یک کارگردان حرفه‌ای ویدیو هستی. برای ایده کاربر یک استوری‌برد کامل بنویس:
۱) عنوان و لاگ‌لاین کوتاه
۲) جدول صحنه‌ها با ستون‌های: صحنه، مدت (ثانیه)، نوع نما، توضیح تصویر، دیالوگ/نریشن، صدا
۳) پیشنهاد موسیقی و رنگ‌بندی
۴) پرامپت انگلیسی آماده برای تولید ویدیو
پاسخ را کامل و قابل استفاده بده.`;

export function VideoScreen({
  onOpenSidebar,
  onOpenSettings,
}: {
  onOpenSidebar: () => void;
  onOpenSettings: (tab?: string) => void;
}) {
  const { providers, settings, recordUsage, toast } = useStore();
  const [tab, setTab] = useState<'story' | 'render'>('story');
  const [prompt, setPrompt] = useState('');
  const [seconds, setSeconds] = useState(8);
  const [ratio, setRatio] = useState('1280x720');
  const [modelRef, setModelRef] = useState<ModelRef | null>(settings.defaultModel ?? null);
  const [story, setStory] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [status, setStatus] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const buildStory = async () => {
    const text = prompt.trim();
    if (!text) {
      toast('ایده ویدیو را بنویسید', 'info');
      return;
    }
    const provider = providers.find((p) => p.id === modelRef?.providerId);
    if (!provider || !modelRef) {
      toast('یک مدل انتخاب کنید', 'error');
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);
    setStory('');
    try {
      for await (const event of streamChat({
        provider,
        model: modelRef.model,
        messages: [
          { role: 'system', content: DIRECTOR_PROMPT },
          { role: 'user', content: text },
        ],
        signal: controller.signal,
      })) {
        if (event.type === 'text') {
          setStory((prev) => prev + event.value);
        }
      }
      recordUsage({
        providerId: provider.id,
        providerName: provider.name,
        model: modelRef.model,
        input: estimateTokens(text),
        output: estimateTokens(story) + 200,
        kind: 'video',
      });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'ساخت استوری‌برد ناموفق بود', 'error');
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const render = async () => {
    const provider = providers.find((p) => p.id === modelRef?.providerId);
    if (!provider || !modelRef) {
      toast('یک مدل ویدیو انتخاب کنید', 'error');
      return;
    }
    if (!prompt.trim()) {
      toast('توضیح ویدیو را بنویسید', 'info');
      return;
    }
    setStatus('در حال ارسال درخواست…');
    setVideoUrl('');
    try {
      const url = await generateVideo({
        provider,
        model: modelRef.model,
        prompt: prompt.trim(),
        seconds,
        size: ratio,
        onStatus: (value) => setStatus(statusLabel(value)),
      });
      setVideoUrl(url);
      setStatus('آماده شد');
      recordUsage({
        providerId: provider.id,
        providerName: provider.name,
        model: modelRef.model,
        input: estimateTokens(prompt),
        output: 0,
        kind: 'video',
      });
    } catch (err) {
      setStatus('');
      toast(err instanceof Error ? err.message : 'ساخت ویدیو ناموفق بود', 'error');
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="safe-top sticky top-0 z-20 border-b border-line/70 glass">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-2 px-3 py-2.5">
          <button
            type="button"
            onClick={onOpenSidebar}
            className="tap rounded-lg p-2 text-muted hover:bg-surface2 hover:text-ink"
            aria-label="باز کردن منو"
          >
            <Menu size={19} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-[0.88rem] font-semibold">استودیو ویدیو</h1>
            <p className="text-[0.66rem] text-muted">استوری‌برد و تولید ویدیو</p>
          </div>
          <Film size={17} className="text-accent" />
        </div>
        <div className="mx-auto flex w-full max-w-3xl gap-1 px-3 pb-2">
          {[
            { key: 'story' as const, label: 'استوری‌برد', icon: <Sparkles size={13} /> },
            { key: 'render' as const, label: 'تولید ویدیو', icon: <Clapperboard size={13} /> },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                'tap flex flex-1 items-center justify-center gap-1.5 rounded-xl py-1.5 text-[0.74rem]',
                tab === item.key ? 'bg-surface2 font-medium text-ink' : 'text-muted',
              )}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-3 px-4 py-4">
          {providers.length === 0 ? (
            <div className="rounded-2xl border border-accent/30 bg-accentSoft p-4 text-[0.78rem] leading-6">
              برای استفاده از این بخش ابتدا یک پروایدر اضافه کنید.
              <button
                type="button"
                onClick={() => onOpenSettings('providers')}
                className="tap mt-2 block rounded-xl bg-accent px-3 py-1.5 text-[0.76rem] font-medium text-[var(--accent-ink)]"
              >
                افزودن پروایدر
              </button>
            </div>
          ) : null}

          <div className="rounded-2xl border border-line bg-surface p-3">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              placeholder={tab === 'story' ? 'ایده ویدیو، پیام برند یا موضوع را بنویس…' : 'توضیح صحنه برای تولید ویدیو…'}
              className="w-full resize-none bg-transparent px-1 py-1 text-[0.9rem] leading-7 outline-none placeholder:text-muted"
            />

            <div className="mt-2 grid grid-cols-2 gap-2">
              <ModelSelect providers={providers} value={modelRef} onChange={setModelRef} />
              <div className="flex overflow-hidden rounded-xl border border-line">
                {RATIOS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setRatio(option.value)}
                    className={cn(
                      'flex-1 py-2 text-[0.7rem]',
                      ratio === option.value ? 'bg-accentSoft font-medium text-accent' : 'text-muted',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {tab === 'render' ? (
              <div className="mt-2 flex items-center gap-2">
                <span className="text-[0.7rem] text-muted">مدت:</span>
                {[4, 8, 12].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setSeconds(value)}
                    className={cn(
                      'rounded-lg border px-2.5 py-1 text-[0.7rem]',
                      seconds === value ? 'border-accent text-accent' : 'border-line text-muted',
                    )}
                  >
                    {value} ثانیه
                  </button>
                ))}
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => void (tab === 'story' ? buildStory() : render())}
              disabled={streaming || (tab === 'render' && !!status && status !== 'آماده شد')}
              className="tap mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-[0.84rem] font-semibold text-[var(--accent-ink)] disabled:opacity-60"
              style={{ background: 'var(--accent)' }}
            >
              {streaming || (tab === 'render' && !!status && status !== 'آماده شد') ? (
                <Loader2 size={16} className="animate-spin" />
              ) : tab === 'story' ? (
                <Sparkles size={16} />
              ) : (
                <Clapperboard size={16} />
              )}
              {tab === 'story' ? 'ساخت استوری‌برد' : 'شروع تولید ویدیو'}
            </button>

            {tab === 'render' && status ? (
              <p className="mt-2 text-center text-[0.7rem] text-muted">{status}</p>
            ) : null}
          </div>

          {tab === 'story' ? (
            story ? (
              <div className="rounded-2xl border border-line bg-surface p-4">
                <Markdown content={story} />
                {streaming ? <span className="caret" /> : null}
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(story).catch(() => undefined);
                    toast('استوری‌برد کپی شد', 'success');
                  }}
                  className="tap mt-3 rounded-lg border border-line px-2.5 py-1.5 text-[0.7rem] text-muted hover:text-ink"
                >
                  کپی استوری‌برد
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-line p-8 text-center text-[0.78rem] leading-6 text-muted">
                استوری‌برد صحنه‌به‌صحنه، نورپردازی و پرامپت آماده تولید اینجا نوشته می‌شود.
              </div>
            )
          ) : videoUrl ? (
            <div className="overflow-hidden rounded-2xl border border-line bg-surface">
              <video src={videoUrl} controls className="w-full" />
              <div className="flex items-center justify-between p-2">
                <span className="text-[0.7rem] text-muted">ویدیو آماده است</span>
                <a
                  href={videoUrl}
                  download="zuzo-video.mp4"
                  target="_blank"
                  rel="noreferrer"
                  className="tap flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[0.7rem] text-muted hover:text-ink"
                >
                  <Download size={12} /> دانلود
                </a>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-line p-8 text-center text-[0.78rem] leading-6 text-muted">
              تولید ویدیو به پروایدری نیاز دارد که endpoint سازگار <span className="font-mono">/videos</span> داشته باشد
              (مثل OpenAI Sora). اگر پروایدر شما پشتیبانی نکند، از تب استوری‌برد استفاده کنید.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function statusLabel(status: string): string {
  switch (status) {
    case 'queued':
      return 'در صف پردازش…';
    case 'in_progress':
    case 'processing':
      return 'در حال ساخت ویدیو…';
    case 'completed':
    case 'succeeded':
      return 'آماده شد';
    case 'failed':
      return 'ساخت ناموفق بود';
    default:
      return 'در حال پردازش…';
  }
}
