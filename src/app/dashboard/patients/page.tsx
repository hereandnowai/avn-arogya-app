import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { getSettings, listOrdersForDate, listPatients } from "@/lib/data";
import { baseUrl, orderLink, whatsappLink } from "@/lib/links";
import { addDays, formatDate, hmLabel, istNow } from "@/lib/time";
import { readmitPatient } from "../actions";
import { CopyButton } from "../client";
import { Badge, DashSkeleton, Empty, PageHeader } from "../ui";

export default function PatientsPage({ searchParams }: PageProps<"/dashboard/patients">) {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <Patients searchParams={searchParams} />
    </Suspense>
  );
}

const LANG = { en: "English", ta: "Tamil", hi: "Hindi" };

async function Patients({ searchParams }: Pick<PageProps<"/dashboard/patients">, "searchParams">) {
  await requireStaff();
  const sp = await searchParams;
  const showDischarged = sp.show === "discharged";
  const all = listPatients(true);
  const patients = all.filter((p) => (showDischarged ? p.discharged_at : !p.discharged_at));
  const base = await baseUrl();
  const tomorrow = addDays(istNow().date, 1);
  const orderedTomorrow = new Set(listOrdersForDate(tomorrow).map((o) => o.patient_id));
  const cutoff = hmLabel(getSettings().cutoff_time);

  return (
    <>
      <PageHeader
        title="Patients"
        subtitle="Each admission gets a private meal link and bedside QR code."
        actions={
          <Link href="/dashboard/patients/new" className="btn-accent">
            + Add patient
          </Link>
        }
      />
      {sp.saved && (
        <p className="mb-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-emerald-200">Patient saved.</p>
      )}

      <div className="mb-4 flex gap-2 text-sm">
        <Link href="/dashboard/patients" className={`rounded-full px-3 py-1 ring-1 ${!showDischarged ? "bg-brand-800 text-white ring-brand-800" : "bg-white ring-line"}`}>
          Admitted ({all.filter((p) => !p.discharged_at).length})
        </Link>
        <Link
          href="/dashboard/patients?show=discharged"
          className={`rounded-full px-3 py-1 ring-1 ${showDischarged ? "bg-brand-800 text-white ring-brand-800" : "bg-white ring-line"}`}
        >
          Discharged ({all.filter((p) => p.discharged_at).length})
        </Link>
      </div>

      {patients.length === 0 ? (
        <Empty>{showDischarged ? "No discharged patients." : "No patients admitted. Add one to send them a meal link."}</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="border-b border-line bg-cream text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Room</th>
                <th className="px-4 py-2.5 font-medium">Patient</th>
                <th className="px-4 py-2.5 font-medium">Diet plan</th>
                <th className="px-4 py-2.5 font-medium">Tomorrow</th>
                <th className="px-4 py-2.5 font-medium">Meal link</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {patients.map((p) => {
                const link = orderLink(base, p.token);
                return (
                  <tr key={p.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-brand-900">{p.room}</p>
                      <p className="whitespace-nowrap text-xs text-muted">{p.block}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-muted">
                        {[p.uhid, p.phone, LANG[p.language], p.attenders ? `${p.attenders} attender${p.attenders > 1 ? "s" : ""}` : ""]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <p className="text-xs text-muted">Admitted {formatDate(p.admitted_on, "en", "short")}</p>
                    </td>
                    <td className="max-w-[240px] px-4 py-3">
                      <p>{p.plan_name}</p>
                      {p.dietary_notes && <p className="text-xs text-red-700">⚠ {p.dietary_notes}</p>}
                    </td>
                    <td className="px-4 py-3">
                      {p.discharged_at ? (
                        <Badge tone="gray">Discharged</Badge>
                      ) : orderedTomorrow.has(p.id) ? (
                        <Badge tone="green">Ordered</Badge>
                      ) : (
                        <Badge tone="amber">Pending</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {!p.discharged_at && (
                        <div className="flex flex-wrap gap-1.5">
                          <CopyButton text={link} />
                          <Link href={`/dashboard/patients/${p.id}/card`} className="btn-small">
                            QR card
                          </Link>
                          {p.phone && (
                            <a href={whatsappLink(p.phone, p.name, link, cutoff)} target="_blank" rel="noreferrer" className="btn-small">
                              WhatsApp
                            </a>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        {p.discharged_at ? (
                          <form action={readmitPatient}>
                            <input type="hidden" name="id" value={p.id} />
                            <button className="btn-small">Re-admit</button>
                          </form>
                        ) : (
                          <>
                            <Link href={`/dashboard/interpreter?patient=${p.id}`} className="btn-small">
                              Interpreter
                            </Link>
                            <Link href={`/order/${p.token}`} target="_blank" className="btn-small">
                              Order for patient
                            </Link>
                          </>
                        )}
                        <Link href={`/dashboard/patients/${p.id}`} className="btn-small">
                          Edit
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
