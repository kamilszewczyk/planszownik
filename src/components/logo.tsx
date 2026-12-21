export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
      <rect x="2" y="2" width="30" height="30" rx="8" fill="#F0A23B" />
      <circle cx="11" cy="11" r="2.6" fill="#16120E" />
      <circle cx="17" cy="17" r="2.6" fill="#16120E" />
      <circle cx="23" cy="23" r="2.6" fill="#16120E" />
    </svg>
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      <span className="font-heading text-[22px] font-bold tracking-tight">Planszownik</span>
    </div>
  );
}
