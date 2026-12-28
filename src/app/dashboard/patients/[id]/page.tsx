import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { getPatient, getPlans } from "@/lib/data";
import { istNow } from "@/lib/time";
import { dischargePatient, regenerateLink } from "../../actions";
import { DashSkeleton, PageHeader } from "../../ui";
import { PatientForm } from "../patient-form";

export default function EditPatientPage({ params }: PageProps<"/dashboard/patients/[id]">) {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <EditPatient params={params} />
    </Suspense>
  );
}

async function EditPatient({ params }: Pick<PageProps<"/dashboard/patients/[id]">, "params">) {
  await requireStaff();
  const { id } = await params;
  const patient = getPatient(Number(id));
  if (!patient) notFound();

  return (
    <div className="max-w-2xl">
      <PageHeader
        title={patient.name}
        subtitle={`Room ${patient.room}${patient.block ? ` · ${patient.block}` : ""}`}
        actions={
          <>
            {!patient.discharged_at && (
              <Link href={`/dashboard/interpreter?patient=${patient.id}`} className="btn-secondary">
                Interpreter
              </Link>
            )}
            <Link href={`/dashboard/patients/${patient.id}/card`} className="btn-secondary">
              QR card
            </Link>
          </>
        }
      />
      <PatientForm patient={patient} plans={getPlans(true)} today={istNow().date} />

      {!patient.discharged_at && (
        <section className="card mt-6 divide-y divide-line">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="text-sm font-medium">New meal link</p>
              <p className="text-xs text-muted">Use if the link was shared by mistake. The old link and QR stop working.</p>
            </div>
            <form action={regenerateLink}>
              <input type="hidden" name="id" value={patient.id} />
              <button className="btn-secondary">Issue new link</button>
            </form>
          </div>
          <details className="p-4">
            <summary className="cursor-pointer text-sm font-medium text-red-700">Discharge patient…</summary>
            <p className="mt-2 text-xs text-muted">Their meal link stops working. Past orders are kept for billing.</p>
            <form action={dischargePatient} className="mt-3">
              <input type="hidden" name="id" value={patient.id} />
              <button className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">
                Confirm discharge
              </button>
            </form>
          </details>
        </section>
      )}
    </div>
  );
}
