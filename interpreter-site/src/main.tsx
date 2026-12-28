import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Interpreter } from "@/app/dashboard/interpreter/interpreter";
import { DEVELOPER, SupportLinks } from "@/app/dashboard/interpreter/support";
import { Brand } from "@/components/brand";
import hereAndNowAiLogo from "./assets/hereandnowai-logo.png";
import "./site.css";

type Config = { hasKey: boolean };

function App() {
  const [config, setConfig] = useState<Config | null>(null);

  useEffect(() => {
    fetch("/api/interpreter/config")
      .then((r) => r.json() as Promise<Config>)
      .then(setConfig)
      .catch(() => setConfig({ hasKey: false }));
  }, []);

  return (
    <div className="interpreter-fonts flex min-h-screen flex-col">
      <header className="border-b border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <Brand subtitle="Interpreter" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <h1 className="text-2xl font-semibold text-brand-900">Interpreter</h1>
        <p className="mb-5 text-sm text-muted">Live voice translation between a patient and their therapist.</p>
        {config ? (
          <Interpreter patients={[]} initialPatientId={null} hasKey={config.hasKey} />
        ) : (
          <div className="card h-64 animate-pulse" />
        )}
      </main>
      <DeveloperCredit />
    </div>
  );
}

/** HERE AND NOW AI credit: logo, slogan, developer and links. Yellow is used for the rule only, never text. */
function DeveloperCredit() {
  return (
    <footer className="border-t-4 border-t-[#FFDF00] bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-6 text-center sm:flex-row sm:justify-between sm:text-left">
        <div className="shrink-0">
          <a href="https://hereandnowai.com" target="_blank" rel="noopener noreferrer">
            <img src={hereAndNowAiLogo} alt="HERE AND NOW AI" width={180} height={26} className="h-auto w-[180px]" />
          </a>
          <p className="mt-1 text-sm font-medium italic text-[#004040]">AI is Good</p>
        </div>
        <div className="text-sm text-ink">
          <p>
            Developed by <span className="font-semibold text-[#004040]">{DEVELOPER.name}</span>, {DEVELOPER.title},{" "}
            {DEVELOPER.company}
          </p>
          <p className="mt-1 text-xs text-muted">
            For help or to report a problem: <SupportLinks />
          </p>
        </div>
      </div>
    </footer>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
