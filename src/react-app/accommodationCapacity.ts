import { supabase } from "@/react-app/supabase";

export async function getAccommodationCapacity(
  accommodationId: number,
  excludedEmployeeId?: number
) {
  const { data: accommodation, error: accommodationError } = await supabase
    .from("alojamentos")
    .select("bed_count")
    .eq("id", accommodationId)
    .eq("is_active", true)
    .maybeSingle();

  if (accommodationError) throw accommodationError;
  if (!accommodation) throw new Error("Alojamento não encontrado ou inativo.");

  let occupantsQuery = supabase
    .from("funcionarios")
    .select("id", { count: "exact", head: true })
    .eq("accommodation_id", accommodationId)
    .eq("is_active", true);

  if (excludedEmployeeId !== undefined) {
    occupantsQuery = occupantsQuery.neq("id", excludedEmployeeId);
  }

  const { count, error: occupantsError } = await occupantsQuery;
  if (occupantsError) throw occupantsError;

  const capacity = accommodation.bed_count || 0;
  const occupied = count || 0;

  return {
    capacity,
    occupied,
    available: Math.max(capacity - occupied, 0),
    hasSpace: occupied < capacity,
  };
}
