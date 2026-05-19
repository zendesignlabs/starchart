"use client";

import { useEffect, useState } from "react";

interface ActivityLogEntry {
  id: string;
  actorId: string;
  action: string;
  targetId?: string | null;
  reason?: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

interface ActivityResponse {
  logs: ActivityLogEntry[];
  total: number;
  limit: number;
  offset: number;
}

const ACTION_COLORS: Record<string, string> = {
  impersonate_start: "bg-red-100 text-red-700 border-red-300",
  impersonate_stop: "bg-orange-100 text-orange-700 border-orange-300",
  invite_approved: "bg-green-100 text-green-700 border-green-300",
  system_config_updated: "bg-blue-100 text-blue-700 border-blue-300",
};

function ActionBadge({ action }: { action: string }) {
  const colorClass = ACTION_COLORS[action] ?? "bg-background-secondary text-text-secondary border-border-black/30";
  return (
    <span className={`inline-block px-2 py-1 text-xs font-bold border ${colorClass}`}>
      {action}
    </span>
  );
}

export default function ActivityPage() {
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const limit = 50;

  async function loadLogs(currentOffset: number) {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/activity?limit=${limit}&offset=${currentOffset}`);
      if (!res.ok) throw new Error("Failed to fetch activity");
      const data: ActivityResponse = await res.json();
      setLogs((prev) => (currentOffset === 0 ? data.logs : [...prev, ...data.logs]));
      setTotal(data.total);
    } catch (err) {
      setError("Failed to load activity log");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLogs(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleLoadMore() {
    const nextOffset = offset + limit;
    setOffset(nextOffset);
    loadLogs(nextOffset);
  }

  return (
    <div className="flex flex-col">
      {/* Page header */}
      <div className="border-b-4 border-border-black bg-background-secondary p-4 sm:p-6">
        <h1 className="text-2xl font-bold text-text-primary">Activity Log</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Recent admin actions and audit trail
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4 sm:p-8">
        {error && (
          <div className="mb-4 p-4 border-2 border-red-500 bg-red-50 text-red-700 font-bold">
            {error}
          </div>
        )}

        {loading && logs.length === 0 ? (
          <div className="text-text-secondary">Loading activity...</div>
        ) : (
          <div className="border-2 border-border-black overflow-hidden shadow-[4px_4px_0px_0px_#0A0A0A]">
            <table className="w-full">
              <thead>
                <tr className="border-b-2 border-border-black bg-background-secondary">
                  <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Timestamp</th>
                  <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Actor</th>
                  <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Action</th>
                  <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Target</th>
                  <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Reason</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    className="border-b border-border-black/20 hover:bg-accent-yellow/20 transition-colors"
                  >
                    <td className="px-4 py-3 text-xs text-text-secondary whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-text-secondary truncate max-w-[120px]">
                      {log.actorId}
                    </td>
                    <td className="px-4 py-3">
                      <ActionBadge action={log.action} />
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-text-secondary truncate max-w-[120px]">
                      {log.targetId ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-text-secondary">
                      {log.reason ?? "—"}
                    </td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-text-secondary">
                      No activity recorded yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Load more */}
        {offset + limit < total && (
          <button
            onClick={handleLoadMore}
            disabled={loading}
            className="mt-4 px-4 py-2 border-2 border-border-black bg-background-primary hover:bg-accent-yellow font-bold text-sm transition-colors shadow-[2px_2px_0px_0px_#0A0A0A]"
          >
            {loading ? "Loading..." : "Load more"}
          </button>
        )}
      </div>
    </div>
  );
}
