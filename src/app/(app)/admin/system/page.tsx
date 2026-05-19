"use client";

import { useEffect, useState } from "react";

interface SystemConfig {
  signups_enabled?: string;
  maintenance_mode?: string;
  [key: string]: string | undefined;
}

interface ToggleRowProps {
  label: string;
  description: string;
  configKey: string;
  value: boolean;
  onChange: (key: string, value: boolean) => void;
  saving: boolean;
}

function ToggleRow({ label, description, configKey, value, onChange, saving }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between p-4 border-2 border-border-black bg-background-primary shadow-[2px_2px_0px_0px_#0A0A0A]">
      <div>
        <p className="font-bold text-text-primary">{label}</p>
        <p className="text-sm text-text-secondary">{description}</p>
      </div>
      <button
        onClick={() => onChange(configKey, !value)}
        disabled={saving}
        className={`relative w-14 h-8 border-3 border-border-black transition-colors ${
          value ? "bg-accent-yellow" : "bg-background-secondary"
        } ${saving ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
        aria-pressed={value}
        aria-label={label}
      >
        <span
          className={`absolute top-1 left-1 w-5 h-5 bg-border-black transition-all duration-200 ${
            value ? "translate-x-6" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}

export default function SystemPage() {
  const [config, setConfig] = useState<SystemConfig>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadConfig() {
      try {
        const res = await fetch("/api/admin/system-config");
        if (!res.ok) throw new Error("Failed to fetch config");
        const data: SystemConfig = await res.json();
        setConfig(data);
      } catch (err) {
        setError("Failed to load system configuration");
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadConfig();
  }, []);

  async function handleToggle(key: string, newValue: boolean) {
    setSavingKey(key);
    const stringValue = newValue ? "true" : "false";
    // Optimistic update
    setConfig((prev) => ({ ...prev, [key]: stringValue }));
    try {
      const res = await fetch("/api/admin/system-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: stringValue }),
      });
      if (!res.ok) {
        // Revert on failure
        setConfig((prev) => ({ ...prev, [key]: newValue ? "false" : "true" }));
        setError("Failed to save configuration");
      }
    } catch (err) {
      // Revert on failure
      setConfig((prev) => ({ ...prev, [key]: newValue ? "false" : "true" }));
      setError("Failed to save configuration");
      console.error(err);
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="flex flex-col">
      {/* Page header */}
      <div className="border-b-4 border-border-black bg-background-secondary p-4 sm:p-6">
        <h1 className="text-2xl font-bold text-text-primary">System Settings</h1>
        <p className="mt-1 text-sm text-text-secondary">App-wide configuration</p>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4 sm:p-8">
        {error && (
          <div className="mb-4 p-4 border-2 border-red-500 bg-red-50 text-red-700 font-bold">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-text-secondary">Loading configuration...</div>
        ) : (
          <div className="max-w-lg space-y-4">
            <ToggleRow
              label="Allow new signups"
              description="When enabled, users can sign up for a new account"
              configKey="signups_enabled"
              value={config.signups_enabled === "true"}
              onChange={handleToggle}
              saving={savingKey === "signups_enabled"}
            />
            <ToggleRow
              label="Maintenance mode"
              description="When enabled, the app displays a maintenance message to users"
              configKey="maintenance_mode"
              value={config.maintenance_mode === "true"}
              onChange={handleToggle}
              saving={savingKey === "maintenance_mode"}
            />
          </div>
        )}
      </div>
    </div>
  );
}
