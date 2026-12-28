import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { loadPatientView } from "../../load";
import { ConfirmationView, MessageCard, PatientShell } from "../../patient-views";
import { PatientSkeleton } from "../../skeleton";

export const metadata: Metadata = { title: "Order confirmed", robots: { index: false } };

export default function ConfirmationPage({ params, searchParams }: PageProps<"/order/[token]/confirmation">) {
  return (
    <Suspense fallback={<PatientSkeleton />}>
      <Confirmation params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Confirmation({
  params,
  searchParams,
}: Pick<PageProps<"/order/[token]/confirmation">, "params" | "searchParams">) {
  const { token } = await params;
  const sp = await searchParams;
  const result = await loadPatientView(token, sp.date);

  if (result.kind !== "ok")
    return (
      <PatientShell language="en">
        <MessageCard titleKey={result.kind === "invalid" ? "linkInvalid" : "discharged"} />
      </PatientShell>
    );
  if (!result.view.order) redirect(`/order/${token}?date=${result.view.day.date}`);

  return (
    <PatientShell language={result.view.patient.language}>
      <ConfirmationView view={result.view} celebrate={sp.s === "updated" ? "updated" : "submitted"} />
    </PatientShell>
  );
}
