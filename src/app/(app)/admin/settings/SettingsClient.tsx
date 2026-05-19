"use client";

import { useState, useRef } from "react";
import { Tabs } from "radix-ui";
import ProfileForm from "@/components/settings/ProfileForm";
import DefaultsForm from "@/components/settings/DefaultsForm";
import GhostPublishingForm from "@/components/settings/GhostPublishingForm";
import AccountForm from "@/components/settings/AccountForm";
import { authClient } from "@/lib/auth/client";
import { toast } from "sonner";
import MacroImportButton from "@/components/macros/MacroImportButton";

function WorkspaceImportButton() {
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    try {
      const text = await files[0].text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        toast.error("File is not valid JSON");
        return;
      }

      if (!parsed || typeof parsed !== "object") {
        toast.error("Invalid workspace export format");
        return;
      }

      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: text,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error((data as { error?: string }).error ?? "Import failed");
      } else {
        const r = await res.json();
        const parts = [];
        if (r.people?.created) parts.push(`${r.people.created} people`);
        if (r.reports?.created) parts.push(`${r.reports.created} reports`);
        if (r.writings?.created) parts.push(`${r.writings.created} writings`);
        if (r.macros?.created) parts.push(`${r.macros.created} macros`);
        if (r.profile?.updated) parts.push("profile");
        toast.success(`Imported: ${parts.join(", ") || "no new data"}`);
      }
    } catch {
      toast.error("Network error — please try again");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleFileChange}
      />
      <button
        disabled={isUploading}
        onClick={() => fileInputRef.current?.click()}
        className="inline-flex items-center px-3 py-1.5 text-sm font-medium text-white bg-neutral-800 hover:bg-neutral-700 disabled:opacity-50 transition-colors"
      >
        {isUploading ? "Importing..." : "Import"}
      </button>
    </>
  );
}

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
  // Phase 9 — Dashboard defaults (SET-04)
  defaultOrb: number | string | null; // Decimal serialized as string by Prisma 7
  animationTickSpeed: "1h" | "1d" | "1w" | null;
  defaultMinorAspects: boolean | null;
  dashboardPreferences: unknown | null; // Json column
  ghostUrl: string | null;
  ghostAdminApiKeyConfigured?: boolean;
  createdAt: string;
  updatedAt: string;
}

interface SettingsClientProps {
  initialProfile: PractitionerProfile | null;
}

export default function SettingsClient({ initialProfile }: SettingsClientProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteAccount = async () => {
    if (!window.confirm("This will permanently delete ALL your data including people, reports, writings, macros, and your profile. This cannot be undone.\n\nAre you sure?")) return;
    if (!window.confirm("FINAL WARNING: This action is irreversible. Type OK to proceed.")) return;

    setIsDeleting(true);
    try {
      const res = await fetch("/api/account", { method: "DELETE" });
      if (res.ok) {
        toast.success("Account deleted. Signing out...");
        await authClient.signOut();
        window.location.href = "/login";
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error ?? "Failed to delete account. Contact support.");
        setIsDeleting(false);
      }
    } catch {
      toast.error("Failed to delete account. Contact support.");
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
        <h1 className="text-lg font-semibold text-neutral-900">Settings</h1>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-y-auto px-6 py-6">
        <div className="max-w-2xl">
          <Tabs.Root defaultValue="profile">
            <Tabs.List className="flex gap-1 border-b border-neutral-200 mb-6">
              <Tabs.Trigger
                value="profile"
                className="px-4 py-2 text-sm font-medium text-neutral-500 border-b-2 border-transparent data-[state=active]:border-amber-400 data-[state=active]:text-neutral-900 hover:text-neutral-700 transition-colors"
              >
                Profile
              </Tabs.Trigger>
              <Tabs.Trigger
                value="defaults"
                className="px-4 py-2 text-sm font-medium text-neutral-500 border-b-2 border-transparent data-[state=active]:border-amber-400 data-[state=active]:text-neutral-900 hover:text-neutral-700 transition-colors"
              >
                Defaults
              </Tabs.Trigger>
              <Tabs.Trigger
                value="publishing"
                className="px-4 py-2 text-sm font-medium text-neutral-500 border-b-2 border-transparent data-[state=active]:border-amber-400 data-[state=active]:text-neutral-900 hover:text-neutral-700 transition-colors"
              >
                Publishing
              </Tabs.Trigger>
              <Tabs.Trigger
                value="account"
                className="px-4 py-2 text-sm font-medium text-neutral-500 border-b-2 border-transparent data-[state=active]:border-amber-400 data-[state=active]:text-neutral-900 hover:text-neutral-700 transition-colors"
              >
                Account
              </Tabs.Trigger>
            </Tabs.List>

            <Tabs.Content value="profile">
              <ProfileForm initialProfile={initialProfile} />
            </Tabs.Content>

            <Tabs.Content value="defaults">
              <DefaultsForm initialProfile={initialProfile} />
            </Tabs.Content>

            <Tabs.Content value="publishing">
              <GhostPublishingForm initialProfile={initialProfile} />
            </Tabs.Content>

            <Tabs.Content value="account">
              <AccountForm />

              {/* Data section */}
          <div className="mt-10 pt-6 border-t border-neutral-200">
            <h2 className="text-base font-semibold text-neutral-900 mb-1">
              Data
            </h2>
            <p className="text-sm text-neutral-500 mb-4">
              Export and import your data as JSON.
            </p>

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between py-2">
                <div>
                  <p className="text-sm font-medium text-neutral-900">People</p>
                  <p className="text-xs text-neutral-500">Client profiles and birth data</p>
                </div>
                <a
                  href="/api/export?type=people"
                  download
                  className="inline-flex items-center px-3 py-1.5 text-sm font-medium border-2 border-neutral-800 text-neutral-800 hover:bg-neutral-800 hover:text-white transition-colors"
                >
                  Export
                </a>
              </div>

              <div className="flex items-center justify-between py-2">
                <div>
                  <p className="text-sm font-medium text-neutral-900">Reports</p>
                  <p className="text-xs text-neutral-500">Astrology reports and interpretations</p>
                </div>
                <a
                  href="/api/export?type=reports"
                  download
                  className="inline-flex items-center px-3 py-1.5 text-sm font-medium border-2 border-neutral-800 text-neutral-800 hover:bg-neutral-800 hover:text-white transition-colors"
                >
                  Export
                </a>
              </div>

              <div className="flex items-center justify-between py-2">
                <div>
                  <p className="text-sm font-medium text-neutral-900">Writings</p>
                  <p className="text-xs text-neutral-500">Multi-chart writings and documents</p>
                </div>
                <a
                  href="/api/export?type=writings"
                  download
                  className="inline-flex items-center px-3 py-1.5 text-sm font-medium border-2 border-neutral-800 text-neutral-800 hover:bg-neutral-800 hover:text-white transition-colors"
                >
                  Export
                </a>
              </div>

              <div className="flex items-center justify-between py-2">
                <div>
                  <p className="text-sm font-medium text-neutral-900">Library</p>
                  <p className="text-xs text-neutral-500">Reusable interpretation blocks</p>
                </div>
                <a
                  href="/api/export?type=macros"
                  download
                  className="inline-flex items-center px-3 py-1.5 text-sm font-medium border-2 border-neutral-800 text-neutral-800 hover:bg-neutral-800 hover:text-white transition-colors"
                >
                  Export
                </a>
              </div>

              <div className="border-t border-neutral-200 pt-3 mt-1">
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-medium text-neutral-900">Full Export</p>
                    <p className="text-xs text-neutral-500">Everything in one file</p>
                  </div>
                  <a
                    href="/api/export"
                    download
                    className="inline-flex items-center px-3 py-1.5 text-sm font-medium text-white bg-neutral-800 hover:bg-neutral-700 transition-colors"
                  >
                    Export All
                  </a>
                </div>
              </div>
              <div className="border-t border-neutral-200 pt-3 mt-3">
                <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-3">Import</p>
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-medium text-neutral-900">Full Workspace</p>
                    <p className="text-xs text-neutral-500">Import from another Starchart workspace export</p>
                  </div>
                  <WorkspaceImportButton />
                </div>
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-medium text-neutral-900">Library Only</p>
                    <p className="text-xs text-neutral-500">Import your Library from a Starchart JSON export</p>
                  </div>
                  <MacroImportButton onSuccess={() => toast.success("Library imported")} />
                </div>
              </div>
            </div>
          </div>

          {/* Danger Zone */}
          <div className="mt-10 pt-6 border-t border-red-200">
            <h2 className="text-base font-semibold text-red-700 mb-1">
              Danger Zone
            </h2>
            <p className="text-sm text-neutral-500 mb-4">
              Permanently delete your account and all associated data. This action cannot be undone.
            </p>
            <button
              onClick={handleDeleteAccount}
              disabled={isDeleting}
              className="px-4 py-2 text-sm font-bold text-white bg-red-600 border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {isDeleting ? "Deleting..." : "Delete Account"}
            </button>
          </div>
          <div className="pb-[50vh]" />
            </Tabs.Content>
          </Tabs.Root>
        </div>
      </main>
    </div>
  );
}
