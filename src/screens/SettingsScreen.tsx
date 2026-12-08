import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  Cpu,
  Download,
  Eye,
  EyeOff,
  Gauge,
  Info,
  Loader2,
  Palette,
  Plus,
  RefreshCw,
  Server,
  Settings2,
  Sparkles,
  Sun,
  Moon,
  MonitorSmartphone,
  Trash2,
  Type,
  Zap,
  X,
} from 'lucide-react';
import { Sheet } from '../components/Sheet';
import { Switch } from '../components/Switch';
import { Logo } from '../components/Logo';
import { useStore } from '../lib/store';
import { fetchModels, normalizeBaseUrl, testConnection } from '../lib/api';
import { ensureNotificationPermission } from '../lib/notify';
import { ACCENTS, resolveTheme } from '../lib/settings';
import type { AccentKey, Provider, ThemeMode } from '../lib/types';
import {
  cn,
  dayKey,
  downloadText,
  formatCompact,
  formatDate,
  formatNumber,
  toFa,
} from '../lib/utils';

export type SettingsTab =
  | 'root'
  | 'notifications'
  | 'usage'
  | 'providers'
  | 'appearance'
  | 'general'
  | 'about';

const TITLES: Record<SettingsTab, string> = {
  root: 'تنظیمات',
  notifications: 'نوتیفیکیشن‌ها',
  usage: 'مصرف',
  providers: 'مدل پروایدر',
  appearance: 'تنظیمات ظاهری',
  general: 'عمومی',
  about: 'درباره Zuzo',
};

const PRESETS = [
  { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', models: ['gpt-4o-mini', 'gpt-4o', 'gpt-image-1'] },
  {
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    models: ['openai/gpt-4o-mini', 'anthropic/claude-3.5-sonnet', 'google/gemini-2.0-flash-001'],
  },
  { name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', models: ['llama-3.3-70b-versatile'] },
  { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', models: ['deepseek-chat', 'deepseek-reasoner'] },
  {
    name: 'Together',
    baseUrl: 'https://api.together.xyz/v1',
    models: ['meta-llama/Llama-3.3-70B-Instruct-Turbo'],
  },
  {
    name: 'Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    models: ['gemini-2.0-flash'],
  },
  { name: 'Ollama (محلی)', baseUrl: 'http://127.0.0.1:11434/v1', models: ['llama3.1'] },
  { name: 'LM Studio (محلی)', baseUrl: 'http://127.0.0.1:1234/v1', models: [] },
];

export function SettingsScreen({
  tab,
  onTab,
  onBack,
}: {
  tab: SettingsTab;
  onTab: (tab: SettingsTab) => void;
  onBack: () => void;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="safe-top sticky top-0 z-20 border-b border-line/70 glass">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-2 px-3 py-2.5">
          <button
            type="button"
            onClick={() => (tab === 'root' ? onBack() : onTab('root'))}
            className="tap rounded-lg p-2 text-muted hover:bg-surface2 hover:text-ink"
            aria-label="بازگشت"
          >
            <ArrowRight size={19} />
          </button>
          <h1 className="flex-1 text-[0.88rem] font-semibold">{TITLES[tab]}</h1>
          <Settings2 size={17} className="text-accent" />
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-4 py-4">
          {tab === 'root' ? <SettingsRoot onTab={onTab} /> : null}
          {tab === 'notifications' ? <NotificationsPage /> : null}
          {tab === 'usage' ? <UsagePage /> : null}
          {tab === 'providers' ? <ProvidersPage /> : null}
          {tab === 'appearance' ? <AppearancePage /> : null}
          {tab === 'general' ? <GeneralPage /> : null}
          {tab === 'about' ? <AboutPage /> : null}
        </div>
      </div>
    </div>
  );
}

function SettingsRoot({ onTab }: { onTab: (tab: SettingsTab) => void }) {
  const { settings, providers, usage, chats } = useStore();
  const totalTokens = usage.reduce((sum, u) => sum + u.input + u.output, 0);

  const items: { key: SettingsTab; label: string; description: string; icon: React.ReactNode }[] = [
    {
      key: 'notifications',
      label: 'نوتیفیکیشن‌ها',
      description: settings.notifications.enabled ? 'فعال برای پایان پاسخ‌ها' : 'غیرفعال',
      icon: <Bell size={18} />,
    },
    {
      key: 'usage',
      label: 'مصرف',
      description: `${formatCompact(totalTokens)} توکن در ${toFa(usage.length)} درخواست`,
      icon: <Gauge size={18} />,
    },
    {
      key: 'providers',
      label: 'مدل پروایدر',
      description:
        providers.length === 0
          ? 'هنوز پروایدری اضافه نشده'
          : `${toFa(providers.length)} پروایدر · ${toFa(providers.reduce((n, p) => n + p.models.length, 0))} مدل`,
      icon: <Cpu size={18} />,
    },
    {
      key: 'appearance',
      label: 'تنظیمات ظاهری',
      description: `${settings.theme === 'system' ? 'هماهنگ با سیستم' : settings.theme === 'dark' ? 'تیره' : 'روشن'} · ${
        ACCENTS[settings.accent].label
      }`,
      icon: <Palette size={18} />,
    },
    {
      key: 'general',
      label: 'عمومی',
      description: 'رفتار ارسال، عنوان خودکار و داده‌ها',
      icon: <Settings2 size={18} />,
    },
    { key: 'about', label: 'درباره Zuzo', description: 'نسخه و اطلاعات برنامه', icon: <Info size={18} /> },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5">
        <Logo size={46} />
        <div className="min-w-0 flex-1">
          <p className="text-[0.92rem] font-bold">Zuzo</p>
          <p className="text-[0.7rem] text-muted">
            {toFa(chats.length)} گفتگو · {toFa(providers.length)} پروایدر
          </p>
        </div>
        <span className="rounded-full bg-accentSoft px-2 py-1 text-[0.62rem] text-accent">نسخه ۱.۰</span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        {items.map((item, index) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onTab(item.key)}
            className={cn(
              'tap flex w-full items-center gap-3 px-3.5 py-3 text-start hover:bg-surface2',
              index > 0 && 'border-t border-line',
            )}
          >
            <span className="text-muted">{item.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.84rem] font-medium">{item.label}</span>
              <span className="block truncate text-[0.68rem] text-muted">{item.description}</span>
            </span>
            <ChevronDown size={15} className="-rotate-90 text-muted" />
          </button>
        ))}
      </div>
    </div>
  );
}

function NotificationsPage() {
  const { settings, setSettings, toast } = useStore();
  const [permission, setPermission] = useState<string>('unknown');
  const n = settings.notifications;

  useEffect(() => {
    if (typeof Notification !== 'undefined') setPermission(Notification.permission);
    else setPermission('unsupported');
  }, []);

  const request = async () => {
    const ok = await ensureNotificationPermission({ ...n, enabled: true });
    setPermission(typeof Notification !== 'undefined' ? Notification.permission : ok ? 'granted' : 'denied');
    toast(ok ? 'اعلان‌ها مجاز شد' : 'اجازه اعلان داده نشد', ok ? 'success' : 'error');
  };

  return (
    <div className="space-y-3">
      <Card>
        <ToggleRow
          title="اعلان‌ها"
          description="وقتی پاسخ آماده شد یا خطایی رخ داد اطلاع بده"
          checked={n.enabled}
          onChange={(value) => setSettings({ notifications: { ...n, enabled: value } })}
        />
      </Card>

      <Card>
        <ToggleRow
          title="پایان پاسخ"
          description="بعد از کامل شدن پاسخ مدل"
          checked={n.onComplete}
          disabled={!n.enabled}
          onChange={(value) => setSettings({ notifications: { ...n, onComplete: value } })}
        />
        <div className="border-t border-line" />
        <ToggleRow
          title="خطاها"
          description="وقتی اتصال قطع شد یا پروایدر خطا داد"
          checked={n.onError}
          disabled={!n.enabled}
          onChange={(value) => setSettings({ notifications: { ...n, onError: value } })}
        />
        <div className="border-t border-line" />
        <ToggleRow
          title="صدا"
          description="پخش صدای اعلان"
          checked={n.sound}
          disabled={!n.enabled}
          onChange={(value) => setSettings({ notifications: { ...n, sound: value } })}
        />
      </Card>

      <div className="rounded-2xl border border-line bg-surface p-3.5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[0.82rem] font-medium">اجازه اعلان در سیستم</p>
            <p className="text-[0.68rem] text-muted">
              {permission === 'granted'
                ? 'داده شده'
                : permission === 'denied'
                  ? 'رد شده — از تنظیمات اندروید فعال کنید'
                  : 'هنوز درخواست نشده'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void request()}
            className="tap rounded-xl bg-accent px-3 py-1.5 text-[0.74rem] font-medium text-[var(--accent-ink)]"
          >
            درخواست اجازه
          </button>
        </div>
        <p className="mt-2 text-[0.66rem] leading-6 text-muted">
          اعلان‌ها فقط زمانی نمایش داده می‌شوند که برنامه در پس‌زمینه باشد.
        </p>
      </div>
    </div>
  );
}

function UsagePage() {
  const { usage, settings, setSettings, clearUsage } = useStore();
  const [confirm, setConfirm] = useState(false);

  const totals = useMemo(() => {
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const sum = (list: typeof usage) => list.reduce((acc, u) => acc + u.input + u.output, 0);
    return {
      today: sum(usage.filter((u) => u.at >= startToday)),
      month: sum(usage.filter((u) => u.at >= startMonth)),
      all: sum(usage),
      requests: usage.length,
    };
  }, [usage]);

  const week = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (6 - index));
      return d;
    });
    const values = days.map((d) =>
      usage
        .filter((u) => dayKey(u.at) === dayKey(d.getTime()))
        .reduce((sum, u) => sum + u.input + u.output, 0),
    );
    return { days, values, max: Math.max(...values, 1) };
  }, [usage]);

  const byModel = useMemo(() => {
    const map = new Map<string, { model: string; provider: string; tokens: number; count: number }>();
    for (const entry of usage) {
      const key = `${entry.providerId}:${entry.model}`;
      const current = map.get(key) || {
        model: entry.model,
        provider: entry.providerName,
        tokens: 0,
        count: 0,
      };
      current.tokens += entry.input + entry.output;
      current.count += 1;
      map.set(key, current);
    }
    return [...map.values()].sort((a, b) => b.tokens - a.tokens);
  }, [usage]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="امروز" value={formatCompact(totals.today)} />
        <Stat label="این ماه" value={formatCompact(totals.month)} />
        <Stat label="کل" value={formatCompact(totals.all)} />
      </div>

      <Card>
        <div className="p-3.5">
          <p className="mb-3 text-[0.78rem] font-semibold">۷ روز گذشته</p>
          <div className="flex items-end justify-between gap-1.5" style={{ height: 110 }}>
            {week.values.map((value, index) => (
              <div key={index} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[0.55rem] text-muted">
                  {value ? formatCompact(value) : ''}
                </span>
                <div
                  className="w-full rounded-t-md"
                  style={{
                    height: `${Math.max(3, (value / week.max) * 78)}px`,
                    background: value ? 'var(--accent)' : 'var(--surface-3)',
                    opacity: value ? 0.85 : 0.6,
                  }}
                />
                <span className="text-[0.55rem] text-muted">
                  {toFa(week.days[index].toLocaleDateString('fa-IR', { weekday: 'narrow' }))}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <Card>
        <div className="p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[0.78rem] font-semibold">سقف مصرف ماهانه</p>
            <span className="text-[0.72rem] text-accent">{formatCompact(settings.tokenBudget)} توکن</span>
          </div>
          <input
            type="range"
            min={10000}
            max={1000000}
            step={10000}
            value={settings.tokenBudget}
            onChange={(e) => setSettings({ tokenBudget: Number(e.target.value) })}
            className="mt-2"
            aria-label="سقف مصرف ماهانه"
          />
          <p className="text-[0.64rem] text-muted">
            {formatNumber(totals.month)} از {formatNumber(settings.tokenBudget)} توکن این ماه مصرف شده
          </p>
        </div>
      </Card>

      <Card>
        <div className="p-3.5">
          <p className="mb-2 text-[0.78rem] font-semibold">مصرف بر اساس مدل</p>
          {byModel.length === 0 ? (
            <p className="py-3 text-center text-[0.74rem] text-muted">هنوز مصرفی ثبت نشده است.</p>
          ) : (
            <div className="space-y-2">
              {byModel.map((item) => {
                const pct = Math.round((item.tokens / Math.max(1, totals.all)) * 100);
                return (
                  <div key={`${item.provider}-${item.model}`}>
                    <div className="flex items-center justify-between gap-2 text-[0.72rem]">
                      <span className="min-w-0 flex-1 truncate font-mono text-[0.68rem]">{item.model}</span>
                      <span className="shrink-0 text-muted">{formatCompact(item.tokens)}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface3">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'var(--accent)' }} />
                      </div>
                      <span className="w-16 shrink-0 truncate text-[0.6rem] text-muted">{item.provider}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      <div className="flex items-center justify-between rounded-2xl border border-line bg-surface px-3.5 py-3">
        <div>
          <p className="text-[0.8rem] font-medium">آمار درخواست‌ها</p>
          <p className="text-[0.68rem] text-muted">{toFa(totals.requests)} درخواست ثبت شده</p>
        </div>
        <button
          type="button"
          onClick={() => setConfirm(true)}
          className="tap flex items-center gap-1 rounded-xl border border-red-500/30 px-2.5 py-1.5 text-[0.72rem] text-red-400"
        >
          <Trash2 size={13} /> صفر کردن
        </button>
      </div>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title="صفر کردن آمار" size="sm">
        <p className="text-[0.8rem] leading-6 text-muted">
          همه آمار مصرف پاک می‌شود. این کار روی گفتگوها اثری ندارد.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              clearUsage();
              setConfirm(false);
            }}
            className="tap rounded-xl bg-red-500 py-2 text-sm text-white"
          >
            پاک کن
          </button>
          <button
            type="button"
            onClick={() => setConfirm(false)}
            className="tap rounded-xl border border-line py-2 text-sm"
          >
            انصراف
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function ProvidersPage() {
  const { providers, addProvider, updateProvider, removeProvider, setSettings, settings, toast } = useStore();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [modelInput, setModelInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testMessage, setTestMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [discovering, setDiscovering] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Provider | null>(null);

  const openNew = (preset?: (typeof PRESETS)[number]) => {
    setEditingId(null);
    setName(preset?.name || '');
    setBaseUrl(preset?.baseUrl || '');
    setApiKey('');
    setModels(preset?.models ? [...preset.models] : []);
    setModelInput('');
    setTestMessage(null);
    setShowKey(false);
    setOpen(true);
  };

  const openEdit = (provider: Provider) => {
    setEditingId(provider.id);
    setName(provider.name);
    setBaseUrl(provider.baseUrl);
    setApiKey(provider.apiKey);
    setModels([...provider.models]);
    setModelInput('');
    setTestMessage(null);
    setShowKey(false);
    setOpen(true);
  };

  const draftProvider = (): Provider => ({
    id: editingId || 'temp',
    name: name.trim() || 'پروایدر',
    baseUrl: normalizeBaseUrl(baseUrl),
    apiKey: apiKey.trim(),
    models,
    createdAt: Date.now(),
  });

  const addModel = () => {
    const value = modelInput.trim();
    if (!value) return;
    if (models.includes(value)) {
      setModelInput('');
      return;
    }
    setModels((prev) => [...prev, value]);
    setModelInput('');
  };

  const save = () => {
    if (!name.trim()) {
      toast('نام پروایدر را وارد کنید', 'info');
      return;
    }
    const url = normalizeBaseUrl(baseUrl);
    if (!/^https?:\/\/.+/i.test(url)) {
      toast('Base URL معتبر نیست', 'error');
      return;
    }
    if (!models.length) {
      toast('حداقل یک نام مدل اضافه کنید', 'info');
      return;
    }
    if (editingId) {
      updateProvider(editingId, { name: name.trim(), baseUrl: url, apiKey: apiKey.trim(), models });
      toast('پروایدر به‌روزرسانی شد', 'success');
    } else {
      const created = addProvider({ name: name.trim(), baseUrl: url, apiKey: apiKey.trim(), models });
      if (!settings.defaultModel) setSettings({ defaultModel: { providerId: created.id, model: models[0] } });
      toast('پروایدر اضافه شد', 'success');
    }
    setOpen(false);
  };

  const runTest = async () => {
    setTesting(true);
    setTestMessage(null);
    try {
      const result = await testConnection(draftProvider());
      setTestMessage({ ok: result.ok, text: result.message });
      if (result.ok && result.models?.length) {
        const fresh = result.models.filter((m) => !models.includes(m)).slice(0, 40);
        if (fresh.length) setModels((prev) => [...prev, ...fresh]);
      }
    } finally {
      setTesting(false);
    }
  };

  const discover = async () => {
    setDiscovering(true);
    try {
      const found = await fetchModels(draftProvider());
      if (!found.length) {
        setTestMessage({ ok: false, text: 'لیست مدل‌ها برنگشت؛ نام مدل را دستی اضافه کنید' });
      } else {
        setModels((prev) => [...prev, ...found.filter((m) => !prev.includes(m))].slice(0, 80));
        setTestMessage({ ok: true, text: `${found.length} مدل دریافت شد` });
      }
    } finally {
      setDiscovering(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() => openNew(preset)}
            className="tap rounded-full border border-line bg-surface px-2.5 py-1 text-[0.68rem] text-muted hover:text-ink"
          >
            {preset.name}
          </button>
        ))}
      </div>

      {providers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line px-4 py-8 text-center">
          <Server size={24} className="mx-auto mb-2 text-muted" />
          <p className="text-[0.82rem] font-medium">هیچ پروایدری اضافه نشده</p>
          <p className="mx-auto mt-1 max-w-xs text-[0.72rem] leading-6 text-muted">
            هر سرویسی که API سازگار با OpenAI دارد قابل استفاده است: نام، Base URL، کلید و نام مدل.
          </p>
          <button
            type="button"
            onClick={() => openNew()}
            className="tap mt-3 flex items-center gap-1.5 mx-auto rounded-xl bg-accent px-3 py-2 text-[0.78rem] font-medium text-[var(--accent-ink)]"
          >
            <Plus size={15} /> افزودن پروایدر
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {providers.map((provider) => (
            <div key={provider.id} className="rounded-2xl border border-line bg-surface p-3.5">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-xl bg-accentSoft text-[0.78rem] font-bold text-accent">
                  {provider.name.slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.84rem] font-semibold">{provider.name}</p>
                  <p dir="ltr" className="truncate text-left font-mono text-[0.62rem] text-muted">
                    {provider.baseUrl}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openEdit(provider)}
                  className="tap rounded-lg p-1.5 text-muted hover:bg-surface2 hover:text-ink"
                  aria-label="ویرایش"
                >
                  <Settings2 size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(provider)}
                  className="tap rounded-lg p-1.5 text-muted hover:bg-surface2 hover:text-red-400"
                  aria-label="حذف"
                >
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {provider.models.slice(0, 6).map((model) => (
                  <span
                    key={model}
                    className="max-w-full truncate rounded-md bg-surface2 px-1.5 py-0.5 font-mono text-[0.6rem] text-muted"
                  >
                    {model}
                  </span>
                ))}
                {provider.models.length > 6 ? (
                  <span className="rounded-md bg-surface2 px-1.5 py-0.5 text-[0.6rem] text-muted">
                    +{toFa(provider.models.length - 6)}
                  </span>
                ) : null}
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => openNew()}
            className="tap flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line py-2.5 text-[0.78rem] text-muted hover:text-ink"
          >
            <Plus size={15} /> افزودن پروایدر
          </button>
        </div>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={editingId ? 'ویرایش پروایدر' : 'پروایدر جدید'}
        footer={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void runTest()}
              disabled={testing || !baseUrl}
              className="tap flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line py-2.5 text-[0.78rem] disabled:opacity-50"
            >
              {testing ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />} تست اتصال
            </button>
            <button
              type="button"
              onClick={save}
              className="tap flex-1 rounded-xl bg-accent py-2.5 text-[0.82rem] font-semibold text-[var(--accent-ink)]"
            >
              ذخیره
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <Field label="نام پروایدر">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثلاً OpenAI یا سرور شخصی"
              className="w-full rounded-xl border border-line bg-surface2 px-3 py-2 text-sm outline-none focus:border-accent"
            />
          </Field>
          <Field label="Base URL">
            <input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              dir="ltr"
              placeholder="https://api.openai.com/v1"
              className="w-full rounded-xl border border-line bg-surface2 px-3 py-2 text-left font-mono text-[0.78rem] outline-none focus:border-accent"
            />
          </Field>
          <Field label="کلید API">
            <div className="flex items-center gap-2 rounded-xl border border-line bg-surface2 px-3">
              <input
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                type={showKey ? 'text' : 'password'}
                dir="ltr"
                placeholder="sk-…"
                className="w-full bg-transparent py-2 text-left font-mono text-[0.78rem] outline-none"
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="tap p-1 text-muted"
                aria-label={showKey ? 'پنهان کردن کلید' : 'نمایش کلید'}
              >
                {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <p className="mt-1 text-[0.62rem] leading-5 text-muted">
              کلید فقط روی همین دستگاه ذخیره می‌شود و به هیچ سروری ارسال نمی‌شود.
            </p>
          </Field>

          <Field label="مدل‌ها">
            <div className="flex gap-1.5">
              <input
                value={modelInput}
                onChange={(e) => setModelInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addModel();
                  }
                }}
                dir="ltr"
                placeholder="gpt-4o-mini"
                className="w-full rounded-xl border border-line bg-surface2 px-3 py-2 text-left font-mono text-[0.78rem] outline-none focus:border-accent"
              />
              <button
                type="button"
                onClick={addModel}
                className="tap flex items-center gap-1 rounded-xl border border-line px-2.5 text-[0.72rem]"
              >
                <Plus size={13} /> افزودن
              </button>
            </div>
            {models.length ? (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {models.map((model) => (
                  <span
                    key={model}
                    className="flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 font-mono text-[0.64rem]"
                  >
                    {model}
                    <button
                      type="button"
                      onClick={() => setModels((prev) => prev.filter((m) => m !== model))}
                      aria-label={`حذف ${model}`}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => void discover()}
              disabled={discovering || !baseUrl}
              className="tap mt-1.5 flex items-center gap-1 text-[0.68rem] text-accent disabled:opacity-50"
            >
              {discovering ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />}
              دریافت خودکار لیست مدل‌ها
            </button>
          </Field>

          {testMessage ? (
            <div
              className={cn(
                'flex items-start gap-2 rounded-xl border px-3 py-2 text-[0.72rem]',
                testMessage.ok
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'
                  : 'border-red-500/30 bg-red-500/10 text-red-400',
              )}
            >
              {testMessage.ok ? <Check size={14} className="mt-0.5" /> : <X size={14} className="mt-0.5" />}
              <span className="leading-5">{testMessage.text}</span>
            </div>
          ) : null}
        </div>
      </Sheet>

      <Sheet open={!!pendingDelete} onClose={() => setPendingDelete(null)} title="حذف پروایدر" size="sm">
        <p className="text-[0.8rem] leading-6 text-muted">
          پروایدر «{pendingDelete?.name}» حذف شود؟ گفتگوهای قبلی باقی می‌مانند.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              if (pendingDelete) removeProvider(pendingDelete.id);
              setPendingDelete(null);
              toast('پروایدر حذف شد', 'success');
            }}
            className="tap rounded-xl bg-red-500 py-2 text-sm text-white"
          >
            حذف
          </button>
          <button
            type="button"
            onClick={() => setPendingDelete(null)}
            className="tap rounded-xl border border-line py-2 text-sm"
          >
            انصراف
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function AppearancePage() {
  const { settings, setSettings } = useStore();

  const themes: { key: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { key: 'light', label: 'روشن', icon: <Sun size={16} /> },
    { key: 'dark', label: 'تیره', icon: <Moon size={16} /> },
    { key: 'system', label: 'سیستم', icon: <MonitorSmartphone size={16} /> },
  ];

  return (
    <div className="space-y-3">
      <Card>
        <div className="p-3.5">
          <p className="mb-2 text-[0.78rem] font-semibold">تم</p>
          <div className="grid grid-cols-3 gap-1.5">
            {themes.map((theme) => (
              <button
                key={theme.key}
                type="button"
                onClick={() => setSettings({ theme: theme.key })}
                className={cn(
                  'tap flex flex-col items-center gap-1 rounded-xl border py-2.5 text-[0.72rem]',
                  settings.theme === theme.key
                    ? 'border-accent bg-accentSoft text-accent'
                    : 'border-line text-muted',
                )}
              >
                {theme.icon}
                {theme.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[0.62rem] text-muted">
            تم فعال: {resolveTheme(settings.theme) === 'dark' ? 'تیره' : 'روشن'}
          </p>
        </div>
      </Card>

      <Card>
        <div className="p-3.5">
          <p className="mb-2 text-[0.78rem] font-semibold">رنگ اصلی</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(ACCENTS) as AccentKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setSettings({ accent: key })}
                className={cn(
                  'tap flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[0.68rem]',
                  settings.accent === key ? 'border-ink' : 'border-line text-muted',
                )}
              >
                <span className="h-3.5 w-3.5 rounded-full" style={{ background: ACCENTS[key].hex }} />
                {ACCENTS[key].label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <Card>
        <div className="p-3.5">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[0.78rem] font-semibold">
              <Type size={14} /> اندازه متن
            </p>
            <span className="text-[0.72rem] text-accent">{toFa(Math.round(settings.fontScale * 100))}٪</span>
          </div>
          <input
            type="range"
            min={85}
            max={125}
            step={5}
            value={settings.fontScale * 100}
            onChange={(e) => setSettings({ fontScale: Number(e.target.value) / 100 })}
            className="mt-2"
            aria-label="اندازه متن"
          />
          <div className="mt-1 rounded-xl border border-line bg-bg p-2.5">
            <p className="text-[0.8rem] leading-7 text-ink">
              نمونه متن: Zuzo سریع، دقیق و آماده کمک است.
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <div className="p-3.5">
          <p className="mb-2 text-[0.78rem] font-semibold">تراکم نمایش</p>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { key: 'comfortable' as const, label: 'راحت' },
              { key: 'compact' as const, label: 'فشرده' },
            ].map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setSettings({ density: option.key })}
                className={cn(
                  'tap rounded-xl border py-2 text-[0.74rem]',
                  settings.density === option.key
                    ? 'border-accent bg-accentSoft text-accent'
                    : 'border-line text-muted',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <Card>
        <ToggleRow
          title="کاهش انیمیشن"
          description="حرکت‌ها و جلوه‌های تصویری کمتر شود"
          checked={settings.reduceMotion}
          onChange={(value) => setSettings({ reduceMotion: value })}
        />
        <div className="border-t border-line" />
        <ToggleRow
          title="نمایش پیام خوش‌آمد"
          description="در صفحه اول گفتگو نام Zuzo نمایش داده شود"
          checked={settings.showAvatars}
          onChange={(value) => setSettings({ showAvatars: value })}
        />
      </Card>
    </div>
  );
}

function GeneralPage() {
  const { settings, setSettings, chats, clearAllChats, toast } = useStore();
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="space-y-3">
      <Card>
        <ToggleRow
          title="ارسال با Enter"
          description="در غیر این صورت با Ctrl+Enter ارسال می‌شود"
          checked={settings.sendOnEnter}
          onChange={(value) => setSettings({ sendOnEnter: value })}
        />
        <div className="border-t border-line" />
        <ToggleRow
          title="عنوان خودکار گفتگو"
          description="عنوان از اولین پیام شما ساخته می‌شود"
          checked={settings.autoTitle}
          onChange={(value) => setSettings({ autoTitle: value })}
        />
      </Card>

      <Card>
        <button
          type="button"
          onClick={() => {
            const data = JSON.stringify(chats, null, 2);
            downloadText(data, `zuzo-chats-${Date.now()}.json`, 'application/json');
            toast('خروجی گفتگوها آماده شد', 'success');
          }}
          className="tap flex w-full items-center gap-2.5 px-3.5 py-3 text-start text-[0.82rem]"
        >
          <Download size={16} className="text-muted" />
          <span className="flex-1">خروجی گرفتن از همه گفتگوها (JSON)</span>
          <ChevronDown size={14} className="-rotate-90 text-muted" />
        </button>
        <div className="border-t border-line" />
        <button
          type="button"
          onClick={() => setConfirmClear(true)}
          className="tap flex w-full items-center gap-2.5 px-3.5 py-3 text-start text-[0.82rem] text-red-400"
        >
          <Trash2 size={16} />
          <span className="flex-1">حذف همه گفتگوها</span>
          <ChevronDown size={14} className="-rotate-90 opacity-60" />
        </button>
      </Card>

      <p className="px-1 text-[0.64rem] leading-6 text-muted">
        مصرف داده‌ها: گفتگوها، پروژه‌ها و گالری تصویر روی همین دستگاه ذخیره می‌شوند.
      </p>

      <Sheet open={confirmClear} onClose={() => setConfirmClear(false)} title="حذف همه گفتگوها" size="sm">
        <p className="text-[0.8rem] leading-6 text-muted">
          همه {toFa(chats.length)} گفتگو حذف می‌شوند و قابل بازگشت نیستند.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              clearAllChats();
              setConfirmClear(false);
              toast('همه گفتگوها حذف شدند', 'success');
            }}
            className="tap rounded-xl bg-red-500 py-2 text-sm text-white"
          >
            حذف کن
          </button>
          <button
            type="button"
            onClick={() => setConfirmClear(false)}
            className="tap rounded-xl border border-line py-2 text-sm"
          >
            انصراف
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function AboutPage() {
  return (
    <div className="space-y-3">
      <div className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface p-6 text-center">
        <Logo size={64} />
        <h2 className="text-[1.05rem] font-bold">Zuzo</h2>
        <p className="text-[0.7rem] text-muted">نسخه ۱.۰.۰</p>
        <p className="mt-1 max-w-sm text-[0.76rem] leading-6 text-muted">
          دستیار هوش مصنوعی همه‌کاره برای گفتگو، ساخت عکس و ویدیو، کدنویسی و پروژه‌ها — با پشتیبانی از هر
          پروایدر سازگار با OpenAI.
        </p>
      </div>
      <Card>
        <InfoRow label="رابط کاربری" value="React + Tailwind" />
        <div className="border-t border-line" />
        <InfoRow label="پلتفرم" value="Android / Web" />
        <div className="border-t border-line" />
        <InfoRow label="ذخیره‌سازی" value="محلی روی دستگاه" />
        <div className="border-t border-line" />
        <InfoRow label="ساخته شده با" value="Zuzo Studio" />
      </Card>
      <p className="text-center text-[0.64rem] leading-6 text-muted">
        Zuzo ممکن است اشتباه کند. اطلاعات مهم را همیشه بررسی کنید.
      </p>
    </div>
  );
}

/* ------------------------------ small parts ----------------------------- */

function Card({ children }: { children: React.ReactNode }) {
  return <div className="overflow-hidden rounded-2xl border border-line bg-surface">{children}</div>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3 text-center">
      <p className="text-[0.64rem] text-muted">{label}</p>
      <p className="mt-0.5 text-[0.92rem] font-bold">{value}</p>
    </div>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onChange,
  disabled,
}: {
  title: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className={cn('flex items-center gap-3 px-3.5 py-3', disabled && 'opacity-50')}>
      <div className="min-w-0 flex-1">
        <p className="text-[0.8rem] font-medium">{title}</p>
        {description ? <p className="mt-0.5 text-[0.66rem] leading-5 text-muted">{description}</p> : null}
      </div>
      <Switch checked={checked} onChange={onChange} disabled={disabled} label={title} />
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between px-3.5 py-2.5 text-[0.76rem]">
      <span className="text-muted">{label}</span>
      <span>{value}</span>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[0.72rem] text-muted">{label}</span>
      {children}
    </label>
  );
}
