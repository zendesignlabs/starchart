import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";

export async function PATCH() {
  const { data: session } = await auth.getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Email/password changes are managed by Neon Auth directly
  return NextResponse.json(
    { error: "Account changes are managed through the auth provider" },
    { status: 501 },
  );
}
