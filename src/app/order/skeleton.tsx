import { LeafMark } from "@/components/brand";

export function PatientSkeleton() {
  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3">
          <LeafMark />
          <div className="h-4 w-28 rounded bg-brand-50" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-lg animate-pulse space-y-3 px-4 pt-5" aria-busy="true">
        <div className="flex gap-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 w-24 rounded-2xl bg-white ring-1 ring-line" />
          ))}
        </div>
        <div className="h-24 rounded-2xl bg-white ring-1 ring-line" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-36 rounded-2xl bg-white ring-1 ring-line" />
        ))}
      </main>
    </>
  );
}
