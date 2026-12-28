import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { SettingsForm } from "../menu/forms";
import { DashSkeleton, PageHeader } from "../ui";

export default function SettingsPage() {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  await requireStaff("admin");
  const s = getSettings();
  return (
    <div className="max-w-4xl">
      <PageHeader title="Settings" subtitle={s.hospital_name} />
      <SettingsForm cutoff={s.cutoff_time} daysAhead={s.days_ahead} phone={s.kitchen_phone} />
    </div>
  );
}
