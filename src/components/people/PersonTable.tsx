"use client";

import { useState } from "react";
import Link from "next/link";
import { useDebounce } from "use-debounce";
import { useEffect } from "react";
import { Trash2, Calculator } from "lucide-react";
import { formatInTimeZone } from "date-fns-tz";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import PersonSlideOver from "@/components/people/PersonSlideOver";
import SFchtImportButton from "@/components/people/SFchtImportButton";
import { useIsMobile } from "@/hooks/use-mobile";

interface PersonWithCount {
  id: string;
  name: string;
  birthDatetime: string | Date;
  birthPlace: string;
  birthLat: number;
  birthLng: number;
  birthTimezone: string;
  notes: string | null;
  createdAt: string | Date;
  _count: { reports: number };
}

interface PersonTableProps {
  initialPeople: PersonWithCount[];
}

function formatDate(d: string | Date, tz?: string) {
  return formatInTimeZone(new Date(d), tz || "UTC", "MMM d, yyyy");
}

function formatRelative(d: string | Date) {
  const date = new Date(d);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `${diffDays}d ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)}mo ago`;
  return `${Math.floor(diffDays / 365)}yr ago`;
}

export default function PersonTable({ initialPeople }: PersonTableProps) {
  const [people, setPeople] = useState<PersonWithCount[]>(initialPeople);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [editPerson, setEditPerson] = useState<PersonWithCount | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [calcProgress, setCalcProgress] = useState("");

  useEffect(() => {
    if (debouncedSearch.trim()) {
      fetch(`/api/people?search=${encodeURIComponent(debouncedSearch)}`)
        .then((r) => r.json())
        .then(setPeople)
        .catch(() => {});
    } else {
      setPeople(initialPeople);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const handleSuccess = () => {
    fetch("/api/people")
      .then((r) => r.json())
      .then(setPeople)
      .catch(() => {});
  };

  const toggleSelectAll = () => {
    if (selected.length === people.length) {
      setSelected([]);
    } else {
      setSelected(people.map((p) => p.id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleDeleteSelected = async () => {
    setDeleting(true);
    for (const id of selected) {
      await fetch(`/api/people/${id}`, { method: "DELETE" });
    }
    setSelected([]);
    setDeleting(false);
    handleSuccess();
  };

  const handleCalculateSelected = async () => {
    setCalculating(true);
    let done = 0;
    for (const id of selected) {
      setCalcProgress(`${done + 1}/${selected.length}`);
      await fetch(`/api/people/${id}/calculate-chart`, { method: "POST" });
      done++;
    }
    setCalcProgress("");
    setCalculating(false);
    setSelected([]);
    handleSuccess();
  };

  const isMobile = useIsMobile();

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Search + actions */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1 max-w-none sm:max-w-sm">
          <Input
            placeholder="Search by name or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-background-secondary border-2 border-border-black shadow-[2px_2px_0px_0px_#0A0A0A] focus:shadow-[4px_4px_0px_0px_#0A0A0A] transition-all"
          />
        </div>
        <div className="flex items-center gap-3">
          <SFchtImportButton onSuccess={handleSuccess} />
        </div>
      </div>

      {/* Table / Card list */}
      <div className="w-full border-4 border-border-black bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A]">
        {/* Batch action bar */}
        {selected.length > 0 && (
          <div className="p-4 bg-accent-pink border-b-4 border-border-black flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <span className="font-bold text-text-primary">
              {selected.length} client{selected.length > 1 ? "s" : ""} selected
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCalculateSelected}
                disabled={calculating || deleting}
                className="px-3 sm:px-4 py-2 bg-accent-blue text-text-primary border-2 border-border-black font-bold hover:translate-x-[2px] hover:translate-y-[2px] shadow-[3px_3px_0px_0px_#0A0A0A] hover:shadow-[1px_1px_0px_0px_#0A0A0A] transition-all flex items-center gap-2 disabled:opacity-50 text-xs sm:text-sm"
              >
                <Calculator className="w-4 h-4" strokeWidth={2.5} />
                {calculating ? `CALC ${calcProgress}` : "CALCULATE"}
              </button>
              <button
                onClick={handleDeleteSelected}
                disabled={deleting || calculating}
                className="px-3 sm:px-4 py-2 bg-[#FF0000] text-white border-2 border-border-black font-bold hover:bg-accent-yellow hover:text-text-primary hover:translate-x-[2px] hover:translate-y-[2px] shadow-[3px_3px_0px_0px_#0A0A0A] hover:shadow-[1px_1px_0px_0px_#0A0A0A] transition-all flex items-center gap-2 disabled:opacity-50 text-xs sm:text-sm"
              >
                <Trash2 className="w-4 h-4" strokeWidth={2.5} />
                {deleting ? "DELETING..." : "DELETE"}
              </button>
            </div>
          </div>
        )}

        {isMobile ? (
          /* Mobile card view */
          <div>
            {people.length === 0 ? (
              <div className="text-center text-text-secondary py-8">No people found</div>
            ) : (
              people.map((person, index) => (
                <div
                  key={person.id}
                  className={`p-4 border-b-4 border-border-black last:border-b-0 ${
                    index % 2 === 0 ? "bg-background-secondary" : "bg-background-primary"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/admin/people/${person.id}`}
                        className="text-text-primary font-bold hover:underline"
                      >
                        {person.name}
                      </Link>
                      <p className="text-sm text-text-secondary mt-0.5 truncate">
                        {person.birthPlace}
                      </p>
                      <p className="text-xs text-text-secondary mt-0.5">
                        {formatDate(person.birthDatetime, person.birthTimezone)} &middot; {person._count.reports} report{person._count.reports !== 1 ? "s" : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <input
                        type="checkbox"
                        className="w-5 h-5 border-2 border-border-black cursor-pointer"
                        checked={selected.includes(person.id)}
                        onChange={() => toggleSelect(person.id)}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setEditPerson(person)}
                        className="bg-background-primary border-2 border-border-black text-xs font-bold hover:bg-accent-yellow transition-colors"
                      >
                        Edit
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          /* Desktop table view */
          <Table>
            <TableHeader className="bg-accent-blue border-b-4 border-border-black">
              <TableRow>
                <TableHead className="w-10">
                  <input
                    type="checkbox"
                    className="w-5 h-5 border-2 border-border-black cursor-pointer"
                    checked={people.length > 0 && selected.length === people.length}
                    onChange={toggleSelectAll}
                  />
                </TableHead>
                <TableHead className="text-text-primary font-bold">NAME</TableHead>
                <TableHead className="text-text-primary font-bold">BIRTH DATE</TableHead>
                <TableHead className="text-text-primary font-bold">BIRTH PLACE</TableHead>
                <TableHead className="text-text-primary font-bold">REPORTS</TableHead>
                <TableHead className="text-text-primary font-bold">CREATED</TableHead>
                <TableHead className="text-text-primary font-bold">ACTIONS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {people.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-text-secondary py-8">
                    No people found
                  </TableCell>
                </TableRow>
              ) : (
                people.map((person, index) => (
                  <TableRow
                    key={person.id}
                    className={`hover:bg-accent-yellow transition-colors border-b-2 border-border-black last:border-b-0 cursor-pointer ${
                      index % 2 === 0
                        ? "bg-background-secondary"
                        : "bg-background-primary"
                    }`}
                  >
                    <TableCell>
                      <input
                        type="checkbox"
                        className="w-5 h-5 border-2 border-border-black cursor-pointer"
                        checked={selected.includes(person.id)}
                        onChange={() => toggleSelect(person.id)}
                      />
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/admin/people/${person.id}`}
                        className="text-text-primary font-bold hover:underline"
                      >
                        {person.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-text-secondary">
                      {formatDate(person.birthDatetime, person.birthTimezone)}
                    </TableCell>
                    <TableCell className="text-text-secondary">
                      {person.birthPlace}
                    </TableCell>
                    <TableCell className="text-text-secondary">
                      {person._count.reports}
                    </TableCell>
                    <TableCell className="text-text-secondary">
                      {formatRelative(person.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setEditPerson(person)}
                        className="bg-background-primary border-2 border-border-black text-xs font-bold hover:bg-accent-yellow transition-colors"
                      >
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </div>

      {/* New Person slide-over */}
      <PersonSlideOver
        open={showNew}
        onOpenChange={setShowNew}
        onSuccess={() => {
          setShowNew(false);
          handleSuccess();
        }}
      />

      {/* Edit Person slide-over */}
      {editPerson && (
        <PersonSlideOver
          open={!!editPerson}
          onOpenChange={(open) => {
            if (!open) setEditPerson(null);
          }}
          person={editPerson}
          onSuccess={() => {
            setEditPerson(null);
            handleSuccess();
          }}
        />
      )}
    </div>
  );
}
