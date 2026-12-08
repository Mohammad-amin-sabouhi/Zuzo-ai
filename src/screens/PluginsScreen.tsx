import React from 'react';
import { Calculator, Clock, Globe, Menu, Puzzle, Sparkles } from 'lucide-react';
import { Switch } from '../components/Switch';
import { setPluginEnabled, usePlugins } from '../lib/store';
import { PLUGINS } from '../lib/tools';
import { cn } from '../lib/utils';

const ICONS: Record<string, React.ReactNode> = {
  calculator: <Calculator size={18} />,
  datetime: <Clock size={18} />,
  webfetch: <Globe size={18} />,
};

export function PluginsScreen({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  const plugins = usePlugins();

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
            <h1 className="text-[0.88rem] font-semibold">پلاگین‌ها</h1>
            <p className="text-[0.66rem] text-muted">ابزارهایی که Zuzo می‌تواند در گفتگو استفاده کند</p>
          </div>
          <Puzzle size={17} className="text-accent" />
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-2.5 px-4 py-4">
          <div className="rounded-2xl border border-line bg-surface2/60 p-3 text-[0.74rem] leading-6 text-muted">
            وقتی پلاگینی فعال باشد، مدل در صورت نیاز خودش از آن استفاده می‌کند و نتیجه را داخل پاسخ نشان می‌دهد.
          </div>

          {PLUGINS.map((plugin) => {
            const enabled = plugin.id === 'calculator' ? plugins[plugin.id] !== false : Boolean(plugins[plugin.id]);
            return (
              <div
                key={plugin.id}
                className={cn(
                  'flex items-start gap-3 rounded-2xl border bg-surface p-3.5',
                  enabled ? 'border-accent/40' : 'border-line',
                )}
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                    enabled ? 'bg-accentSoft text-accent' : 'bg-surface2 text-muted',
                  )}
                >
                  {ICONS[plugin.id] ?? <Sparkles size={18} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[0.84rem] font-semibold">{plugin.name}</p>
                  <p className="mt-0.5 text-[0.72rem] leading-6 text-muted">{plugin.description}</p>
                  <p className="mt-1 text-[0.64rem] text-muted/80">
                    {enabled ? 'فعال — در گفتگوهای جدید استفاده می‌شود' : 'غیرفعال'}
                  </p>
                </div>
                <Switch
                  checked={enabled}
                  onChange={(value) => setPluginEnabled(plugin.id, value)}
                  label={plugin.name}
                />
              </div>
            );
          })}

          <div className="rounded-2xl border border-dashed border-line p-4 text-[0.72rem] leading-6 text-muted">
            ابزارهای بیشتر (جستجوی وب با کلید اختصاصی، اجرای کد، اتصال به سرویس‌ها) در نسخه‌های بعدی افزوده می‌شوند.
          </div>
        </div>
      </div>
    </div>
  );
}
