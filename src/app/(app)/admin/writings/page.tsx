import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";
import WritingTable from "@/components/writings/WritingTable";
import NewWritingButton from "@/components/writings/NewWritingButton";
import { Edit } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function WritingsPage() {
  const { data: session } = await auth.getSession();
  if (!session) redirect("/login");
  const userId = session.user.id;

  const writings = await prisma.writing.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });
  const serialized = writings.map((w) => ({
    ...w,
    createdAt: w.createdAt.toISOString(),
    updatedAt: w.updatedAt.toISOString(),
  }));

  return (
    <div className="flex flex-col flex-1">
      <div className="flex items-center justify-between px-4 sm:px-8 py-4 sm:py-6 border-b-4 border-border-black bg-background-primary">
        <h1
          className="text-2xl font-bold text-text-primary"
          style={{ fontFamily: "var(--font-space-grotesk)" }}
        >
          Writings
        </h1>
        <NewWritingButton />
      </div>
      <div className="flex flex-1 overflow-auto p-4 sm:p-8">
        {writings.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-8">
            <div className="text-center border-2 border-border-black bg-background-secondary p-8 shadow-[4px_4px_0px_0px_#0A0A0A] max-w-sm">
              <Edit className="w-12 h-12 mx-auto mb-4 text-text-secondary" strokeWidth={1.5} />
              <h2 className="text-lg font-bold text-text-primary mb-2">No writings yet</h2>
              <p className="text-sm text-text-secondary mb-4">Add your first writing to get started</p>
              <NewWritingButton />
            </div>
          </div>
        ) : (
          <WritingTable writings={serialized} />
        )}
      </div>
    </div>
  );
}
