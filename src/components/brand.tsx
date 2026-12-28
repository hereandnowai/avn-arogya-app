// Brand mark: a leaf on a green disc, with the AVN Arogya wordmark.
// To use the official logo instead, put it in /public and swap the <svg> for <Image>.

export function LeafMark({ className = "size-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <circle cx="20" cy="20" r="20" className="fill-brand-800" />
      <path
        d="M12 27c0-8.5 6.2-14.6 16.5-15-.3 10-6.3 16.3-14.6 16.3"
        className="fill-brand-200"
      />
      <path d="M12.5 28.5c3-4.6 6.5-8.2 11-10.8" className="stroke-brand-800" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <circle cx="28.5" cy="27.5" r="3" className="fill-accent-500" />
    </svg>
  );
}

export function Brand({ subtitle = "Patient Dining" }: { subtitle?: string }) {
  return (
    <div className="flex items-center gap-3">
      <LeafMark />
      <div className="leading-tight">
        <div className="text-[15px] font-semibold tracking-tight text-brand-900">AVN Arogya</div>
        <div className="text-xs font-medium text-accent-600">{subtitle}</div>
      </div>
    </div>
  );
}
