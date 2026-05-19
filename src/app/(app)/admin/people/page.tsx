import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";
import PersonTable from "@/components/people/PersonTable";
import NewPersonButton from "@/components/people/NewPersonButton";
import SFchtImportLink from "@/components/people/SFchtImportLink";
import { Users } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PeoplePage() {
  const { data: session } = await auth.getSession();
  if (!session) redirect("/login");
  const userId = session.user.id;

  const people = await prisma.person.findMany({
    where: { userId },
    include: { _count: { select: { reports: true } } },
    orderBy: { name: "asc" },
  });

  // Serialize dates for client component
  const serialized = people.map((p) => ({
    ...p,
    birthDatetime: p.birthDatetime.toISOString(),
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }));

  return (
    <div className="flex flex-col flex-1">
      {/* Page header */}
      <div className="flex items-center justify-between px-4 sm:px-8 py-4 sm:py-6 border-b-4 border-border-black bg-background-primary">
        <h1
          className="text-2xl font-bold text-text-primary"
          style={{ fontFamily: "var(--font-space-grotesk)" }}
        >
          People
        </h1>
        <NewPersonButton />
      </div>

      {/* Content */}
      <div className="flex flex-1 overflow-auto p-4 sm:p-8">
        {people.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-8">
            <div className="text-center border-2 border-border-black bg-background-secondary p-8 shadow-[4px_4px_0px_0px_#0A0A0A] max-w-sm">
              <Users className="w-12 h-12 mx-auto mb-4 text-text-secondary" strokeWidth={1.5} />
              <h2 className="text-lg font-bold text-text-primary mb-2">No people yet</h2>
              <p className="text-sm text-text-secondary mb-4">Add your first person to get started</p>
              <NewPersonButton />
              <p className="mt-3 text-xs text-text-secondary">
                or <SFchtImportLink />
              </p>
            </div>
          </div>
        ) : (
          <PersonTable initialPeople={serialized} />
        )}
      </div>
    </div>
  );
}
