import { cn } from '../lib/utils';

export function Logo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={cn('shrink-0', className)}
      aria-label="Zuzo"
      role="img"
    >
      <defs>
        <linearGradient id="zuzo-logo-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0b48c" />
          <stop offset="0.55" stopColor="#d97a52" />
          <stop offset="1" stopColor="#b4522f" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#1f1e1d" />
      <path
        d="M19 19.5h26.2a2 2 0 0 1 1.6 3.2L30.2 42.4H45a2 2 0 0 1 2 2V44a2 2 0 0 1-2 2H18.6a2 2 0 0 1-1.6-3.2l16.6-19.7H19a2 2 0 0 1-2-2V21a2 2 0 0 1 2-1.5Z"
        fill="url(#zuzo-logo-grad)"
      />
      <circle cx="47" cy="19" r="3.4" fill="#f4d9b0" />
    </svg>
  );
}

export function LogoWord({ size = 28 }: { size?: number }) {
  return (
    <div className="flex items-center gap-2">
      <Logo size={size} />
      <span className="text-[1.05rem] font-bold tracking-tight">Zuzo</span>
    </div>
  );
}
