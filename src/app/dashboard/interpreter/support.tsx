// Who to contact when the interpreter has a problem. Shown with every error message.

export const DEVELOPER = {
  name: "Ruthran Raghavan",
  title: "Chief AI Scientist",
  company: "HERE AND NOW AI",
  links: [
    { label: "ruthranraghavan.com", href: "https://ruthranraghavan.com" },
    { label: "hereandnowai.com", href: "https://hereandnowai.com" },
  ],
};

export function SupportLinks({ className = "" }: { className?: string }) {
  return (
    <span className={className}>
      {DEVELOPER.links.map((l, i) => (
        <span key={l.href}>
          {i > 0 && <span aria-hidden="true"> · </span>}
          <a href={l.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#004040] underline underline-offset-2">
            {l.label}
          </a>
        </span>
      ))}
    </span>
  );
}

/** An error message followed by who built the app and how to reach them. */
export function ErrorNotice({ message, className = "" }: { message: string; className?: string }) {
  return (
    <div className={`rounded-xl bg-red-50 px-3 py-2.5 text-left ring-1 ring-red-200 ${className}`} role="alert">
      <p className="font-medium text-red-700">{message}</p>
      <p className="mt-2 border-t border-red-200 pt-2 text-xs text-ink">
        This app was developed by {DEVELOPER.name}, {DEVELOPER.title}, {DEVELOPER.company}. For troubleshooting, bugs or any
        difficulty, please contact {DEVELOPER.name}: <SupportLinks />
      </p>
    </div>
  );
}
