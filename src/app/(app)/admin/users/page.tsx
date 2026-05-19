"use client";

import { useEffect, useState } from "react";
import { ImpersonateButton } from "@/components/admin/ImpersonateButton";

interface User {
  id: string;
  name?: string | null;
  email?: string | null;
  role?: string;
  createdAt?: string;
}

interface UsersResponse {
  users?: User[];
  items?: User[];
  total?: number;
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const limit = 50;

  async function loadUsers(currentOffset: number) {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/users?limit=${limit}&offset=${currentOffset}`);
      if (!res.ok) throw new Error("Failed to fetch users");
      const data: UsersResponse = await res.json();
      const fetched = data.users ?? data.items ?? [];
      setUsers((prev) => (currentOffset === 0 ? fetched : [...prev, ...fetched]));
      setTotal(data.total ?? fetched.length);
    } catch (err) {
      setError("Failed to load users");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleLoadMore() {
    const nextOffset = offset + limit;
    setOffset(nextOffset);
    loadUsers(nextOffset);
  }

  return (
    <div className="flex flex-col">
      {/* Page header */}
      <div className="border-b-4 border-border-black bg-background-secondary p-4 sm:p-6">
        <h1 className="text-2xl font-bold text-text-primary">User Management</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Manage practitioners and impersonate for support
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4 sm:p-8">
        {error && (
          <div className="mb-4 p-4 border-2 border-red-500 bg-red-50 text-red-700 font-bold">
            {error}
          </div>
        )}

        {loading && users.length === 0 ? (
          <div className="text-text-secondary">Loading users...</div>
        ) : (
          <div className="border-2 border-border-black overflow-hidden shadow-[4px_4px_0px_0px_#0A0A0A]">
            <table className="w-full">
              <thead>
                <tr className="border-b-2 border-border-black bg-background-secondary">
                  <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Name</th>
                  <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Email</th>
                  <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Role</th>
                  <th className="text-left px-4 py-3 text-sm font-bold text-text-primary">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr
                    key={user.id}
                    className="border-b border-border-black/20 hover:bg-accent-yellow/20 transition-colors"
                  >
                    <td className="px-4 py-3 text-sm font-bold text-text-primary">
                      {user.name || "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-text-secondary">
                      {user.email || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-1 text-xs font-bold border-2 border-border-black ${
                          user.role === "admin"
                            ? "bg-accent-yellow text-text-primary"
                            : "bg-background-primary text-text-secondary"
                        }`}
                      >
                        {user.role ?? "user"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {user.role !== "admin" && (
                        <ImpersonateButton
                          userId={user.id}
                          userName={user.name || user.email || "Unknown"}
                        />
                      )}
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-text-secondary">
                      No users found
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
