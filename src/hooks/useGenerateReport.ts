import { useState, useCallback } from "react";
import { generateReport } from "@/lib/generator";

interface UseGenerateReportOpts {
  reportId: string;
  reportType: "NATAL" | "RELOCATION" | "SOLAR_RETURN";
  personId: string;
  personName: string;
  location?: { lat: number; lng: number; name: string } | null;
}

export function useGenerateReport(opts: UseGenerateReportOpts) {
  const [isGenerating, setIsGenerating] = useState(false);

  const generate = useCallback(async () => {
    setIsGenerating(true);
    try {
      return await generateReport(
        opts.reportId,
        opts.reportType,
        opts.personId,
        opts.personName,
        opts.location ?? undefined,
      );
    } finally {
      setIsGenerating(false);
    }
  }, [opts.reportId, opts.reportType, opts.personId, opts.personName, opts.location]);

  return { generate, isGenerating };
}
