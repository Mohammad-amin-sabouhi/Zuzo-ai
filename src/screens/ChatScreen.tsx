import React, { useEffect, useRef, useState } from 'react';
import { Menu, Plus, Sparkles, Zap, Image as ImageIcon, Code2, ArrowUpRight } from 'lucide-react';
import { Composer } from '../components/Composer';
import { MessageItem } from '../components/MessageItem';
import { Logo } from '../components/Logo';
import { useStore } from '../lib/store';
import { SUGGESTIONS } from '../lib/prompts';
import type { Attachment, Chat, ModelRef } from '../lib/types';
import { cn, toFa, truncate } from '../lib/utils';

export function ChatScreen({
  chatId,
  onOpenSidebar,
  onNewChat,
  onOpenSettings,
  onChatCreated,
  onNavigate,
}: {
  chatId: string | null;
  onOpenSidebar: () => void;
  onNewChat: () => void;
  onOpenSettings: (tab?: string) => void;
  onChatCreated: (id: string) => void;
  onNavigate: (screen: 'images' | 'video' | 'code') => void;
}) {
  const { chats, providers, settings, sendMessage, regenerate, stopStreaming, busyChatId, createChat, setChatModel, projects } = useStore();
  const chat: Chat | null = chats.find((c) => c.id === chatId) || null;
  const project = chat?.projectId ? projects.find((p) => p.id === chat.projectId) : null;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [stick, setStick] = useState(true);
  const busy = busyChatId === chatId && !!chatId;

  const messages = chat?.messages || [];
  const last = messages[messages.length - 1];

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !stick) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, last?.content, stick, chatId]);

  useEffect(() => {
    setStick(true);
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chatId]);

  const handleSend = async (text: string, attachments: Attachment[], modelRef: ModelRef | null) => {
    let id = chatId;
    if (!id) {
      const created = createChat({ modelRef });
      id = created.id;
      onChatCreated(id);
    }
    if (modelRef) setChatModel(id, modelRef);
    await sendMessage(id, { text, attachments, modelRef });
  };

  const activeProvider = providers.find((p) => p.id === chat?.providerId);
  const hasProviders = providers.length > 0;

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
            <h1 className="truncate text-[0.88rem] font-semibold">
              {chat ? truncate(chat.title, 40) : 'چت جدید'}
            </h1>
            <p className="flex items-center gap-1 truncate text-[0.66rem] text-muted">
              {project ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: project.color }} />
                  {project.name}
                </>
              ) : chat?.model ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  {activeProvider?.name ? `${activeProvider.name} · ` : ''}
                  <span className="font-mono text-[0.62rem]">{chat.model}</span>
                </>
              ) : (
                'آماده گفتگو'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onNewChat}
            className="tap rounded-lg p-2 text-muted hover:bg-surface2 hover:text-ink"
            aria-label="چت جدید"
          >
            <Plus size={19} />
          </button>
        </div>
      </header>

      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          setStick(el.scrollHeight - el.scrollTop - el.clientHeight < 90);
        }}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {messages.length === 0 ? (
          <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center px-5 py-8">
            <div className="mb-6 flex flex-col items-center text-center">
              <div className="mb-3 rounded-2xl bg-surface2 p-1">
                <Logo size={54} />
              </div>
              <h2 className="text-[1.35rem] font-bold leading-9">
                {settings.showAvatars ? 'سلام، من Zuzo هستم' : 'چطور می‌توانم کمک کنم؟'}
              </h2>
              <p className="mt-1 max-w-sm text-[0.8rem] leading-6 text-muted">
                هر سؤالی داری بپرس، فایل یا عکس بفرست، یا از بخش‌های عکس، ویدیو و ZuzoCode استفاده کن.
              </p>
            </div>

            {!hasProviders ? (
              <div className="mb-5 rounded-2xl border border-accent/30 bg-accentSoft p-4">
                <div className="mb-1 flex items-center gap-2 text-[0.86rem] font-semibold">
                  <Zap size={16} className="text-accent" /> اولین قدم: اتصال یک پروایدر
                </div>
                <p className="mb-3 text-[0.76rem] leading-6 text-muted">
                  برای شروع، یک پروایدر سازگار با OpenAI اضافه کنید (نام، Base URL، کلید و نام مدل).
                </p>
                <button
                  type="button"
                  onClick={() => onOpenSettings('providers')}
                  className="tap rounded-xl bg-accent px-3 py-2 text-[0.78rem] font-medium text-[var(--accent-ink)]"
                >
                  افزودن پروایدر
                </button>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion.title}
                  type="button"
                  onClick={() => void handleSend(suggestion.prompt, [], null)}
                  className="tap rounded-2xl border border-line bg-surface p-3 text-start hover:bg-surface2"
                >
                  <Sparkles size={14} className="mb-1.5 text-accent" />
                  <span className="block text-[0.78rem] font-medium">{suggestion.title}</span>
                  <span className="mt-0.5 block truncate text-[0.66rem] text-muted">
                    {suggestion.prompt.slice(0, 42)}…
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onNavigate('images')}
                className="tap flex flex-col items-center gap-1 rounded-2xl border border-line bg-surface py-3 text-[0.72rem] text-muted"
              >
                <ImageIcon size={16} className="text-accent" /> ساخت عکس
              </button>
              <button
                type="button"
                onClick={() => onNavigate('video')}
                className="tap flex flex-col items-center gap-1 rounded-2xl border border-line bg-surface py-3 text-[0.72rem] text-muted"
              >
                <ArrowUpRight size={16} className="text-accent" /> ویدیو
              </button>
              <button
                type="button"
                onClick={() => onNavigate('code')}
                className="tap flex flex-col items-center gap-1 rounded-2xl border border-line bg-surface py-3 text-[0.72rem] text-muted"
              >
                <Code2 size={16} className="text-accent" /> کدنویسی
              </button>
            </div>
          </div>
        ) : (
          <div className={cn('mx-auto w-full max-w-3xl px-4 pb-4 pt-4', settings.density === 'compact' ? 'space-y-3' : 'space-y-5')}>
            {messages.map((message, index) => (
              <MessageItem
                key={message.id}
                message={message}
                isLast={index === messages.length - 1 && message.role === 'assistant' && !busy}
                onRegenerate={() => void regenerate(chatId as string)}
              />
            ))}
            {chat && chat.messages.length > 0 ? (
              <p className="pt-1 text-center text-[0.62rem] text-muted">
                {toFa(chat.messages.length)} پیام در این گفتگو
              </p>
            ) : null}
          </div>
        )}
      </div>

      <Composer
        chat={chat}
        busy={busy}
        onSend={handleSend}
        onStop={stopStreaming}
        onModelChange={(ref) => {
          if (chatId) setChatModel(chatId, ref);
        }}
        onAddProvider={() => onOpenSettings('providers')}
      />
    </div>
  );
}
