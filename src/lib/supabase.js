import "server-only"; // build error if a client component ever imports this file
import { createClient } from "@supabase/supabase-js";
import { requireEnv } from "./env";

// Shared options: this is a server, so never store a session or auto-refresh tokens.
const options = { auth: { persistSession: false, autoRefreshToken: false } };

let adminClient;

/**
 * Database client using the SECRET key (service_role). It bypasses row-level security,
 * so it must only be used here on the server, and every caller must check permissions
 * first (see permissions.js). RLS is still ON with no policies, so anyone holding only
 * the public/publishable key gets nothing.
 */
export function db() {
  if (!adminClient) {
    adminClient = createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SECRET_KEY"), options);
  }
  return adminClient;
}

/**
 * A fresh, throwaway client for checking a password. It uses the publishable key and is
 * never reused: signing in changes a client's internal state, and we must not let that
 * leak into the admin client above.
 */
export function authClient() {
  return createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_PUBLISHABLE_KEY"), options);
}
