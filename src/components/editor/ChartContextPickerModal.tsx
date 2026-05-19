"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { X, ChevronRight, Clock, Users, Plus } from "lucide-react";
import { nanoid } from "nanoid";
import { geocode } from "@/lib/geocode";
import { fromZonedTime } from "date-fns-tz";
import type {
  ChartContext,
  ChartContextPerson,
  ChartContextCurrentTransits,
} from "@/types/writing";

type ActiveSection = "people" | "new_chart" | "transits" | null;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (ctx: ChartContext) => void;
  existingContexts: ChartContext[];
  defaultTransitLat: number | null;
  defaultTransitLng: number | null;
  defaultTransitName: string | null;
}

interface PersonResult {
  id: string;
  name: string;
  birthDatetime: string;
  updatedAt?: string;
}

function getContextDisplayName(ctx: ChartContext): string {
  if (ctx.source === "person") return ctx.personName;
  if (ctx.source === "new_chart") return ctx.label;
  return `Current Transits — ${ctx.locationName}`;
}

function getContextBadge(ctx: ChartContext): string {
  if (ctx.source === "person") return "person";
  if (ctx.source === "new_chart") return "chart";
  return "transits";
}

export function ChartContextPickerModal({
  isOpen,
  onClose,
  onConfirm,
  existingContexts,
  defaultTransitLat,
  defaultTransitLng,
  defaultTransitName,
}: Props) {
  // ─── Section accordion state ──────────────────────────────────────────────
  const [activeSection, setActiveSection] = useState<ActiveSection>("people");

  // ─── Person search state ──────────────────────────────────────────────────
  const [personQuery, setPersonQuery] = useState("");
  const [personResults, setPersonResults] = useState<PersonResult[]>([]);
  const [personLoading, setPersonLoading] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // ─── New Chart state ──────────────────────────────────────────────────────
  const [ncLabel, setNcLabel] = useState("");
  const [ncDate, setNcDate] = useState("");
  const [ncTime, setNcTime] = useState("");
  const [ncPlace, setNcPlace] = useState("");
  const [ncLat, setNcLat] = useState("");
  const [ncLng, setNcLng] = useState("");
  const [ncTimezone, setNcTimezone] = useState("UTC");
  const [ncGeocoding, setNcGeocoding] = useState(false);
  const [ncGeocodeError, setNcGeocodeError] = useState<string | null>(null);
  const [ncSaving, setNcSaving] = useState(false);
  const ncLastGeocodedRef = useRef("");

  // ─── Current Transits state ───────────────────────────────────────────────
  const [transitName, setTransitName] = useState("");
  const [transitLat, setTransitLat] = useState("");
  const [transitLng, setTransitLng] = useState("");
  const [transitGeocoding, setTransitGeocoding] = useState(false);
  const [transitGeocodeError, setTransitGeocodeError] = useState<string | null>(null);
  const [saveAsDefault, setSaveAsDefault] = useState(false);
  const transitLastGeocodedRef = useRef("");

  // ─── Person search fetch (debounced) ──────────────────────────────────────
  const searchPeople = useCallback(async (q: string) => {
    setPersonLoading(true);
    try {
      const url = q
        ? `/api/people?search=${encodeURIComponent(q)}`
        : `/api/people?limit=10`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setPersonResults(data);
      }
    } finally {
      setPersonLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen || activeSection !== "people") return;
    const timer = setTimeout(() => searchPeople(personQuery), 250);
    return () => clearTimeout(timer);
  }, [personQuery, isOpen, activeSection, searchPeople]);

  // On open: reset state
  useEffect(() => {
    if (!isOpen) return;
    setActiveSection("people");
    setPersonQuery("");
    setPersonResults([]);
    setNcLabel("");
    setNcDate("");
    setNcTime("");
    setNcPlace("");
    setNcLat("");
    setNcLng("");
    setNcGeocoding(false);
    setNcGeocodeError(null);
    setNcSaving(false);
    ncLastGeocodedRef.current = "";
    setTransitName("");
    setTransitLat("");
    setTransitLng("");
    setTransitGeocoding(false);
    setTransitGeocodeError(null);
    setSaveAsDefault(false);
    transitLastGeocodedRef.current = "";
    searchPeople("");
    const frame = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [isOpen, searchPeople]);

  // Focus search when people section opens
  useEffect(() => {
    if (activeSection === "people") {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [activeSection]);

  // ─── Escape key handler ───────────────────────────────────────────────────
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    },
    [onClose]
  );

  // ─── Geocode handlers ────────────────────────────────────────────────────

  const handleNcPlaceBlur = async () => {
    const value = ncPlace.trim();
    if (!value || value === ncLastGeocodedRef.current) return;
    ncLastGeocodedRef.current = value;
    setNcGeocoding(true);
    setNcGeocodeError(null);
    try {
      const result = await geocode(value);
      if (result) {
        setNcLat(String(result.lat));
        setNcLng(String(result.lng));
        // Look up timezone from coordinates
        try {
          const tzRes = await fetch(`/api/timezone?lat=${result.lat}&lng=${result.lng}`);
          if (tzRes.ok) {
            const tzData = await tzRes.json();
            if (tzData.timezone) setNcTimezone(tzData.timezone);
          }
        } catch { /* fall back to UTC */ }
      } else {
        setNcGeocodeError("Could not geocode — enter coordinates manually");
      }
    } catch {
      setNcGeocodeError("Could not geocode — enter coordinates manually");
    } finally {
      setNcGeocoding(false);
    }
  };

  const handleTransitPlaceBlur = async () => {
    const value = transitName.trim();
    if (!value || value === transitLastGeocodedRef.current) return;
    transitLastGeocodedRef.current = value;
    setTransitGeocoding(true);
    setTransitGeocodeError(null);
    try {
      const result = await geocode(value);
      if (result) {
        setTransitLat(String(result.lat));
        setTransitLng(String(result.lng));
      } else {
        setTransitGeocodeError("Could not geocode — enter coordinates manually");
      }
    } catch {
      setTransitGeocodeError("Could not geocode — enter coordinates manually");
    } finally {
      setTransitGeocoding(false);
    }
  };

  // ─── Handlers ─────────────────────────────────────────────────────────────

  const handlePersonClick = useCallback(
    (person: PersonResult) => {
      const ctx: ChartContextPerson = {
        id: nanoid(10),
        source: "person",
        personId: person.id,
        personName: person.name,
        chartDataAt: person.updatedAt ?? null,
      };
      onConfirm(ctx);
    },
    [onConfirm]
  );

  const handleNewChartConfirm = useCallback(async () => {
    setNcSaving(true);
    try {
      // Convert local time in birth timezone to UTC
      const localDateTime = `${ncDate}T${ncTime || "12:00"}:00`;
      const birthDatetime = fromZonedTime(localDateTime, ncTimezone).toISOString();
      const res = await fetch("/api/people", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: ncLabel,
          birthDatetime,
          birthTimezone: ncTimezone,
          birthPlace: ncPlace,
          birthLat: parseFloat(ncLat),
          birthLng: parseFloat(ncLng),
        }),
      });

      if (res.ok) {
        const person = await res.json();
        // Calculate chart so macros and chart blocks have data immediately
        const calcRes = await fetch(`/api/people/${person.id}/calculate-chart`, { method: "POST" });
        if (!calcRes.ok) {
          setNcGeocodeError("Person saved but chart calculation failed — you can retry from the person's profile");
          setNcSaving(false);
          return;
        }
        const ctx: ChartContextPerson = {
          id: nanoid(10),
          source: "person",
          personId: person.id,
          personName: person.name,
          chartDataAt: person.updatedAt ?? null,
        };
        onConfirm(ctx);
      } else {
        setNcGeocodeError("Failed to save — please try again");
      }
    } catch {
      setNcGeocodeError("Network error — please try again");
    } finally {
      setNcSaving(false);
    }
  }, [ncLabel, ncDate, ncTime, ncPlace, ncLat, ncLng, ncTimezone, onConfirm]);

  const isNewChartValid =
    ncLabel.trim() !== "" &&
    ncDate.trim() !== "" &&
    ncLat.trim() !== "" &&
    ncLng.trim() !== "";

  const [transitCalculating, setTransitCalculating] = useState(false);

  const handleTransitDefaultClick = useCallback(async () => {
    if (defaultTransitLat === null || defaultTransitLng === null) return;
    setTransitCalculating(true);
    const now = new Date().toISOString();
    let chartData = null;
    try {
      const res = await fetch("/api/charts/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ birthUTC: now, lat: defaultTransitLat, lng: defaultTransitLng }),
      });
      if (res.ok) {
        const data = await res.json();
        chartData = data.chartData;
      }
    } catch { /* best-effort */ }
    setTransitCalculating(false);
    const ctx: ChartContextCurrentTransits = {
      id: nanoid(10),
      source: "current_transits",
      snapshotDatetime: now,
      locationLat: defaultTransitLat,
      locationLng: defaultTransitLng,
      locationName: defaultTransitName ?? "",
      chartData,
    };
    onConfirm(ctx);
  }, [defaultTransitLat, defaultTransitLng, defaultTransitName, onConfirm]);

  const handleTransitFormConfirm = useCallback(async () => {
    setTransitCalculating(true);
    const now = new Date().toISOString();
    const lat = parseFloat(transitLat);
    const lng = parseFloat(transitLng);

    let chartData = null;
    try {
      const res = await fetch("/api/charts/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ birthUTC: now, lat, lng }),
      });
      if (res.ok) {
        const data = await res.json();
        chartData = data.chartData;
      }
    } catch { /* best-effort */ }
    setTransitCalculating(false);

    const ctx: ChartContextCurrentTransits = {
      id: nanoid(10),
      source: "current_transits",
      snapshotDatetime: now,
      locationLat: lat,
      locationLng: lng,
      locationName: transitName,
      chartData,
    };

    if (saveAsDefault) {
      try {
        await fetch("/api/settings/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            defaultTransitLat: parseFloat(transitLat),
            defaultTransitLng: parseFloat(transitLng),
            defaultTransitName: transitName,
          }),
        });
      } catch {
        // silent — default save is best-effort
      }
    }

    onConfirm(ctx);
  }, [transitLat, transitLng, transitName, saveAsDefault, onConfirm]);

  const isTransitFormValid =
    transitName.trim() !== "" &&
    transitLat.trim() !== "" &&
    transitLng.trim() !== "";

  // ─── Format helpers ───────────────────────────────────────────────────────
  const formatBirthDate = (dt: string) => {
    try {
      return `born ${new Date(dt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })}`;
    } catch {
      return "";
    }
  };

  const formattedNow = new Date().toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  });

  if (!isOpen) return null;

  // ─── Section header component ─────────────────────────────────────────────
  const SectionHeader = ({
    section,
    icon: Icon,
    label,
  }: {
    section: ActiveSection;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
  }) => {
    const isActive = activeSection === section;
    return (
      <button
        onClick={() => setActiveSection(isActive ? null : section)}
        className={`w-full flex items-center gap-2 px-6 py-3 text-left transition-colors ${
          isActive
            ? "bg-background-secondary border-b-2 border-border-black"
            : "hover:bg-background-secondary"
        }`}
      >
        <Icon className="w-4 h-4 flex-shrink-0" />
        <span
          className="text-xs font-bold uppercase tracking-wider text-text-primary flex-1"
          style={{ fontFamily: "var(--font-space-grotesk)" }}
        >
          {label}
        </span>
        <ChevronRight
          className={`w-3 h-3 text-text-secondary transition-transform ${
            isActive ? "rotate-90" : ""
          }`}
        />
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 max-sm:p-0"
      onClick={onClose}
      onKeyDown={handleKeyDown}
      tabIndex={-1}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="chart-picker-title"
        className="bg-background-primary border-4 border-border-black shadow-[6px_6px_0px_0px_#0A0A0A] w-full max-w-lg max-h-[80vh] flex flex-col max-sm:max-w-none max-sm:max-h-full max-sm:h-full max-sm:border-0 max-sm:shadow-none text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b-4 border-border-black flex-shrink-0">
          <h2
            id="chart-picker-title"
            className="text-lg font-bold text-text-primary"
            style={{ fontFamily: "var(--font-space-grotesk)" }}
          >
            Choose a chart
          </h2>
          <button
            onClick={onClose}
            aria-label="Close chart picker"
            className="p-1 border-2 border-transparent hover:border-border-black hover:bg-background-secondary transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={2.5} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto">

          {/* ─── Previously Used (always visible if contexts exist) ─── */}
          {existingContexts.length > 0 && (
            <div className="border-b-4 border-border-black pb-3">
              <div
                role="heading"
                aria-level={3}
                className="px-6 pt-4 pb-2 text-xs font-bold uppercase tracking-wider text-text-secondary"
              >
                PREVIOUSLY USED
              </div>
              {existingContexts.map((ctx) => (
                <div
                  key={ctx.id}
                  role="button"
                  tabIndex={0}
                  className="mx-6 mb-2 flex items-center gap-2 px-3 py-2.5 border-2 border-border-black bg-background-secondary cursor-pointer hover:bg-accent-yellow transition-colors"
                  onClick={() => onConfirm(ctx)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onConfirm(ctx);
                    }
                  }}
                >
                  <span className="text-xs text-text-secondary">★</span>
                  <span className="flex-1 text-sm font-bold text-text-primary">
                    {getContextDisplayName(ctx)}
                  </span>
                  <span className="border-2 border-border-black bg-background-primary text-text-secondary text-xs font-bold px-2 py-0.5">
                    {getContextBadge(ctx)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* ─── Accordion sections ──────────────────────────────── */}

          {/* Existing Person */}
          <div className="border-b-4 border-border-black">
            <SectionHeader section="people" icon={Users} label="Existing Person" />
            {activeSection === "people" && (
              <div className="pb-3">
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search people..."
                  value={personQuery}
                  onChange={(e) => setPersonQuery(e.target.value)}
                  aria-label="Search people"
                  className="mx-6 mt-2 mb-2 w-[calc(100%-3rem)] border-4 border-border-black px-3 py-2 text-sm outline-none bg-background-primary font-medium"
                />
                {personLoading && (
                  <div className="text-xs text-text-secondary mx-6 mb-2">Searching...</div>
                )}
                {!personLoading && personResults.length === 0 && personQuery && (
                  <div className="py-4 text-center text-sm text-text-secondary font-medium mx-6">
                    No people found for &ldquo;{personQuery}&rdquo;
                  </div>
                )}
                {!personLoading && personResults.length > 0 && (
                  <div role="listbox" className="max-h-40 overflow-y-auto mx-6 border-2 border-border-black">
                    {personResults.map((person) => (
                      <div
                        key={person.id}
                        role="option"
                        aria-selected={false}
                        className="flex items-center gap-3 px-3 py-2.5 cursor-pointer border-b-2 border-border-black last:border-b-0 hover:bg-accent-yellow transition-colors"
                        onClick={() => handlePersonClick(person)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handlePersonClick(person);
                          }
                        }}
                        tabIndex={0}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-bold text-text-primary">{person.name}</div>
                          {person.birthDatetime && (
                            <div className="text-xs font-medium text-text-secondary">
                              {formatBirthDate(person.birthDatetime)}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* New Chart */}
          <div className="border-b-4 border-border-black">
            <SectionHeader section="new_chart" icon={Plus} label="New Chart" />
            {activeSection === "new_chart" && (
              <div className="mx-6 py-3 flex flex-col gap-3">
                <div>
                  <label className="block text-xs font-bold text-text-primary mb-1 uppercase">Name</label>
                  <input
                    type="text"
                    value={ncLabel}
                    onChange={(e) => setNcLabel(e.target.value)}
                    placeholder="e.g. Jane Smith"
                    className="border-4 border-border-black px-3 py-2 text-sm outline-none bg-background-primary font-medium w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-text-primary mb-1 uppercase">Birth Date</label>
                  <input
                    type="date"
                    value={ncDate}
                    onChange={(e) => setNcDate(e.target.value)}
                    className="border-4 border-border-black px-3 py-2 text-sm outline-none bg-background-primary font-medium w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-text-primary mb-1 uppercase">Birth Time</label>
                  <input
                    type="time"
                    value={ncTime}
                    onChange={(e) => setNcTime(e.target.value)}
                    className="border-4 border-border-black px-3 py-2 text-sm outline-none bg-background-primary font-medium w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-text-primary mb-1 uppercase">Birth Place</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={ncPlace}
                      onChange={(e) => setNcPlace(e.target.value)}
                      onBlur={handleNcPlaceBlur}
                      placeholder="City, Country"
                      className="border-4 border-border-black px-3 py-2 text-sm outline-none bg-background-primary font-medium w-full"
                    />
                    {ncGeocoding && (
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-text-secondary">
                        Geocoding...
                      </span>
                    )}
                  </div>
                  {ncGeocodeError && (
                    <p className="text-xs text-[#FF0000] font-bold mt-1">{ncGeocodeError}</p>
                  )}
                </div>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="block text-xs font-bold text-text-primary mb-1 uppercase">Lat</label>
                    <input
                      type="number"
                      step="any"
                      value={ncLat}
                      onChange={(e) => setNcLat(e.target.value)}
                      className="border-4 border-border-black px-3 py-2 text-sm outline-none bg-background-primary font-medium w-full"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs font-bold text-text-primary mb-1 uppercase">Lng</label>
                    <input
                      type="number"
                      step="any"
                      value={ncLng}
                      onChange={(e) => setNcLng(e.target.value)}
                      className="border-4 border-border-black px-3 py-2 text-sm outline-none bg-background-primary font-medium w-full"
                    />
                  </div>
                </div>
                <button
                  onClick={handleNewChartConfirm}
                  disabled={!isNewChartValid || ncSaving}
                  className="self-end mt-1 px-4 py-2 text-sm font-bold bg-accent-yellow text-text-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-x-0 disabled:hover:translate-y-0 disabled:hover:shadow-[4px_4px_0px_0px_#0A0A0A]"
                >
                  {ncSaving ? "Creating & calculating..." : "Use this chart"}
                </button>
              </div>
            )}
          </div>

          {/* Current Transits */}
          <div>
            <SectionHeader section="transits" icon={Clock} label="Current Transits" />
            {activeSection === "transits" && (
              <div className="pb-3">
                {defaultTransitLat !== null ? (
                  <div
                    className="mx-6 mt-2 flex items-center gap-2 px-3 py-2.5 border-2 border-border-black cursor-pointer hover:bg-accent-yellow transition-colors"
                    onClick={handleTransitDefaultClick}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleTransitDefaultClick();
                      }
                    }}
                  >
                    <Clock className="w-4 h-4 flex-shrink-0" />
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-text-primary">
                        {transitCalculating ? "Calculating transits..." : "Current transits"}
                      </span>
                      <span className="text-xs font-medium text-text-secondary">
                        Snapshot of now at {defaultTransitName}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="mx-6 mt-2 flex flex-col gap-3">
                    <div>
                      <label
                        htmlFor="transit-location-name"
                        className="block text-xs font-bold text-text-primary mb-1 uppercase"
                      >
                        Location Name
                      </label>
                      <div className="relative">
                        <input
                          id="transit-location-name"
                          type="text"
                          value={transitName}
                          onChange={(e) => setTransitName(e.target.value)}
                          onBlur={handleTransitPlaceBlur}
                          placeholder="City, Country"
                          className="border-4 border-border-black px-3 py-2 text-sm outline-none bg-background-primary font-medium w-full"
                        />
                        {transitGeocoding && (
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-text-secondary">
                            Geocoding...
                          </span>
                        )}
                      </div>
                      {transitGeocodeError && (
                        <p className="text-xs text-[#FF0000] font-bold mt-1">{transitGeocodeError}</p>
                      )}
                    </div>
                    <div className="flex gap-3">
                      <div className="flex-1">
                        <label htmlFor="transit-lat" className="block text-xs font-bold text-text-primary mb-1 uppercase">Lat</label>
                        <input
                          id="transit-lat"
                          type="number"
                          step="any"
                          value={transitLat}
                          onChange={(e) => setTransitLat(e.target.value)}
                          className="border-4 border-border-black px-3 py-2 text-sm outline-none bg-background-primary font-medium w-full"
                        />
                      </div>
                      <div className="flex-1">
                        <label htmlFor="transit-lng" className="block text-xs font-bold text-text-primary mb-1 uppercase">Lng</label>
                        <input
                          id="transit-lng"
                          type="number"
                          step="any"
                          value={transitLng}
                          onChange={(e) => setTransitLng(e.target.value)}
                          className="border-4 border-border-black px-3 py-2 text-sm outline-none bg-background-primary font-medium w-full"
                        />
                      </div>
                    </div>
                    <div className="text-xs font-medium text-text-secondary">
                      Snapshot time: {formattedNow} UTC
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        id="save-default-location"
                        type="checkbox"
                        checked={saveAsDefault}
                        onChange={(e) => setSaveAsDefault(e.target.checked)}
                        className="w-4 h-4 border-2 border-border-black cursor-pointer"
                      />
                      <label
                        htmlFor="save-default-location"
                        className="text-xs font-medium text-text-primary cursor-pointer"
                      >
                        Save as my practice location
                      </label>
                    </div>
                    <button
                      onClick={handleTransitFormConfirm}
                      disabled={!isTransitFormValid || transitCalculating}
                      className="self-end mt-1 px-4 py-2 text-sm font-bold bg-accent-yellow text-text-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-x-0 disabled:hover:translate-y-0 disabled:hover:shadow-[4px_4px_0px_0px_#0A0A0A]"
                    >
                      {transitCalculating ? "Calculating..." : "Use this chart"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
