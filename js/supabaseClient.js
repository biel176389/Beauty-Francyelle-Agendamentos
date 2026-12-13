/**
 * Beauty Francyelle — Supabase browser client
 * A chave publishable é pública por definição. Nunca use service_role/secret aqui.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.120.0";

const SUPABASE_URL = "https://unluygymsdyyhpwimkyk.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_aexrQUMZ5pVBB35-ym5uMg_kNfRyCoh";

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      flowType: "pkce"
    }
  }
);

export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user;
}

export async function isAdmin(userId) {
  if (!userId) return false;
  const { data, error } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  return Boolean(data);
}

export async function signInAdmin(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;

  try {
    const allowed = await isAdmin(data.user.id);
    if (!allowed) {
      await supabase.auth.signOut();
      throw new Error("Esta conta não possui permissão administrativa.");
    }
    return data.user;
  } catch (error) {
    await supabase.auth.signOut();
    throw error;
  }
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getAuthorizedAdmin() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (await isAdmin(user.id)) ? user : null;
}