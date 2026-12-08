import React, { useState } from 'react';
import { Check, Copy, RefreshCw, Wrench, X, Download } from 'lucide-react';
import { Markdown } from './Markdown';
import { Logo } from './Logo';
import type { Attachment, Message } from '../lib/types';
import { cn, copyText, formatClock, toFa } from '../lib/utils';

function AttachmentGrid({ attachments }: { attachments: Attachment[] }) {
  const [lightbox, setLightbox] = useState<string | null>(null);
  const images = attachments.filter((a) => a.kind === 'image' && a.dataUrl);
  const files = attachments.filter((a) => a.kind !== 'image');

  return (
    <div className="space-y-2">
      {images.length ? (
        <div className="flex flex-wrap gap-2">
          {images.map((img) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setLightbox(img.dataUrl || null)}
              className="tap overflow-hidden rounded-xl border border-line"
              aria-label={img.name}
            >
              <img src={img.dataUrl} alt={img.name} className="h-24 w-24 object-cover" />
            </button>
          ))}
        </div>
      ) : null}
      {files.length ? (
        <div className="flex flex-wrap gap-1.5">
          {files.map((file) => (
            <span
              key={file.id}
              className="flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1 text-[0.7rem] text-muted"
            >
              <span className="max-w-[11rem] truncate">{file.name}</span>
              {file.note ? <span className="text-[0.62rem] opacity-70">({file.note})</span> : null}
            </span>
          ))}
        </div>
      ) : null}
      {lightbox ? (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            className="absolute end-4 top-[calc(env(safe-area-inset-top,0px)+12px)] rounded-full bg-white/10 p-2 text-white"
            onClick={() => setLightbox(null)}
            aria-label="بستن تصویر"
          >
            <X size={18} />
          </button>
          <a
            href={lightbox}
            download="zuzo-image"
            onClick={(e) => e.stopPropagation()}
            className="absolute start-4 top-[calc(env(safe-area-inset-top,0px)+12px)] rounded-full bg-white/10 p-2 text-white"
            aria-label="دانلود تصویر"
          >
            <Download size={18} />
          </a>
          <img
            src={lightbox}
            alt="پیش‌نمایش تصویر"
            className="max-h-[85dvh] max-w-full rounded-xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : null}
    </div>
  );
}

export function MessageItem({
  message,
  isLast,
  onRegenerate,
}: {
  message: Message;
  isLast: boolean;
  onRegenerate: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const ok = await copyText(message.content);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  if (message.role === 'user') {
    return (
      <div className="msg-gap flex flex-col items-end gap-2 animate-fade-up">
        {message.attachments?.length ? (
          <div className="max-w-[85%]">
            <AttachmentGrid attachments={message.attachments} />
          </div>
        ) : null}
        {message.content ? (
          <div className="max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-ee-md bg-surface2 px-3.5 py-2.5 text-[0.92rem] leading-7 text-ink">
            {message.content}
          </div>
        ) : null}
      </div>
    );
  }

  const streamingEmpty = message.streaming && !message.content && !message.toolEvents?.length;

  return (
    <div className="msg-gap group flex flex-col gap-1.5 animate-fade-up">
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 shrink-0">
          <Logo size={26} />
        </div>
        <div className="min-w-0 flex-1">
          {message.toolEvents?.length ? (
            <div className="mb-1.5 flex flex-wrap gap-1.5">
              {message.toolEvents.map((event, index) => (
                <span
                  key={`${event.name}-${index}`}
                  className={cn(
                    'flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.66rem]',
                    event.ok
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                      : 'border-red-500/30 bg-red-500/10 text-red-400',
                  )}
                >
                  <Wrench size={10} />
                  {event.name}: {event.summary}
                </span>
              ))}
            </div>
          ) : null}

          {streamingEmpty ? (
            <div className="flex items-center gap-1.5 py-2">
              <span className="dot" />
              <span className="dot" />
              <span className="dot" />
            </div>
          ) : (
            <div className={cn(message.error && 'text-red-400')}>
              <Markdown content={message.content || (message.streaming ? '' : '—')} />
              {message.streaming ? <span className="caret" /> : null}
            </div>
          )}

          {!message.streaming && message.content ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[0.66rem] text-muted">
              <button
                type="button"
                onClick={copy}
                className="tap flex items-center gap-1 rounded-md px-1.5 py-1 hover:bg-surface2 hover:text-ink"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? 'کپی شد' : 'کپی'}
              </button>
              {isLast ? (
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="tap flex items-center gap-1 rounded-md px-1.5 py-1 hover:bg-surface2 hover:text-ink"
                >
                  <RefreshCw size={12} /> تولید دوباره
                </button>
              ) : null}
              <span className="mx-0.5 opacity-40">·</span>
              <span>{formatClock(message.createdAt)}</span>
              {message.model ? (
                <>
                  <span className="opacity-40">·</span>
                  <span
                    className="max-w-[10rem] truncate rounded-md bg-surface2 px-1.5 py-0.5 font-mono text-[0.62rem]"
                    title={`${message.providerName || ''} — ${message.model}`}
                  >
                    {message.model}
                  </span>
                </>
              ) : null}
              {message.outputTokens ? (
                <>
                  <span className="opacity-40">·</span>
                  <span>{toFa(message.outputTokens)} توکن خروجی</span>
                </>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
