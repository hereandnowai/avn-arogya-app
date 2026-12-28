import type { Metadata } from "next";
import { Noto_Sans_Bengali, Noto_Sans_Kannada, Noto_Sans_Malayalam, Noto_Sans_Telugu } from "next/font/google";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { listPatients } from "@/lib/data";
import { liveSettings } from "@/lib/gemini";
import { DashSkeleton, PageHeader } from "../ui";
import { Interpreter } from "./interpreter";

export const metadata: Metadata = { title: "Interpreter" };

// Scripts the rest of the app doesn't need. They load only on this page.
const telugu = Noto_Sans_Telugu({ variable: "--font-telugu", subsets: ["telugu"], weight: ["400", "600"] });
const malayalam = Noto_Sans_Malayalam({ variable: "--font-malayalam", subsets: ["malayalam"], weight: ["400", "600"] });
const kannada = Noto_Sans_Kannada({ variable: "--font-kannada", subsets: ["kannada"], weight: ["400", "600"] });
const bengali = Noto_Sans_Bengali({ variable: "--font-bengali", subsets: ["bengali"], weight: ["400", "600"] });

export default function InterpreterPage({ searchParams }: PageProps<"/dashboard/interpreter">) {
  return (
    <div className={`interpreter-fonts ${telugu.variable} ${malayalam.variable} ${kannada.variable} ${bengali.variable}`}>
      <PageHeader title="Interpreter" subtitle="Live voice translation between a patient and their therapist." />
      <Suspense fallback={<DashSkeleton />}>
        <InterpreterLoader searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function InterpreterLoader({ searchParams }: Pick<PageProps<"/dashboard/interpreter">, "searchParams">) {
  await requireStaff();
  const sp = await searchParams;
  const patients = listPatients().map((p) => ({ id: p.id, name: p.name, room: p.room, block: p.block, language: p.language }));
  const requested = Number(sp.patient);
  const initialPatientId = patients.some((p) => p.id === requested) ? requested : null;
  const { hasKey } = liveSettings();

  return <Interpreter patients={patients} initialPatientId={initialPatientId} hasKey={hasKey} />;
}
