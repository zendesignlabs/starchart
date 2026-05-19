"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2, Lock, ChevronDown, ExternalLink, Download, Unlink } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useIsMobile } from "@/hooks/use-mobile";

interface Report {
  id: string;
  title: string;
  status: string;
  reportType: string;
  locationName?: string | null;
  shareToken?: string | null;
  sharePasswordHash?: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  personId?: string;
  person?: { id: string; name: string } | null;
}

interface ReportTableProps {
  reports: Report[];
  personId?: string;
  showPerson?: boolean;
}

function formatDate(d: string | Date) {
  return new Date(d).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function ReportTable({
  reports: initialReports,
  personId,
  showPerson = false,
}: ReportTableProps) {
  const router = useRouter();
  const [reports, setReports] = useState<Report[]>(initialReports);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordReportId, setPasswordReportId] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);

  const handlePublish = async (id: string) => {
    const res = await fetch(`/api/reports/${id}/publish`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setReports((prev) =>
        prev.map((r) =>
          r.id === id
            ? { ...r, status: "PUBLISHED", shareToken: data.shareToken }
            : r
        )
      );
    }
  };

  const handleUnpublish = async (id: string) => {
    const res = await fetch(`/api/reports/${id}/unpublish`, { method: "POST" });
    if (res.ok) {
      setReports((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, status: "DRAFT", shareToken: null } : r
        )
      );
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordReportId) return;
    setPasswordSubmitting(true);
    try {
      await fetch(`/api/reports/${passwordReportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sharePassword: password }),
      });
      setPasswordModalOpen(false);
      setPassword("");
      setPasswordReportId(null);
    } finally {
      setPasswordSubmitting(false);
    }
  };

  const getShareUrl = (token: string) => {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/r/${token}`;
    }
    return `/r/${token}`;
  };

  const getPdfUrl = (token: string) => {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/api/r/${token}/pdf`;
    }
    return `/api/r/${token}/pdf`;
  };

  const toggleSelectAll = () => {
    if (selected.length === reports.length) {
      setSelected([]);
    } else {
      setSelected(reports.map((r) => r.id));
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
      await fetch(`/api/reports/${id}`, { method: "DELETE" });
    }
    setSelected([]);
    setDeleting(false);
    setReports((prev) => prev.filter((r) => !selected.includes(r.id)));
    router.refresh();
  };

  const colSpan = showPerson ? 9 : 8;
  const isMobile = useIsMobile();

  return (
    <>
      <div className="w-full border-4 border-border-black bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A]">
        {/* Batch action bar */}
        {selected.length > 0 && (
          <div className="p-4 bg-accent-pink border-b-4 border-border-black flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <span className="font-bold text-text-primary">
              {selected.length} report{selected.length > 1 ? "s" : ""} selected
            </span>
            <button
              onClick={handleDeleteSelected}
              disabled={deleting}
              className="px-4 py-2 bg-[#FF0000] text-white border-2 border-border-black font-bold hover:bg-accent-yellow hover:text-text-primary hover:translate-x-[2px] hover:translate-y-[2px] shadow-[3px_3px_0px_0px_#0A0A0A] hover:shadow-[1px_1px_0px_0px_#0A0A0A] transition-all flex items-center gap-2 disabled:opacity-50 text-xs sm:text-sm"
            >
              <Trash2 className="w-4 h-4" strokeWidth={2.5} />
              {deleting ? "DELETING..." : "DELETE"}
            </button>
          </div>
        )}

        {isMobile ? (
          /* Mobile card view */
          <div>
            {reports.length === 0 ? (
              <div className="py-8 text-center text-text-secondary">No reports yet</div>
            ) : (
              reports.map((report, index) => (
                <div
                  key={report.id}
                  className={`p-4 border-b-4 border-border-black last:border-b-0 ${
                    index % 2 === 0 ? "bg-background-secondary" : "bg-background-primary"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/admin/reports/${report.id}`}
                        className="font-bold text-text-primary hover:underline"
                      >
                        {report.title}
                      </Link>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={`inline-block px-2 py-0.5 border-2 border-border-black text-xs font-bold ${
                            report.status === "PUBLISHED"
                              ? "bg-accent-green text-text-primary"
                              : "bg-background-secondary text-text-secondary"
                          }`}
                        >
                          {report.status}
                        </span>
                        <span className="text-xs text-text-secondary capitalize">
                          {report.reportType.charAt(0) + report.reportType.slice(1).toLowerCase()}
                        </span>
                      </div>
                      {showPerson && report.person && (
                        <p className="text-sm text-text-secondary mt-0.5">{report.person.name}</p>
                      )}
                      <p className="text-xs text-text-secondary mt-0.5">
                        Updated {formatDate(report.updatedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <input
                        type="checkbox"
                        className="w-5 h-5 border-2 border-border-black cursor-pointer"
                        checked={selected.includes(report.id)}
                        onChange={() => toggleSelect(report.id)}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-3">
                    {report.status === "DRAFT" ? (
                      <button
                        data-testid="publish-button"
                        onClick={() => handlePublish(report.id)}
                        className="px-3 py-1.5 bg-background-primary border-2 border-border-black text-xs font-bold hover:bg-accent-yellow transition-colors"
                      >
                        Publish
                      </button>
                    ) : report.shareToken ? (
                      <>
                        <a
                          href={getShareUrl(report.shareToken)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-background-primary border-2 border-border-black text-xs font-bold hover:bg-accent-yellow transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          View Published
                        </a>
                        <details className="relative">
                          <summary className="list-none px-2 py-1.5 bg-background-primary border-2 border-border-black text-xs font-bold hover:bg-accent-yellow transition-colors cursor-pointer">
                            <ChevronDown className="w-4 h-4" />
                          </summary>
                          <div className="absolute right-0 z-50 mt-1 min-w-[180px] border-2 border-border-black bg-background-primary shadow-[3px_3px_0px_0px_#0A0A0A]">
                            <a href={getPdfUrl(report.shareToken)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-3 py-2 text-xs font-bold hover:bg-background-secondary">
                              <Download className="w-3.5 h-3.5" /> Download PDF
                            </a>
                            <button onClick={() => { setPasswordReportId(report.id); setPasswordModalOpen(true); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-bold hover:bg-background-secondary">
                              <Lock className="w-3.5 h-3.5" /> Password protection
                            </button>
                            <button onClick={() => handleUnpublish(report.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-bold text-[#CC0000] hover:bg-background-secondary">
                              <Unlink className="w-3.5 h-3.5" /> Unpublish
                            </button>
                          </div>
                        </details>
                      </>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          /* Desktop table view */
          <Table>
            <TableHeader className="bg-accent-blue border-b-4 border-border-black text-xs">
              <TableRow>
                <TableHead className="w-10">
                  <input
                    type="checkbox"
                    className="w-5 h-5 border-2 border-border-black cursor-pointer"
                    checked={reports.length > 0 && selected.length === reports.length}
                    onChange={toggleSelectAll}
                  />
                </TableHead>
                <TableHead className="text-text-primary font-bold">TITLE</TableHead>
                {showPerson && <TableHead className="text-text-primary font-bold">PERSON</TableHead>}
                <TableHead className="text-text-primary font-bold">STATUS</TableHead>
                <TableHead className="text-text-primary font-bold">TYPE</TableHead>
                <TableHead className="text-text-primary font-bold">CREATED</TableHead>
                <TableHead className="text-text-primary font-bold">UPDATED</TableHead>
                <TableHead className="text-text-primary font-bold">ACTIONS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reports.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={colSpan}
                    className="py-8 text-center text-text-secondary"
                  >
                    No reports yet
                  </TableCell>
                </TableRow>
              ) : (
                reports.map((report, index) => (
                  <TableRow
                    key={report.id}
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
                        checked={selected.includes(report.id)}
                        onChange={() => toggleSelect(report.id)}
                      />
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/admin/reports/${report.id}`}
                        className="font-bold text-text-primary hover:underline"
                      >
                        {report.title}
                      </Link>
                      {report.status === "PUBLISHED" && report.shareToken && (
                        <p className="mt-0.5 text-xs text-text-secondary">
                          {getShareUrl(report.shareToken)}
                        </p>
                      )}
                    </TableCell>
                    {showPerson && report.person && (
                      <TableCell className="text-text-secondary">
                        {report.person.name}
                      </TableCell>
                    )}
                    <TableCell>
                      <span
                        className={`inline-block px-2 py-1 border-2 border-border-black text-xs font-bold ${
                          report.status === "PUBLISHED"
                            ? "bg-accent-green text-text-primary"
                            : "bg-background-secondary text-text-secondary"
                        }`}
                      >
                        {report.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-text-secondary capitalize">
                      {report.reportType.charAt(0) + report.reportType.slice(1).toLowerCase()}
                    </TableCell>
                    <TableCell className="text-text-secondary">
                      {formatDate(report.createdAt)}
                    </TableCell>
                    <TableCell className="text-text-secondary">
                      {formatDate(report.updatedAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {report.status === "DRAFT" ? (
                          <button
                            data-testid="publish-button"
                            onClick={() => handlePublish(report.id)}
                            className="px-3 py-1 bg-background-primary border-2 border-border-black text-xs font-bold hover:bg-accent-yellow transition-colors"
                          >
                            Publish
                          </button>
                        ) : report.shareToken ? (
                          <>
                            <a
                              href={getShareUrl(report.shareToken)}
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
                              <div className="absolute right-0 z-50 mt-1 min-w-[180px] border-2 border-border-black bg-background-primary shadow-[3px_3px_0px_0px_#0A0A0A]">
                                <a href={getPdfUrl(report.shareToken)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-3 py-2 text-xs font-bold hover:bg-background-secondary">
                                  <Download className="w-3.5 h-3.5" /> Download PDF
                                </a>
                                <button onClick={() => { setPasswordReportId(report.id); setPasswordModalOpen(true); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-bold hover:bg-background-secondary">
                                  <Lock className="w-3.5 h-3.5" /> Password protection
                                </button>
                                <button onClick={() => handleUnpublish(report.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-bold text-[#CC0000] hover:bg-background-secondary">
                                  <Unlink className="w-3.5 h-3.5" /> Unpublish
                                </button>
                              </div>
                            </details>
                          </>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Password protect modal */}
      <Dialog open={passwordModalOpen} onOpenChange={setPasswordModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Password Protect Report</DialogTitle>
          </DialogHeader>
          <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="share-password">Share Password</Label>
              <Input
                id="share-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank to remove password"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPasswordModalOpen(false)}
                className="bg-background-primary border-2 border-border-black font-bold hover:bg-background-secondary"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={passwordSubmitting}
                className="bg-accent-yellow text-text-primary border-2 border-border-black font-bold shadow-[2px_2px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition-all"
              >
                {passwordSubmitting ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
