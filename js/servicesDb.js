import { supabase } from "./supabaseClient.js";

export async function getActiveServices() {
  const { data, error } = await supabase
    .from("services")
    .select("id,name,description,image_url,image_urls,price,duration_minutes")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export function formatPrice(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(Number(value || 0));
}