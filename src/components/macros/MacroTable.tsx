"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDebounce } from "use-debounce";
import { Trash2 } from "lucide-react";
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

interface SerializedMacro {
  id: string;
  title: string;
  category: string;
  triggerKey: string;
  layout: string;
  contentJson: unknown;
  images: unknown;
  tags: unknown;
  createdAt: string;
  updatedAt: string;
}

interface MacroTableProps {
  initialMacros: SerializedMacro[];
}

function formatDate(d: string) {
  const date = new Date(d);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function MacroTable({ initialMacros }: MacroTableProps) {
  const router = useRouter();
  const [macros, setMacros] = useState<SerializedMacro[]>(initialMacros);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [selected, setSelected] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (debouncedSearch.trim()) {
      const q = debouncedSearch.toLowerCase();
      setMacros(
        initialMacros.filter(
          (m) =>
            m.title.toLowerCase().includes(q) ||
            m.triggerKey.toLowerCase().includes(q)
        )
      );
    } else {
      setMacros(initialMacros);
    }
  }, [debouncedSearch, initialMacros]);

  const handleSuccess = () => {
    router.refresh();
  };

  const toggleSelectAll = () => {
    if (selected.length === macros.length) {
      setSelected([]);
    } else {
      setSelected(macros.map((m) => m.id));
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
      await fetch(`/api/macros/${id}`, { method: "DELETE" });
    }
    setSelected([]);
    setDeleting(false);
    handleSuccess();
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Search + actions */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Input
            placeholder="Search by title or trigger key..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-background-secondary border-2 border-border-black shadow-[2px_2px_0px_0px_#0A0A0A] focus:shadow-[4px_4px_0px_0px_#0A0A0A] transition-all"
          />
        </div>
      </div>

      {/* Table */}
      <div className="w-full border-4 border-border-black bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A]">
        {/* Batch action bar */}
        {selected.length > 0 && (
          <div className="p-4 bg-accent-pink border-b-4 border-border-black flex items-center justify-between">
            <span className="font-bold text-text-primary">
              {selected.length} Library entr{selected.length > 1 ? "ies" : "y"} selected
            </span>
            <button
              onClick={handleDeleteSelected}
              disabled={deleting}
              className="px-4 py-2 bg-[#FF0000] text-white border-2 border-border-black font-bold hover:bg-accent-yellow hover:text-text-primary hover:translate-x-[2px] hover:translate-y-[2px] shadow-[3px_3px_0px_0px_#0A0A0A] hover:shadow-[1px_1px_0px_0px_#0A0A0A] transition-all flex items-center gap-2 disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" strokeWidth={2.5} />
              {deleting ? "DELETING..." : "DELETE SELECTED"}
            </button>
          </div>
        )}

        <Table>
          <TableHeader className="bg-accent-blue border-b-4 border-border-black">
            <TableRow>
              <TableHead className="w-10">
                <input
                  type="checkbox"
                  className="w-5 h-5 border-2 border-border-black cursor-pointer"
                  checked={macros.length > 0 && selected.length === macros.length}
                  onChange={toggleSelectAll}
                />
              </TableHead>
              <TableHead className="text-text-primary font-bold">TITLE</TableHead>
              <TableHead className="text-text-primary font-bold">CATEGORY</TableHead>
              <TableHead className="text-text-primary font-bold">TRIGGER KEY</TableHead>
              <TableHead className="text-text-primary font-bold">LAYOUT</TableHead>
              <TableHead className="text-text-primary font-bold">LAST UPDATED</TableHead>
              <TableHead className="text-text-primary font-bold">ACTIONS</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {macros.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-text-secondary py-8">
                  Nothing in your Library matches
                </TableCell>
              </TableRow>
            ) : (
              macros.map((macro, index) => (
                <TableRow
                  key={macro.id}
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
                      checked={selected.includes(macro.id)}
                      onChange={() => toggleSelect(macro.id)}
                    />
                  </TableCell>
                  <TableCell className="text-text-primary font-bold">
                    {macro.title}
                  </TableCell>
                  <TableCell className="text-text-secondary">
                    {macro.category}
                  </TableCell>
                  <TableCell className="text-text-primary font-mono">
                    {macro.triggerKey}
                  </TableCell>
                  <TableCell className="text-text-secondary">
                    {macro.layout === "TWO_COLUMN" ? "Two Column" : "Single"}
                  </TableCell>
                  <TableCell className="text-text-secondary">
                    {formatDate(macro.updatedAt)}
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/admin/macros/${macro.id}`}
                      className="text-text-primary font-bold underline"
                    >
                      Edit
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
