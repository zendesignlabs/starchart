"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface SrYearInfo {
  id: string;
  returnYear: number;
  returnDatetime: string;
  locationLabel: string;
  locationLat: number;
  locationLng: number;
  chartData?: unknown;
}

export function formatSrDate(returnDatetime: string): string {
  const date = new Date(returnDatetime);
  if (Number.isNaN(date.getTime())) return returnDatetime;
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export function formatSrLabel(sr: SrYearInfo, personName?: string | null): string {
  const prefix = personName ? `${personName} Solar Return` : "Solar Return";
  return `${prefix} ${sr.returnYear} — ${sr.locationLabel}`;
}

export function formatSrOptionLabel(sr: SrYearInfo): string {
  return `${formatSrLabel(sr)} — ${formatSrDate(sr.returnDatetime)}`;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (sr: SrYearInfo) => void;
  srYears: SrYearInfo[];
}

export function SrYearPickerModal({ isOpen, onClose, onSelect, srYears }: Props) {
  const [selectedId, setSelectedId] = useState<string>(
    srYears[0]?.id ?? ""
  );

  useEffect(() => {
    setSelectedId(srYears[0]?.id ?? "");
  }, [srYears]);

  const handleConfirm = () => {
    const sr = srYears.find((s) => s.id === selectedId);
    if (sr) onSelect(sr);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-['Space_Grotesk'] font-bold uppercase">
            Select Solar Return
          </DialogTitle>
          <DialogDescription>
            Choose the exact Solar Return chart to insert. The year, location, and return date will be preserved in the inserted content.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sr-year">Solar Return</Label>
            <Select value={selectedId} onValueChange={setSelectedId}>
              <SelectTrigger id="sr-year">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {srYears.map((sr) => (
                  <SelectItem key={sr.id} value={sr.id}>
                    {formatSrOptionLabel(sr)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="border-4 border-border-black bg-background-primary text-text-primary"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            className="bg-accent-yellow text-text-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all"
          >
            Insert
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
