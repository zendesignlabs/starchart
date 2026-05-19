import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import PersonDetailClient from "./PersonDetailClient";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function PersonDetailPage({ params }: PageProps) {
  const { id } = await params;
  const { data: session } = await auth.getSession();
  if (!session) redirect("/login");

  const person = await prisma.person.findUnique({
    where: { id, userId: session.user.id },
    include: { reports: { orderBy: { updatedAt: "desc" } } },
  });

  if (!person) notFound();

  // Serialize dates
  const serialized = {
    ...person,
    birthDatetime: person.birthDatetime.toISOString(),
    createdAt: person.createdAt.toISOString(),
    updatedAt: person.updatedAt.toISOString(),
    reports: person.reports.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    })),
  };

  return <PersonDetailClient person={serialized} />;
}
