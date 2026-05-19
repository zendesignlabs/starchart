"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import PersonSlideOver from "@/components/people/PersonSlideOver";
import ReportTable from "@/components/reports/ReportTable";
import NewReportModal from "@/components/reports/NewReportModal";

interface Report {
  id: string;
  title: string;
  status: string;
  reportType: string;
  locationName: string | null;
  shareToken: string | null;
  sharePasswordHash: string | null;
  personId: string;
  createdAt: string;
  updatedAt: string;
}

interface Person {
  id: string;
  name: string;
  birthDatetime: string;
  birthTimezone: string;
  birthPlace: string;
  birthLat: number;
  birthLng: number;
  notes: string | null;
  chartData: unknown;
  createdAt: string;
  updatedAt: string;
  reports: Report[];
}

interface PersonDetailClientProps {
  person: Person;
}

function formatBirthDateTime(iso: string, timezone: string) {
  return formatInTimeZone(
    new Date(iso),
    timezone,
    "MMMM d, yyyy 'at' h:mm a"
  );
}

export default function PersonDetailClient({ person }: PersonDetailClientProps) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [newReportOpen, setNewReportOpen] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [calcError, setCalcError] = useState<string | null>(null);

  async function handleCalculateChart() {
    setCalculating(true);
    setCalcError(null);
    try {
      const res = await fetch(`/api/people/${person.id}/calculate-chart`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Calculation failed");
      router.refresh();
    } catch {
      setCalcError("Calculation failed — is the ephemeris service running?");
    } finally {
      setCalculating(false);
    }
  }

  return (
    <div className="flex flex-col gap-8 p-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <div className="mb-1 flex items-center gap-2 text-sm text-muted-foreground">
              <Link href="/admin/people" className="hover:underline">
                People
              </Link>
              <span>/</span>
              <span>{person.name}</span>
            </div>
            <h1 className="text-2xl font-semibold">{person.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Born {formatBirthDateTime(person.birthDatetime, person.birthTimezone)} · {person.birthPlace}
            </p>
          </div>
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            Edit
          </Button>
        </div>

        {/* Reports section */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-medium">Reports</h2>
            <Button onClick={() => setNewReportOpen(true)}>New Report</Button>
          </div>
          <ReportTable reports={person.reports} personId={person.id} />
        </div>

        {/* Chart Data section */}
        <div>
          <h2 className="mb-3 text-lg font-medium">Chart Data</h2>
          <div className="rounded-lg border bg-muted/30 p-4">
            <div className="flex items-center gap-4">
              {person.chartData ? (
                <Badge variant="secondary">Calculated</Badge>
              ) : (
                <p className="text-sm text-muted-foreground">Not yet calculated</p>
              )}
              <Button
                size="sm"
                onClick={handleCalculateChart}
                disabled={calculating}
              >
                {calculating
                  ? "Calculating…"
                  : person.chartData
                    ? "Recalculate"
                    : "Calculate Chart"}
              </Button>
              {calcError && (
                <p className="text-sm text-destructive">{calcError}</p>
              )}
            </div>
          </div>
        </div>

        {/* Private notes section */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-medium">Private notes</h2>
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              Edit notes
            </Button>
          </div>
          <div className="rounded-lg border bg-muted/30 p-4">
            {person.notes?.trim() ? (
              <p className="whitespace-pre-wrap text-sm text-foreground">{person.notes}</p>
            ) : (
              <p className="text-sm text-muted-foreground">
                No private notes yet. Add client context with Edit.
              </p>
            )}
          </div>
        </div>

        {/* Edit person slide-over */}
        <PersonSlideOver
          open={editOpen}
          onOpenChange={setEditOpen}
          person={person}
          onSuccess={() => {
            setEditOpen(false);
            window.location.reload();
          }}
        />

        {/* New report modal */}
        <NewReportModal
          open={newReportOpen}
          onOpenChange={setNewReportOpen}
          personId={person.id}
        />
    </div>
  );
}
