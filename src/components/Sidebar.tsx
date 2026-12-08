import React, { useMemo, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Code2,
  FolderOpen,
  Gauge,
  Image as ImageIcon,
  MessageSquare,
  Moon,
  MoreHorizontal,
  Pin,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  Video,
  X,
  Puzzle,
} from 'lucide-react';
import { LogoWord } from './Logo';
import { Sheet } from './Sheet';
import { useStore } from '../lib/store';
import type { Chat, Screen } from '../lib/types';
import { cn, formatCompact, groupLabel, toFa, truncate } from '../lib/utils';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  screen: Screen;
  activeChatId: string | null;
  activeProjectId: string | null;
  onNewChat: () => void;
  onOpenChat: (id: string) => void;
  onOpenProject: (id: string) => void;
  onNavigate: (screen: Screen) => void;
  onOpenSettings: () => void;
}

export function Sidebar({
  open,
  onClose,
  screen,
  activeChatId,
  activeProjectId,
  onNewChat,
  onOpenChat,
  onOpenProject,
  onNavigate,
  onOpenSettings,
}: SidebarProps) {
  const { chats, projects, settings, setTheme, usage } = useStore();
  const [query, setQuery] = useState('');
  const [menuChat, setMenuChat] = useState<Chat | null>(null);
  const [renaming, setRenaming] = useState('');
  const { renameChat, togglePinChat, deleteChat } = useStore();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return list;
    return list.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q)),
    );
  }, [chats, query]);

  const grouped = useMemo(() => {
    const pinned = filtered.filter((c) => c.pinned);
    const rest = filtered.filter((c) => !c.pinned);
    const groups: { label: string; items: Chat[] }[] = [];
    if (pinned.length) groups.push({ label: 'سنجاق‌شده', items: pinned });
    for (const chat of rest) {
      const label = groupLabel(chat.updatedAt);
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.items.push(chat);
      else groups.push({ label, items: [chat] });
    }
    return groups;
  }, [filtered]);

  const monthTokens = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    return usage
      .filter((u) => u.at >= start)
      .reduce((sum, u) => sum + u.input + u.output, 0);
  }, [usage]);

  const navItems: { key: Screen; label: string; icon: React.ReactNode }[] = [
    { key: 'images', label: 'عکس', icon: <ImageIcon size={18} /> },
    { key: 'video', label: 'ویدیو', icon: <Video size={18} /> },
    { key: 'code', label: 'ZuzoCode', icon: <Code2 size={18} /> },
    { key: 'plugins', label: 'پلاگین', icon: <Puzzle size={18} /> },
  ];

  const budgetPct = Math.min(100, Math.round((monthTokens / Math.max(1, settings.tokenBudget)) * 100));

  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/50 transition-opacity duration-200',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onClose}
        aria-hidden
      />
      <aside
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-[86vw] max-w-[330px] flex-col border-l border-line bg-bg shadow-lift',
          open ? 'pointer-events-auto' : 'pointer-events-none',
        )}
        style={{
          transform: open ? 'translateX(0)' : 'translateX(101%)',
          transition: 'transform .28s cubic-bezier(.32,.72,0,1)',
        }}
        aria-hidden={!open}
      >
        <div className="safe-top" />
        <div className="flex items-center justify-between px-4 pb-2 pt-3">
          <LogoWord size={30} />
          <button
            type="button"
            onClick={onClose}
            className="tap rounded-full p-2 text-muted hover:bg-surface2 hover:text-ink"
            aria-label="بستن منو"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-3 pt-1">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="tap flex w-full items-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-sm font-semibold text-[var(--accent-ink)]"
          >
            <Plus size={18} />
            چت جدید
          </button>
        </div>

        <div className="px-3 pt-3">
          <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-2.5 py-2">
            <Search size={15} className="text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجوی گفتگو…"
              className="w-full bg-transparent text-[0.82rem] outline-none placeholder:text-muted"
              aria-label="جستجوی گفتگو"
            />
            {query ? (
              <button type="button" onClick={() => setQuery('')} aria-label="پاک کردن جستجو">
                <X size={14} className="text-muted" />
              </button>
            ) : null}
          </div>
        </div>

        <nav className="mt-2 space-y-0.5 px-2">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onNavigate(item.key);
                onClose();
              }}
              className={cn(
                'tap flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.86rem]',
                screen === item.key
                  ? 'bg-surface2 font-semibold text-ink'
                  : 'text-muted hover:bg-surface2/60 hover:text-ink',
              )}
            >
              <span className={screen === item.key ? 'text-accent' : ''}>{item.icon}</span>
              <span className={item.key === 'code' ? 'font-mono text-[0.78rem] tracking-tight' : ''}>
                {item.label}
              </span>
            </button>
          ))}
        </nav>

        <div className="mt-3 flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between px-4 pb-1 pt-2">
            <span className="flex items-center gap-1.5 text-[0.72rem] font-semibold uppercase tracking-wide text-muted">
              <FolderOpen size={13} /> پروژه‌ها
            </span>
            <button
              type="button"
              onClick={() => {
                onNavigate('projects');
                onClose();
              }}
              className="tap rounded-md p-1 text-muted hover:bg-surface2 hover:text-ink"
              aria-label="افزودن پروژه"
            >
              <Plus size={15} />
            </button>
          </div>
          <div className="max-h-[26vh] overflow-y-auto px-2">
            {projects.length === 0 ? (
              <p className="px-2.5 py-1 text-[0.74rem] leading-6 text-muted">
                هنوز پروژه‌ای نساخته‌اید.
              </p>
            ) : (
              projects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => {
                    onOpenProject(project.id);
                    onClose();
                  }}
                  className={cn(
                    'tap flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-[0.82rem]',
                    activeProjectId === project.id
                      ? 'bg-surface2 text-ink'
                      : 'text-muted hover:bg-surface2/60 hover:text-ink',
                  )}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: project.color }}
                  />
                  <span className="truncate">{project.name}</span>
                </button>
              ))
            )}
          </div>

          <div className="flex items-center justify-between px-4 pb-1 pt-3">
            <span className="flex items-center gap-1.5 text-[0.72rem] font-semibold uppercase tracking-wide text-muted">
              <MessageSquare size={13} /> چت‌ها
            </span>
            <span className="text-[0.68rem] text-muted">{toFa(chats.length)}</span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
            {grouped.length === 0 ? (
              <p className="px-2.5 py-2 text-[0.76rem] leading-6 text-muted">
                {query ? 'گفتگویی پیدا نشد.' : 'اولین گفتگو را شروع کنید.'}
              </p>
            ) : (
              grouped.map((group) => (
                <div key={group.label} className="mb-1">
                  <p className="px-2.5 py-1 text-[0.68rem] font-medium text-muted/80">{group.label}</p>
                  {group.items.map((chat) => (
                    <div
                      key={chat.id}
                      className={cn(
                        'group flex items-center gap-1 rounded-lg pe-1',
                        activeChatId === chat.id && screen === 'chat'
                          ? 'bg-surface2'
                          : 'hover:bg-surface2/60',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onOpenChat(chat.id);
                          onClose();
                        }}
                        className="min-w-0 flex-1 px-2.5 py-2 text-start"
                      >
                        <span className="flex items-center gap-1.5">
                          {chat.pinned ? <Pin size={11} className="shrink-0 text-accent" /> : null}
                          <span
                            className={cn(
                              'truncate text-[0.82rem]',
                              activeChatId === chat.id && screen === 'chat'
                                ? 'font-medium text-ink'
                                : 'text-muted',
                            )}
                          >
                            {truncate(chat.title, 38)}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuChat(chat);
                          setRenaming(chat.title);
                        }}
                        className="tap shrink-0 rounded-md p-1.5 text-muted opacity-60 hover:bg-surface3 hover:text-ink"
                        aria-label="گزینه‌های گفتگو"
                      >
                        <MoreHorizontal size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="border-t border-line px-3 pb-2 pt-3 safe-bottom">
          <button
            type="button"
            onClick={() => {
              onNavigate('settings');
              onClose();
            }}
            className="tap flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-[0.84rem] text-muted hover:bg-surface2 hover:text-ink"
          >
            <Settings size={17} />
            تنظیمات
            <ChevronDown size={14} className="-rotate-90 ms-auto opacity-60" />
          </button>
          <div className="mt-1 space-y-2 px-2 pb-1">
            <div className="flex items-center justify-between text-[0.68rem] text-muted">
              <span className="flex items-center gap-1">
                <Gauge size={12} /> مصرف این ماه
              </span>
              <span>
                {formatCompact(monthTokens)} / {formatCompact(settings.tokenBudget)}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface3">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${budgetPct}%`, background: budgetPct > 85 ? '#c0504d' : 'var(--accent)' }}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTheme(settings.theme === 'dark' ? 'light' : 'dark')}
                className="tap flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line py-1.5 text-[0.72rem] text-muted hover:text-ink"
              >
                {settings.theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
                {settings.theme === 'dark' ? 'روشن' : 'تیره'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('settings');
                  onClose();
                }}
                className="tap flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line py-1.5 text-[0.72rem] text-muted hover:text-ink"
              >
                <Bell size={13} /> اعلان‌ها
              </button>
            </div>
          </div>
        </div>
      </aside>

      <Sheet open={!!menuChat} onClose={() => setMenuChat(null)} title="مدیریت گفتگو" size="sm">
        {menuChat ? (
          <div className="space-y-3">
            <label className="block text-[0.76rem] text-muted">عنوان گفتگو</label>
            <input
              value={renaming}
              onChange={(e) => setRenaming(e.target.value)}
              className="w-full rounded-xl border border-line bg-surface2 px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  renameChat(menuChat.id, renaming);
                  setMenuChat(null);
                }}
                className="tap flex items-center justify-center gap-2 rounded-xl bg-accent py-2.5 text-sm font-medium text-[var(--accent-ink)]"
              >
                <Sparkles size={15} /> ذخیره
              </button>
              <button
                type="button"
                onClick={() => {
                  togglePinChat(menuChat.id);
                  setMenuChat(null);
                }}
                className="tap flex items-center justify-center gap-2 rounded-xl border border-line py-2.5 text-sm"
              >
                <Pin size={15} /> {menuChat.pinned ? 'برداشتن سنجاق' : 'سنجاق کردن'}
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteChat(menuChat.id);
                  setMenuChat(null);
                  onClose();
                }}
                className="tap col-span-2 flex items-center justify-center gap-2 rounded-xl border border-red-500/30 py-2.5 text-sm text-red-400"
              >
                <Trash2 size={15} /> حذف گفتگو
              </button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}
