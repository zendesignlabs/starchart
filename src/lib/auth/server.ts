import { createNeonAuth } from '@neondatabase/auth/next/server';

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET!,
  },
});

export async function requireAdmin() {
  const { data: session } = await auth.getSession();
  if (!session) return null;
  const user = session.user as typeof session.user & { role?: string };
  if (user.role !== 'admin') return null;
  return session;
}
