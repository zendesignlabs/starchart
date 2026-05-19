"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { geocode } from "@/lib/geocode";
import { UnitSegmented } from "@/components/now/UnitSegmented";

const DefaultsSchema = z.object({
  defaultTransitLat: z.union([z.number(), z.nan(), z.null()]).optional(),
  defaultTransitLng: z.union([z.number(), z.nan(), z.null()]).optional(),
  defaultTransitName: z.string().optional(),
  // Phase 9 — Dashboard defaults (SET-04)
  defaultOrb: z.union([z.number(), z.nan()]).optional(),
  animationTickSpeed: z.enum(["1h", "1d", "1w"]).optional(),
  defaultMinorAspects: z.boolean().optional(),
});

type DefaultsFormValues = z.infer<typeof DefaultsSchema>;

interface PractitionerProfile {
  id: string;
  name: string;
  practiceName: string;
  website: string;
  signatureText: string;
  defaultMapStyle: string;
  pdfPageSize: string;
  defaultTransitLat: number | null;
  defaultTransitLng: number | null;
  defaultTransitName: string | null;
  // Phase 9 — Dashboard defaults (DB columns retain transit-prefixed names)
  defaultOrb: number | string | null; // Decimal serialized as string by Prisma 7
  animationTickSpeed: "1h" | "1d" | "1w" | null;
  defaultMinorAspects: boolean | null;
  dashboardPreferences: unknown | null; // Json column; not used by form, but needed for typing
  createdAt: string;
  updatedAt: string;
}

interface DefaultsFormProps {
  initialProfile: PractitionerProfile | null;
}

export default function DefaultsForm({ initialProfile }: DefaultsFormProps) {
  const form = useForm<DefaultsFormValues>({
    resolver: zodResolver(DefaultsSchema),
    defaultValues: {
      defaultTransitLat: initialProfile?.defaultTransitLat ?? undefined,
      defaultTransitLng: initialProfile?.defaultTransitLng ?? undefined,
      defaultTransitName: initialProfile?.defaultTransitName ?? "",
      // Phase 9 — Dashboard defaults (Decimal-to-number coercion per RESEARCH §"Pitfall 9")
      defaultOrb:
        initialProfile?.defaultOrb !== null && initialProfile?.defaultOrb !== undefined
          ? Number(initialProfile.defaultOrb)
          : 1.0,
      animationTickSpeed: initialProfile?.animationTickSpeed ?? "1d",
      defaultMinorAspects: initialProfile?.defaultMinorAspects ?? false,
    },
  });

  const onSubmit = async (values: DefaultsFormValues) => {
    const payload = {
      ...values,
      defaultTransitLat: Number.isNaN(values.defaultTransitLat) ? null : (values.defaultTransitLat ?? null),
      defaultTransitLng: Number.isNaN(values.defaultTransitLng) ? null : (values.defaultTransitLng ?? null),
      defaultTransitName: values.defaultTransitName || null,
      defaultOrb: Number.isNaN(values.defaultOrb) ? null : (values.defaultOrb ?? null),
      animationTickSpeed: values.animationTickSpeed ?? "1d",
      defaultMinorAspects: values.defaultMinorAspects ?? false,
    };
    try {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        toast.success("Defaults saved");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error ?? "Failed to save defaults");
      }
    } catch {
      toast.error("Failed to save defaults");
    }
  };

  const lastGeocodedRef = useRef<string>("");
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);

  const handleLocationBlur = async () => {
    const name = (form.getValues("defaultTransitName") ?? "").trim();
    if (!name || name === lastGeocodedRef.current) return;
    lastGeocodedRef.current = name;
    setGeocoding(true);
    setGeocodeError(null);
    try {
      const result = await geocode(name);
      if (result) {
        form.setValue("defaultTransitLat", result.lat, { shouldDirty: true });
        form.setValue("defaultTransitLng", result.lng, { shouldDirty: true });
      } else {
        setGeocodeError("Could not geocode — enter coordinates manually");
      }
    } catch {
      setGeocodeError("Geocode failed — enter coordinates manually");
    } finally {
      setGeocoding(false);
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {/* Practice Location Section (Phase 9 SET-05; UI-only rename, DB columns unchanged) */}
      <div className="mt-8">
        <h3 className="text-sm font-bold uppercase tracking-wider text-text-primary border-b-4 border-border-black pb-2 mb-4"
            style={{ fontFamily: 'var(--font-space-grotesk)' }}>
          PRACTICE LOCATION
        </h3>
        <p className="text-xs text-text-secondary font-medium mt-1 mb-4">
          Used as the default observation point for transits and dashboard cards.
        </p>
        <div className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="transit-setting-name" className="text-xs font-bold uppercase text-text-primary">
              Location Name
            </label>
            <input
              id="transit-setting-name"
              {...form.register("defaultTransitName")}
              onBlur={handleLocationBlur}
              placeholder="e.g. Atlanta, Georgia"
              className="border-4 border-border-black px-3 py-2 text-sm font-medium bg-background-primary outline-none w-full"
            />
            {geocoding && (
              <p className="text-xs text-text-secondary mt-1">Looking up coordinates...</p>
            )}
            {geocodeError && (
              <p className="text-xs text-red-600 mt-1">{geocodeError}</p>
            )}
          </div>
          <div className="flex gap-3">
            <div className="flex-1 space-y-1">
              <label htmlFor="transit-setting-lat" className="text-xs font-bold uppercase text-text-primary">
                Latitude
              </label>
              <input
                id="transit-setting-lat"
                type="number"
                step="any"
                {...form.register("defaultTransitLat", { valueAsNumber: true })}
                placeholder="e.g. 51.5074"
                className="border-4 border-border-black px-3 py-2 text-sm font-medium bg-background-primary outline-none w-full"
              />
            </div>
            <div className="flex-1 space-y-1">
              <label htmlFor="transit-setting-lng" className="text-xs font-bold uppercase text-text-primary">
                Longitude
              </label>
              <input
                id="transit-setting-lng"
                type="number"
                step="any"
                {...form.register("defaultTransitLng", { valueAsNumber: true })}
                placeholder="e.g. -0.1278"
                className="border-4 border-border-black px-3 py-2 text-sm font-medium bg-background-primary outline-none w-full"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Dashboard Defaults Section (Phase 9 SET-04) */}
      <div className="mt-8">
        <h3
          className="text-sm font-bold uppercase tracking-wider text-text-primary border-b-4 border-border-black pb-2 mb-4"
          style={{ fontFamily: 'var(--font-space-grotesk)' }}
        >
          DASHBOARD DEFAULTS
        </h3>
        <p className="text-xs text-text-secondary font-medium mt-1 mb-4">
          Defaults for the Now dashboard cards and editor macros (orb, animation, minor aspects).
        </p>
        <div className="space-y-3">
          {/* Default orb */}
          <div className="space-y-1">
            <label htmlFor="default-orb" className="text-xs font-bold uppercase text-text-primary">
              Default orb (degrees)
            </label>
            <input
              id="default-orb"
              type="number"
              step="0.25"
              min="0"
              max="10"
              {...form.register("defaultOrb", { valueAsNumber: true })}
              className="border-4 border-border-black px-3 py-2 text-sm font-medium bg-background-primary outline-none w-32"
            />
          </div>

          {/* Animation tick speed — UnitSegmented reuse from Phase 11 */}
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase text-text-primary block mb-1">
              Animation tick speed
            </span>
            <UnitSegmented
              value={form.watch("animationTickSpeed") ?? "1d"}
              onChange={(v) =>
                form.setValue("animationTickSpeed", v as "1h" | "1d" | "1w", { shouldDirty: true })
              }
            />
          </div>

          {/* Show minor aspects checkbox */}
          <div className="flex items-center gap-2">
            <input
              id="default-minor-aspects"
              type="checkbox"
              {...form.register("defaultMinorAspects")}
              className="w-4 h-4 border-2 border-border-black"
            />
            <label htmlFor="default-minor-aspects" className="text-xs font-bold uppercase text-text-primary">
              Show minor aspects by default
            </label>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={form.formState.isSubmitting}
        className="px-4 py-2 text-sm font-medium text-white bg-neutral-800 hover:bg-neutral-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors"
      >
        {form.formState.isSubmitting ? "Saving..." : "Save Defaults"}
      </button>
    </form>
  );
}
