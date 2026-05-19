"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { geocode } from "@/lib/geocode";

interface NewReportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  personId: string;
}

export default function NewReportModal({
  open,
  onOpenChange,
  personId,
}: NewReportModalProps) {
  const router = useRouter();

  const [reportType, setReportType] = useState("NATAL");
  const [locationName, setLocationName] = useState("");
  const [locationLat, setLocationLat] = useState("");
  const [locationLng, setLocationLng] = useState("");
  const [reportContext, setReportContext] = useState("");
  const [geocodeError, setGeocodeError] = useState<string | null>(null);
  const [geocoding, setGeocoding] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [returnMode, setReturnMode] = useState<"nearest" | "next" | "specific_year">("nearest");
  const [specificYear, setSpecificYear] = useState<string>(String(new Date().getFullYear()));
  const [srLocationMode, setSrLocationMode] = useState<"birthplace" | "custom">("birthplace");

  const lastGeocodedRef = useRef<string>("");

  const handleLocationBlur = async () => {
    const value = locationName.trim();
    if (!value || value === lastGeocodedRef.current) return;
    lastGeocodedRef.current = value;

    setGeocoding(true);
    setGeocodeError(null);
    try {
      const result = await geocode(value);
      if (result) {
        setLocationLat(String(result.lat));
        setLocationLng(String(result.lng));
      } else {
        setGeocodeError("Could not geocode — enter coordinates manually");
      }
    } catch {
      setGeocodeError("Could not geocode — enter coordinates manually");
    } finally {
      setGeocoding(false);
    }
  };

  const handleReportTypeChange = (value: string) => {
    setReportType(value);
    if (value !== "SOLAR_RETURN") {
      setReturnMode("nearest");
      setSpecificYear(String(new Date().getFullYear()));
      setSrLocationMode("birthplace");
    }
    if (value !== "RELOCATION" && value !== "SOLAR_RETURN") {
      setLocationName("");
      setLocationLat("");
      setLocationLng("");
      setGeocodeError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      if (reportType === "RELOCATION" && (!locationName.trim() || !locationLat || !locationLng)) {
        setError("Relocation reports require a location and coordinates — geocode a city or enter lat/lng manually");
        return;
      }

      if (reportType === "SOLAR_RETURN") {
        if (srLocationMode === "custom" && (!locationLat || !locationLng)) {
          setError("Custom location requires coordinates — geocode a city or enter lat/lng manually");
          return;
        }

        const res = await fetch("/api/solar-returns/calculate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            personId,
            returnMode,
            targetYear: returnMode === "specific_year" ? parseInt(specificYear) : undefined,
            locationMode: srLocationMode,
            locationLat: srLocationMode === "custom" ? parseFloat(locationLat) : undefined,
            locationLng: srLocationMode === "custom" ? parseFloat(locationLng) : undefined,
            locationName: srLocationMode === "custom" ? locationName : undefined,
          }),
        });

        if (!res.ok) {
          const data = await res.json();
          setError(data.error ?? "Something went wrong");
          return;
        }

        const newReport = await res.json();
        onOpenChange(false);
        router.push(`/admin/reports/${newReport.id}`);
        return;
      }

      const body = {
        personId,
        title: "Untitled",
        reportType,
        locationName: reportType === "RELOCATION" ? locationName.trim() : undefined,
        locationLat: locationLat ? parseFloat(locationLat) : undefined,
        locationLng: locationLng ? parseFloat(locationLng) : undefined,
        reportContext: reportContext || undefined,
      };

      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Something went wrong");
        return;
      }

      const newReport = await res.json();
      onOpenChange(false);
      router.push(`/admin/reports/${newReport.id}`);
    } catch {
      setError("Network error — please try again");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-['Space_Grotesk'] font-bold uppercase">New Report</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && <p className="text-sm text-[#FF0000] font-bold">{error}</p>}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="report-type">Report Type</Label>
            <Select value={reportType} onValueChange={handleReportTypeChange}>
              <SelectTrigger id="report-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NATAL">Natal</SelectItem>
                <SelectItem value="RELOCATION">Relocation</SelectItem>
                <SelectItem value="SOLAR_RETURN">Solar Return</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {reportType === "RELOCATION" && (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="report-location">Location</Label>
                <div className="relative">
                  <Input
                    id="report-location"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    onBlur={handleLocationBlur}
                    placeholder="City or region e.g. British Columbia, Canada"
                  />
                  {geocoding && (
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-text-secondary">
                      Loading...
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  City or region e.g. British Columbia, Canada
                </p>
                {geocodeError && (
                  <p className="text-xs text-[#FF0000] font-bold">{geocodeError}</p>
                )}
              </div>

              <div className="flex gap-3">
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label htmlFor="report-lat">Location Lat</Label>
                  <Input
                    id="report-lat"
                    value={locationLat}
                    onChange={(e) => setLocationLat(e.target.value)}
                    placeholder="51.5074"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label htmlFor="report-lng">Location Lng</Label>
                  <Input
                    id="report-lng"
                    value={locationLng}
                    onChange={(e) => setLocationLng(e.target.value)}
                    placeholder="-0.1278"
                  />
                </div>
              </div>
            </>
          )}

          {reportType === "SOLAR_RETURN" && (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sr-return-mode">Year</Label>
                <Select value={returnMode} onValueChange={(v) => setReturnMode(v as "nearest" | "next" | "specific_year")}>
                  <SelectTrigger id="sr-return-mode">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="nearest">Nearest Solar Return</SelectItem>
                    <SelectItem value="next">Next Solar Return</SelectItem>
                    <SelectItem value="specific_year">Specific Year</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {returnMode === "specific_year" && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sr-specific-year">Year</Label>
                  <Input
                    id="sr-specific-year"
                    type="number"
                    min={1900}
                    max={2200}
                    value={specificYear}
                    onChange={(e) => setSpecificYear(e.target.value)}
                  />
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sr-location-mode">Location</Label>
                <Select value={srLocationMode} onValueChange={(v) => setSrLocationMode(v as "birthplace" | "custom")}>
                  <SelectTrigger id="sr-location-mode">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="birthplace">Birthplace</SelectItem>
                    <SelectItem value="custom">Custom Location</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {srLocationMode === "custom" && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="sr-location">Location</Label>
                    <div className="relative">
                      <Input
                        id="sr-location"
                        value={locationName}
                        onChange={(e) => setLocationName(e.target.value)}
                        onBlur={handleLocationBlur}
                        placeholder="City or region e.g. British Columbia, Canada"
                      />
                      {geocoding && (
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-text-secondary">
                          Loading...
                        </span>
                      )}
                    </div>
                    {geocodeError && (
                      <p className="text-xs text-[#FF0000] font-bold">{geocodeError}</p>
                    )}
                  </div>

                  <div className="flex gap-3">
                    <div className="flex flex-1 flex-col gap-1.5">
                      <Label htmlFor="sr-lat">Location Lat</Label>
                      <Input
                        id="sr-lat"
                        value={locationLat}
                        onChange={(e) => setLocationLat(e.target.value)}
                        placeholder="51.5074"
                      />
                    </div>
                    <div className="flex flex-1 flex-col gap-1.5">
                      <Label htmlFor="sr-lng">Location Lng</Label>
                      <Input
                        id="sr-lng"
                        value={locationLng}
                        onChange={(e) => setLocationLng(e.target.value)}
                        placeholder="-0.1278"
                      />
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="report-context">Private notes (not published)</Label>
            <Textarea
              id="report-context"
              value={reportContext}
              onChange={(e) => setReportContext(e.target.value)}
              placeholder="Private context notes..."
              rows={3}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="border-4 border-border-black bg-background-primary text-text-primary"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || geocoding || (reportType === "RELOCATION" && (!locationName.trim() || !locationLat || !locationLng))}
              className="bg-accent-yellow text-text-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all"
            >
              {submitting
                ? (reportType === "SOLAR_RETURN" ? "Calculating..." : "Creating...")
                : "Create Report"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
