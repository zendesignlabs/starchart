"use client";

import { useRouter } from "next/navigation";
import MacroImportButton from "@/components/macros/MacroImportButton";

export default function MacroImportWrapper() {
  const router = useRouter();
  return <MacroImportButton onSuccess={() => router.refresh()} />;
}
