"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const ProfileSchema = z.object({
  name: z.string(),
  practiceName: z.string(),
  website: z.string(),
  signatureText: z.string(),
});

type ProfileFormValues = z.infer<typeof ProfileSchema>;

interface PractitionerProfile {
  id: string;
  name: string;
  practiceName: string;
  website: string;
  signatureText: string;
  defaultMapStyle: string;
  pdfPageSize: string;
  createdAt: string;
  updatedAt: string;
}

interface ProfileFormProps {
  initialProfile: PractitionerProfile | null;
}

export default function ProfileForm({ initialProfile }: ProfileFormProps) {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(ProfileSchema),
    defaultValues: {
      name: initialProfile?.name ?? "",
      practiceName: initialProfile?.practiceName ?? "",
      website: initialProfile?.website ?? "",
      signatureText: initialProfile?.signatureText ?? "",
    },
  });

  const onSubmit = async (values: ProfileFormValues) => {
    try {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (res.ok) {
        toast.success("Profile saved");
        // Notify sidebar to refresh the displayed name
        window.dispatchEvent(new Event("profile-updated"));
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error ?? "Failed to save profile");
      }
    } catch {
      toast.error("Failed to save profile");
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="name">Your Name</Label>
        <Input
          id="name"
          {...form.register("name")}
          placeholder="Jane Smith"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="practiceName">Practice Name</Label>
        <Input
          id="practiceName"
          {...form.register("practiceName")}
          placeholder="Starchart Astrology"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="website">Website</Label>
        <Input
          id="website"
          {...form.register("website")}
          placeholder="https://example.com"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="signatureText">Signature Text</Label>
        <Textarea
          id="signatureText"
          {...form.register("signatureText")}
          placeholder="Your closing signature for reports..."
          rows={4}
        />
      </div>

      <button
        type="submit"
        disabled={form.formState.isSubmitting}
        className="px-4 py-2 text-sm font-medium text-white bg-neutral-800 hover:bg-neutral-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors"
      >
        {form.formState.isSubmitting ? "Saving..." : "Save Profile"}
      </button>
    </form>
  );
}
