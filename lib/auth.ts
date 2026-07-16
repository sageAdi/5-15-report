import { getSupabaseAdmin } from "./supabase";
import { createSupabaseServerClient } from "./supabase-server";
import type { User } from "@/types";

export async function getOrCreateUser(
  providerAccountId: string,
  email: string,
  fullName: string
): Promise<User> {
  const supabase = getSupabaseAdmin();

  const { data: byProvider } = await supabase
    .from("users")
    .select("*")
    .eq("auth_provider_id", providerAccountId)
    .maybeSingle();

  if (byProvider) return byProvider as User;

  const { data: byEmail } = await supabase
    .from("users")
    .select("*")
    .eq("work_email", email)
    .maybeSingle();

  if (byEmail) {
    const { data: updated, error } = await supabase
      .from("users")
      .update({
        auth_provider_id: providerAccountId,
        full_name: byEmail.full_name || fullName,
      })
      .eq("id", byEmail.id)
      .select("*")
      .single();

    if (error || !updated) {
      throw new Error(error?.message ?? "Failed to link user");
    }

    return updated as User;
  }

  const { data: created, error } = await supabase
    .from("users")
    .insert({
      auth_provider_id: providerAccountId,
      full_name: fullName,
      work_email: email,
    })
    .select("*")
    .single();

  if (error || !created) {
    const message = error?.message ?? "Failed to create user";
    if (message.includes("schema cache") || message.includes("Could not find the table")) {
      throw new Error(
        `${message} — run npm run db:migrate (or apply supabase/migrations/001_initial_schema.sql in the Supabase SQL Editor)`
      );
    }
    throw new Error(message);
  }

  return created as User;
}

export async function getUserByProviderId(providerAccountId: string): Promise<User | null> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("users")
    .select("*")
    .eq("auth_provider_id", providerAccountId)
    .maybeSingle();

  return (data as User) ?? null;
}

/** Resolve the app user from the Supabase Auth session (magic link). */
export async function getSessionUser(): Promise<User | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser?.email) return null;

  const fullName =
    (authUser.user_metadata?.full_name as string | undefined) ||
    (authUser.user_metadata?.name as string | undefined) ||
    authUser.email.split("@")[0];

  return getOrCreateUser(authUser.id, authUser.email, fullName);
}
