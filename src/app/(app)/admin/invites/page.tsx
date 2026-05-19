"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface WaitlistEntry {
  id: string;
  email: string;
  createdAt: string;
}

interface InviteToken {
  id: string;
  email: string;
  token: string;
  expiresAt: string;
  usedAt?: string | null;
  createdAt: string;
}

interface GeneratedInvite {
  email: string;
  link: string;
}

export default function InvitesPage() {
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [invites, setInvites] = useState<InviteToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [generatedInvites, setGeneratedInvites] = useState<GeneratedInvite[]>([]);

  async function loadData() {
    setLoading(true);
    try {
      const [wRes, iRes] = await Promise.all([
        fetch("/api/admin/waitlist"),
        fetch("/api/admin/invites"),
      ]);
      if (wRes.ok) setWaitlist(await wRes.json());
      if (iRes.ok) setInvites(await iRes.json());
    } catch (err) {
      console.error("Failed to load data:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleApprove(entry: WaitlistEntry) {
    setApprovingId(entry.id);
    try {
      const res = await fetch("/api/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ waitlistEntryId: entry.id, email: entry.email }),
      });
      if (res.ok) {
        const invite = await res.json();
        const link = `${window.location.origin}/login?token=${invite.token}`;
        setGeneratedInvites((prev) => [...prev, { email: entry.email, link }]);
        // Reload to update both lists
        await loadData();
      }
    } catch (err) {
      console.error("Failed to approve:", err);
    } finally {
      setApprovingId(null);
    }
  }

  async function handleRevoke(inviteId: string) {
    setRevokingId(inviteId);
    try {
      const res = await fetch(`/api/invite/${inviteId}`, { method: "DELETE" });
      if (res.ok) {
        setInvites((prev) => prev.filter((i) => i.id !== inviteId));
      }
    } catch (err) {
      console.error("Failed to revoke:", err);
    } finally {
      setRevokingId(null);
    }
  }

  function getInviteStatus(invite: InviteToken): string {
    if (invite.usedAt) return "Used";
    if (new Date(invite.expiresAt) < new Date()) return "Expired";
    return "Pending";
  }

  async function handleCopyLink(link: string) {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // Fallback: select the text
    }
  }

  return (
    <div className="flex flex-col">
      {/* Page header */}
      <div className="border-b-4 border-border-black bg-background-secondary p-4 sm:p-6">
        <h1 className="text-2xl font-bold text-text-primary">Invite Management</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Approve waitlist entries and manage active invitations
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4 sm:p-8 space-y-8">
        {loading ? (
          <div className="text-text-secondary">Loading...</div>
        ) : (
          <>
            {/* Generated invite links */}
            {generatedInvites.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-lg font-bold text-text-primary">Generated Invite Links</h2>
                {generatedInvites.map((gen) => (
                  <div
                    key={gen.email}
                    className="flex items-center gap-2 p-3 border-2 border-border-black bg-accent-yellow/20"
                  >
                    <span className="text-sm font-bold text-text-primary flex-shrink-0">{gen.email}:</span>
                    <code className="text-xs text-text-secondary truncate flex-1">{gen.link}</code>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleCopyLink(gen.link)}
                      className="text-xs flex-shrink-0"
                    >
                      Copy
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {/* Pending Waitlist */}
            <div>
              <h2 className="text-lg font-bold text-text-primary mb-3">Pending Waitlist</h2>
              {waitlist.length === 0 ? (
                <p className="text-text-secondary text-sm">No waitlist entries.</p>
              ) : (
                <div className="border-2 border-border-black overflow-hidden shadow-[4px_4px_0px_0px_#0A0A0A]">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b-2 border-border-black bg-background-secondary">
                        <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Email</th>
                        <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Submitted</th>
                        <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {waitlist.map((entry) => (
                        <tr
                          key={entry.id}
                          className="border-b border-border-black/20 hover:bg-accent-yellow/20 transition-colors"
                        >
                          <td className="px-4 py-3 text-sm font-bold text-text-primary">{entry.email}</td>
                          <td className="px-4 py-3 text-sm text-text-secondary">
                            {new Date(entry.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3">
                            <Button
                              size="sm"
                              onClick={() => handleApprove(entry)}
                              disabled={approvingId === entry.id}
                              className="text-xs"
                            >
                              {approvingId === entry.id ? "Approving..." : "Approve"}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Active Invites */}
            <div>
              <h2 className="text-lg font-bold text-text-primary mb-3">Active Invites</h2>
              {invites.length === 0 ? (
                <p className="text-text-secondary text-sm">No invites sent yet.</p>
              ) : (
                <div className="border-2 border-border-black overflow-hidden shadow-[4px_4px_0px_0px_#0A0A0A]">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b-2 border-border-black bg-background-secondary">
                        <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Email</th>
                        <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Token</th>
                        <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Status</th>
                        <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Expires</th>
                        <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invites.map((invite) => {
                        const status = getInviteStatus(invite);
                        return (
                          <tr
                            key={invite.id}
                            className="border-b border-border-black/20 hover:bg-accent-yellow/20 transition-colors"
                          >
                            <td className="px-4 py-3 text-sm font-bold text-text-primary">{invite.email}</td>
                            <td className="px-4 py-3 text-xs text-text-secondary font-mono">
                              {invite.token.slice(0, 12)}...
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-block px-2 py-1 text-xs font-bold border-2 border-border-black ${
                                  status === "Pending"
                                    ? "bg-accent-yellow text-text-primary"
                                    : status === "Used"
                                    ? "bg-background-secondary text-text-secondary"
                                    : "bg-red-100 text-red-700"
                                }`}
                              >
                                {status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm text-text-secondary">
                              {new Date(invite.expiresAt).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-3">
                              {status === "Pending" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleRevoke(invite.id)}
                                  disabled={revokingId === invite.id}
                                  className="text-xs"
                                >
                                  {revokingId === invite.id ? "Revoking..." : "Revoke"}
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
