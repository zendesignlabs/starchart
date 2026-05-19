"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2, ChevronDown, ExternalLink, Download, Unlink } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface SerializedWriting {
  id: string;
  title: string;
  status: string;
  shareToken: string | null;
  createdAt: string;
  updatedAt: string;
}

interface WritingTableProps {
  writings: SerializedWriting[];
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getShareUrl(token: string) {
  if (typeof window !== "undefined") {
    return `${window.location.origin}/w/${token}`;
  }
  return `/w/${token}`;
}

function getPdfUrl(token: string) {
  if (typeof window !== "undefined") {
    return `${window.location.origin}/api/w/${token}/pdf`;
  }
  return `/api/w/${token}/pdf`;
}

export default function WritingTable({ writings: initialWritings }: WritingTableProps) {
  const router = useRouter();
  const [writings, setWritings] = useState<SerializedWriting[]>(initialWritings);
  const [selected, setSelected] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const toggleSelectAll = () => {
    if (selected.length === writings.length) {
      setSelected([]);
    } else {
      setSelected(writings.map((w) => w.id));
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
      await fetch(`/api/writings/${id}`, { method: "DELETE" });
    }
    setWritings((prev) => prev.filter((w) => !selected.includes(w.id)));
    setSelected([]);
    setDeleting(false);
    router.refresh();
  };

  const handleDeleteConfirm = async () => {
    if (!deletingId) return;
    await fetch(`/api/writings/${deletingId}`, { method: "DELETE" });
    setWritings((prev) => prev.filter((w) => w.id !== deletingId));
    setDeletingId(null);
    router.refresh();
  };

  const handlePublish = async (id: string) => {
    const res = await fetch(`/api/writings/${id}/publish`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setWritings((prev) =>
        prev.map((w) =>
          w.id === id ? { ...w, status: "PUBLISHED", shareToken: data.shareToken } : w
        )
      );
    }
  };

  const handleUnpublish = async (id: string) => {
    const res = await fetch(`/api/writings/${id}/unpublish`, { method: "POST" });
    if (res.ok) {
      setWritings((prev) =>
        prev.map((w) =>
          w.id === id ? { ...w, status: "DRAFT", shareToken: null } : w
        )
      );
    }
  };

  return (
    <>
      <div className="w-full border-4 border-border-black bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A]">
        {/* Batch action bar */}
        {selected.length > 0 && (
          <div className="p-4 bg-accent-pink border-b-4 border-border-black flex items-center justify-between">
            <span className="font-bold text-text-primary">
              {selected.length} writing{selected.length > 1 ? "s" : ""} selected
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
          <TableHeader className="bg-accent-blue border-b-4 border-border-black text-xs">
            <TableRow>
              <TableHead className="w-10">
                <input
                  type="checkbox"
                  className="w-5 h-5 border-2 border-border-black cursor-pointer"
                  checked={writings.length > 0 && selected.length === writings.length}
                  onChange={toggleSelectAll}
                />
              </TableHead>
              <TableHead className="text-text-primary font-bold">TITLE</TableHead>
              <TableHead className="text-text-primary font-bold">STATUS</TableHead>
              <TableHead className="text-text-primary font-bold">CREATED</TableHead>
              <TableHead className="text-text-primary font-bold">UPDATED</TableHead>
              <TableHead className="text-text-primary font-bold">ACTIONS</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {writings.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-16 text-center">
                  <p
                    className="text-lg font-bold text-text-primary mb-2"
                    style={{ fontFamily: "var(--font-space-grotesk)" }}
                  >
                    No writings yet
                  </p>
                  <p className="text-sm text-text-secondary font-medium">
                    Create your first writing to compose multi-chart documents.
                  </p>
                </TableCell>
              </TableRow>
            ) : (
              writings.map((writing, index) => (
                <TableRow
                  key={writing.id}
                  className={`hover:bg-accent-yellow transition-colors border-b-2 border-border-black last:border-b-0 text-sm ${
                    index % 2 === 0
                      ? "bg-background-secondary"
                      : "bg-background-primary"
                  }`}
                >
                  <TableCell>
                    <input
                      type="checkbox"
                      className="w-5 h-5 border-2 border-border-black cursor-pointer"
                      checked={selected.includes(writing.id)}
                      onChange={() => toggleSelect(writing.id)}
                    />
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/admin/writings/${writing.id}`}
                      className="font-bold text-text-primary hover:underline"
                    >
                      {writing.title}
                    </Link>
                    {writing.status === "PUBLISHED" && writing.shareToken && (
                      <p className="mt-0.5 text-xs text-text-secondary">
                        {getShareUrl(writing.shareToken)}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    <span
                      className={`inline-block px-2 py-1 border-2 border-border-black text-xs font-bold ${
                        writing.status === "PUBLISHED"
                          ? "bg-accent-green text-text-primary"
                          : "bg-background-secondary text-text-secondary"
                      }`}
                    >
                      {writing.status}
                    </span>
                  </TableCell>
                  <TableCell className="text-text-secondary">
                    {formatDate(writing.createdAt)}
                  </TableCell>
                  <TableCell className="text-text-secondary">
                    {formatDate(writing.updatedAt)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {writing.status === "DRAFT" ? (
                        <button
                          data-testid="publish-button"
                          onClick={() => handlePublish(writing.id)}
                          className="px-3 py-1 bg-background-primary border-2 border-border-black text-xs font-bold hover:bg-accent-yellow transition-colors"
                        >
                          Publish
                        </button>
                      ) : writing.shareToken ? (
                        <>
                          <a
                            href={getShareUrl(writing.shareToken)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1 bg-background-primary border-2 border-border-black text-xs font-bold hover:bg-accent-yellow transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            View Published
                          </a>
                          <details className="relative">
                            <summary className="list-none px-2 py-1 bg-background-primary border-2 border-border-black text-xs font-bold hover:bg-accent-yellow transition-colors cursor-pointer">
                              <ChevronDown className="w-4 h-4" />
                            </summary>
                            <div className="absolute right-0 z-50 mt-1 min-w-[170px] border-2 border-border-black bg-background-primary shadow-[3px_3px_0px_0px_#0A0A0A]">
                              <a href={getPdfUrl(writing.shareToken)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-3 py-2 text-xs font-bold hover:bg-background-secondary">
                                <Download className="w-3.5 h-3.5" /> Download PDF
                              </a>
                              <button onClick={() => handleUnpublish(writing.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-bold text-[#CC0000] hover:bg-background-secondary">
                                <Unlink className="w-3.5 h-3.5" /> Unpublish
                              </button>
                            </div>
                          </details>
                        </>
                      ) : null}
                      <button
                        aria-label="Delete writing"
                        onClick={() => setDeletingId(writing.id)}
                        className="p-1.5 border-2 border-transparent hover:border-border-black hover:bg-background-primary transition-colors"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={2} />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Per-row delete confirmation */}
      <AlertDialog open={!!deletingId} onOpenChange={(open) => !open && setDeletingId(null)}>
        <AlertDialogContent
          className="bg-background-primary border-4 border-border-black shadow-[6px_6px_0px_0px_#0A0A0A] rounded-none max-w-sm"
          aria-labelledby="delete-dialog-title"
          aria-describedby="delete-dialog-desc"
        >
          <AlertDialogHeader>
            <AlertDialogTitle
              id="delete-dialog-title"
              className="text-lg font-bold text-text-primary"
              style={{ fontFamily: "var(--font-space-grotesk)" }}
            >
              Delete writing
            </AlertDialogTitle>
            <AlertDialogDescription
              id="delete-dialog-desc"
              className="text-sm font-medium text-text-secondary"
            >
              This will permanently remove this writing. Continue?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-3 mt-4">
            <AlertDialogCancel className="px-4 py-2 text-sm font-bold bg-background-primary text-text-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all rounded-none">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="px-4 py-2 text-sm font-bold bg-[#FF0000] text-white border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all rounded-none"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
