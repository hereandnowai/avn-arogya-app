import type { Metadata } from "next";
import { Suspense } from "react";
import { loadPatientView } from "../load";
import { OrderForm } from "../order-form";
import { ClosedView, ConfirmationView, MessageCard, PatientShell } from "../patient-views";
import { PatientSkeleton } from "../skeleton";

export const metadata: Metadata = { title: "Order meals", robots: { index: false } };

export default function OrderPage({ params, searchParams }: PageProps<"/order/[token]">) {
  return (
    <Suspense fallback={<PatientSkeleton />}>
      <OrderScreen params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function OrderScreen({ params, searchParams }: Pick<PageProps<"/order/[token]">, "params" | "searchParams">) {
  const { token } = await params;
  const sp = await searchParams;
  const result = await loadPatientView(token, sp.date);

  if (result.kind === "invalid")
    return (
      <PatientShell language="en">
        <MessageCard titleKey="linkInvalid" hintKey="linkInvalidHint" />
      </PatientShell>
    );
  if (result.kind === "discharged")
    return (
      <PatientShell language="en">
        <MessageCard titleKey="discharged" name={result.name} />
      </PatientShell>
    );

  const { view } = result;
  const wantsEdit = sp.edit === "1";
  let screen;
  if (view.day.editable && (wantsEdit || !view.order)) {
    screen = <OrderForm key={`${view.day.date}-${view.order?.updated_at ?? "new"}`} view={view} />;
  } else if (view.order) {
    screen = <ConfirmationView view={view} celebrate={null} />;
  } else {
    screen = <ClosedView view={view} />;
  }
  return <PatientShell language={view.patient.language}>{screen}</PatientShell>;
}
