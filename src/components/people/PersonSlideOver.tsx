"use client";

import { useRef, useState, useCallback } from "react";
import { fromZonedTime, formatInTimeZone } from "date-fns-tz";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { geocode } from "@/lib/geocode";

interface Person {
  id: string;
  name: string;
  birthDatetime: string | Date;
  birthTimezone: string;
  birthPlace: string;
  birthLat: number;
  birthLng: number;
  notes: string | null;
}

interface PersonSlideOverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  person?: Person;
  onSuccess: () => void;
}

export default function PersonSlideOver({
  open,
  onOpenChange,
  person,
  onSuccess,
}: PersonSlideOverProps) {
  const isEdit = !!person;
  const defaultTimezone = "America/New_York";

  const timezones: string[] =
    typeof Intl !== "undefined" &&
    typeof (Intl as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf === "function"
      ? (Intl as { supportedValuesOf: (key: string) => string[] }).supportedValuesOf("timeZone")
      : [
          "Africa/Johannesburg",
          "America/Chicago",
          "America/Denver",
          "America/Los_Angeles",
          "America/New_York",
          "America/Sao_Paulo",
          "Asia/Manila",
          "Asia/Hong_Kong",
          "Asia/Kolkata",
          "Asia/Tokyo",
          "Australia/Sydney",
          "Europe/Berlin",
          "Europe/London",
          "Europe/Paris",
          "Pacific/Auckland",
        ];

  // Convert UTC datetime to local date/time strings using formatInTimeZone
  // This correctly handles the timezone conversion regardless of system timezone
  const editTimezone = person?.birthTimezone ?? defaultTimezone;
  const initialDateStr = person?.birthDatetime
    ? formatInTimeZone(new Date(person.birthDatetime), editTimezone, "yyyy-MM-dd")
    : "";
  const initialTimeStr = person?.birthDatetime
    ? formatInTimeZone(new Date(person.birthDatetime), editTimezone, "HH:mm")
    : "";

  // Form state
  const [name, setName] = useState(person?.name ?? "");
  const [birthDate, setBirthDate] = useState(initialDateStr);
  const [birthTime, setBirthTime] = useState(initialTimeStr);
  const [birthTimezone, setBirthTimezone] = useState(
    person?.birthTimezone ?? defaultTimezone
  );
  const [birthLocation, setBirthLocation] = useState(person?.birthPlace ?? "");
  const [birthLat, setBirthLat] = useState(
    person?.birthLat != null ? String(person.birthLat) : ""
  );
  const [birthLng, setBirthLng] = useState(
    person?.birthLng != null ? String(person.birthLng) : ""
  );
  const [notes, setNotes] = useState(person?.notes ?? "");
  const [geocodeError, setGeocodeError] = useState<string | null>(null);
  const [geocoding, setGeocoding] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Track last geocoded value to avoid duplicate calls
  const lastGeocodedRef = useRef<string>("");
  // Track last timezone-looked-up coordinates to avoid duplicate calls
  // Initialize with existing coords so we don't re-lookup on edit
  const lastTzLookupRef = useRef<string>(
    person?.birthLat != null && person?.birthLng != null
      ? `${person.birthLat.toFixed(2)},${person.birthLng.toFixed(2)}`
      : ""
  );

  // Auto-detect timezone whenever lat/lng change
  const lookupTimezone = useCallback(async (lat: string, lng: string) => {
    const latNum = parseFloat(lat);
    const lngNum = parseFloat(lng);
    if (isNaN(latNum) || isNaN(lngNum)) return;

    const key = `${latNum.toFixed(2)},${lngNum.toFixed(2)}`;
    if (key === lastTzLookupRef.current) return;
    lastTzLookupRef.current = key;

    try {
      const res = await fetch(`/api/timezone?lat=${latNum}&lng=${lngNum}`);
      if (res.ok) {
        const data = await res.json();
        if (data.timezone) {
          setBirthTimezone(data.timezone);
        }
      }
    } catch {
      // Silent — user can still select manually
    }
  }, []);

  // No useEffect — timezone lookup is called directly from handleLocationBlur and handleLatLngBlur

  const handleLocationBlur = async () => {
    const value = birthLocation.trim();
    if (!value || value === lastGeocodedRef.current) return;
    lastGeocodedRef.current = value;

    setGeocoding(true);
    setGeocodeError(null);
    try {
      const result = await geocode(value);
      if (result) {
        setBirthLat(String(result.lat));
        setBirthLng(String(result.lng));
        await lookupTimezone(String(result.lat), String(result.lng));
      } else {
        setGeocodeError("Could not geocode — enter coordinates manually");
      }
    } catch {
      setGeocodeError("Could not geocode — enter coordinates manually");
    } finally {
      setGeocoding(false);
    }
  };

  const handleLatLngBlur = () => {
    if (birthLat && birthLng) {
      lookupTimezone(birthLat, birthLng);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const localDateTime = `${birthDate}T${birthTime}:00`;
    const birthDatetime = fromZonedTime(localDateTime, birthTimezone);
    const body = {
      name,
      birthDatetime: birthDatetime.toISOString(),
      birthTimezone,
      birthPlace: birthLocation,
      birthLat: parseFloat(birthLat),
      birthLng: parseFloat(birthLng),
      notes: notes || undefined,
    };

    try {
      const url = isEdit ? `/api/people/${person!.id}` : "/api/people";
      const method = isEdit ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Something went wrong");
        return;
      }

      onOpenChange(false);
      onSuccess();
    } catch {
      setError("Network error — please try again");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} modal={true}>
      <SheetContent
        data-testid="person-slide-over"
        className="w-full sm:w-[480px] overflow-y-auto"
        onOpenAutoFocus={(e) => {
          // Prevent Radix from focusing the close button — focus the first input instead
          e.preventDefault();
          const firstInput = document.getElementById("name");
          if (firstInput) firstInput.focus();
        }}
      >
        <SheetHeader>
          <SheetTitle>{isEdit ? "Edit Person" : "New Person"}</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 px-1 py-4">
          {error && (
            <p className="text-sm text-[#FF0000] font-bold">{error}</p>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Client name"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="birth-date">Birth Date</Label>
            <Input
              id="birth-date"
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="birth-time">Birth Time</Label>
            <Input
              id="birth-time"
              type="time"
              value={birthTime}
              onChange={(e) => setBirthTime(e.target.value)}
              required
            />
            <p className="text-xs text-muted-foreground">
              Birth time is important for chart accuracy
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="birth-location">Birth Location</Label>
            <div className="relative">
              <Input
                id="birth-location"
                value={birthLocation}
                onChange={(e) => setBirthLocation(e.target.value)}
                onBlur={handleLocationBlur}
                required
                placeholder="City, Country"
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
              <Label htmlFor="birth-latitude">Birth Latitude</Label>
              <Input
                id="birth-latitude"
                value={birthLat}
                onChange={(e) => setBirthLat(e.target.value)}
                onBlur={handleLatLngBlur}
                placeholder="51.5074"
              />
            </div>
            <div className="flex flex-1 flex-col gap-1.5">
              <Label htmlFor="birth-longitude">Birth Longitude</Label>
              <Input
                id="birth-longitude"
                value={birthLng}
                onChange={(e) => setBirthLng(e.target.value)}
                onBlur={handleLatLngBlur}
                placeholder="-0.1278"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="birth-timezone">Birth Timezone</Label>
            <select
              id="birth-timezone"
              value={birthTimezone}
              onChange={(e) => setBirthTimezone(e.target.value)}
              className="flex h-10 w-full border-2 border-border-black bg-background-primary px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              required
            >
              {timezones.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
            <p className="text-xs text-text-secondary">
              Auto-detected from location. Override if birth occurred during a different timezone rule.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes about this client"
              rows={3}
            />
          </div>

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="bg-background-primary border-4 border-border-black text-text-primary shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-accent-yellow text-text-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all"
            >
              {submitting ? "Saving..." : isEdit ? "Save Changes" : "Create Person"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
