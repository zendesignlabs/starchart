"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const GhostPublishingSchema = z.object({
  ghostUrl: z.string().url("Enter your Ghost site URL").or(z.literal("")),
  ghostAdminApiKey: z.string().optional(),
});

type GhostPublishingFormValues = z.infer<typeof GhostPublishingSchema>;

interface PractitionerProfile {
  ghostUrl?: string | null;
  ghostAdminApiKeyConfigured?: boolean;
}

interface GhostPublishingFormProps {
  initialProfile: PractitionerProfile | null;
}

export default function GhostPublishingForm({ initialProfile }: GhostPublishingFormProps) {
  const form = useForm<GhostPublishingFormValues>({
    resolver: zodResolver(GhostPublishingSchema),
    defaultValues: {
      ghostUrl: initialProfile?.ghostUrl ?? "",
      ghostAdminApiKey: "",
    },
  });

  const onSubmit = async (values: GhostPublishingFormValues) => {
    const payload: Record<string, unknown> = {
      ghostUrl: values.ghostUrl,
    };
    if (values.ghostAdminApiKey?.trim()) {
      payload.ghostAdminApiKey = values.ghostAdminApiKey.trim();
    }

    try {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        form.reset({ ghostUrl: values.ghostUrl, ghostAdminApiKey: "" });
        toast.success("Ghost publishing settings saved");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error ?? "Failed to save Ghost settings");
      }
    } catch {
      toast.error("Failed to save Ghost settings");
    }
  };

  const handleDisconnect = async () => {
    if (!window.confirm("Disconnect Ghost publishing for this account? Existing Ghost drafts/posts will not be deleted.")) return;
    try {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ghostDisconnect: true }),
      });
      if (res.ok) {
        form.reset({ ghostUrl: "", ghostAdminApiKey: "" });
        toast.success("Ghost disconnected");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error ?? "Failed to disconnect Ghost");
      }
    } catch {
      toast.error("Failed to disconnect Ghost");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-neutral-900 mb-1">Ghost publishing</h2>
        <p className="text-sm text-neutral-500">
          Connect your own Ghost site. Starchart will only send drafts; publishing happens in Ghost.
          {" "}
          <a href="/help/ghost-publishing" target="_blank" rel="noopener noreferrer" className="font-semibold text-neutral-800 underline underline-offset-2 hover:text-neutral-600">
            How Ghost publishing works
          </a>
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="ghostUrl">Ghost Site URL</Label>
          <Input
            id="ghostUrl"
            {...form.register("ghostUrl")}
            placeholder="https://your-site.ghost.io"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ghostAdminApiKey">Admin API Key</Label>
          <Input
            id="ghostAdminApiKey"
            type="password"
            autoComplete="off"
            {...form.register("ghostAdminApiKey")}
            placeholder={initialProfile?.ghostAdminApiKeyConfigured ? "Saved — enter a new key to replace" : "key_id:hex_secret"}
          />
          <p className="text-xs text-neutral-500">
            Create this in Ghost under Settings → Integrations → Custom integration.
            {initialProfile?.ghostAdminApiKeyConfigured ? " A key is currently saved for this account." : ""}
            {" "}
            <a href="/help/ghost-publishing#connect-your-ghost-site" target="_blank" rel="noopener noreferrer" className="font-semibold text-neutral-700 underline underline-offset-2 hover:text-neutral-500">
              Setup help
            </a>
          </p>
        </div>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={form.formState.isSubmitting}
            className="px-4 py-2 text-sm font-medium text-white bg-neutral-800 hover:bg-neutral-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors"
          >
            {form.formState.isSubmitting ? "Saving..." : "Save Ghost Settings"}
          </button>
          {(initialProfile?.ghostUrl || initialProfile?.ghostAdminApiKeyConfigured) && (
            <button
              type="button"
              onClick={handleDisconnect}
              className="px-4 py-2 text-sm font-medium border-2 border-neutral-800 text-neutral-800 hover:bg-neutral-800 hover:text-white rounded-md transition-colors"
            >
              Disconnect
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
