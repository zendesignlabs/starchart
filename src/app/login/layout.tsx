import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";

export default async function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session } = await auth.getSession();
  if (session) redirect("/now");

  return <>{children}</>;
}
