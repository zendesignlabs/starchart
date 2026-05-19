"use client";
import { createAuthClient } from '@neondatabase/auth';

export const authClient = createAuthClient(
  typeof window !== "undefined"
    ? `${window.location.origin}/api/auth`
    : "http://localhost:3000/api/auth",
);
