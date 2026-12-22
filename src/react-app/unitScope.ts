import { supabase } from "./supabase";

type UserUnitScope = {
  id: number;
  is_super_user: boolean;
};

export async function getUserUnitScope(user: UserUnitScope | null): Promise<number[] | null> {
  if (!user) return [];
  if (user.is_super_user) return null;

  const { data, error } = await supabase
    .from("usuarios_unidades")
    .select("unit_id")
    .eq("user_id", user.id);
  if (error) throw error;

  return Array.isArray(data)
    ? (data as { unit_id: number }[]).map((link) => link.unit_id)
    : [];
}
