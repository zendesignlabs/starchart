"use client";

import { useState } from "react";
import { ChartContextPickerModal } from "@/components/editor/ChartContextPickerModal";
import NewReportModal from "./NewReportModal";
import type { ChartContext } from "@/types/writing";

export default function NewReportButton() {
  const [showPicker, setShowPicker] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);

  function handleChartConfirm(ctx: ChartContext) {
    if (ctx.source === "person") {
      setSelectedPersonId(ctx.personId);
      setShowPicker(false);
      setShowReport(true);
    }
    // "new_chart" also creates a person and returns source: "person"
    // "transits" doesn't have a personId — ignore for reports
  }

  return (
    <>
      <button
        onClick={() => setShowPicker(true)}
        className="px-4 py-2 text-sm font-bold bg-accent-yellow text-text-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all"
      >
        + New Report
      </button>

      <ChartContextPickerModal
        isOpen={showPicker}
        onClose={() => setShowPicker(false)}
        onConfirm={handleChartConfirm}
        existingContexts={[]}
        defaultTransitLat={null}
        defaultTransitLng={null}
        defaultTransitName={null}
      />

      {selectedPersonId && (
        <NewReportModal
          open={showReport}
          onOpenChange={setShowReport}
          personId={selectedPersonId}
        />
      )}
    </>
  );
}
