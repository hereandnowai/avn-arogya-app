import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { getPlans } from "@/lib/data";
import { istNow } from "@/lib/time";
import { DashSkeleton, PageHeader } from "../../ui";
import { PatientForm } from "../patient-form";

export default function NewPatientPage() {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <NewPatient />
    </Suspense>
  );
}

async function NewPatient() {
  await requireStaff();
  return (
    <div className="max-w-2xl">
      <PageHeader title="Add patient" subtitle="A private meal link and QR code are created automatically." />
      <PatientForm plans={getPlans()} today={istNow().date} />
    </div>
  );
}
