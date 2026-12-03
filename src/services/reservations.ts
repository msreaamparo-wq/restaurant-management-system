import { supabase } from "@/lib/supabase";
import type { DiningTable, Reservation, ReservationStatus } from "@/types/database";

const SELECT = "*, dining_tables(table_number, capacity)";

export async function fetchMyReservations(userId: string): Promise<Reservation[]> {
  const { data, error } = await supabase.from("reservations").select(SELECT)
    .eq("user_id", userId).order("reservation_date", { ascending: false });
  if (error) throw error;
  return data as Reservation[];
}

export async function fetchReservations(filter: { statuses?: ReservationStatus[]; from?: string; to?: string } = {}) {
  let q = supabase.from("reservations").select(SELECT).order("reservation_date").limit(300);
  if (filter.statuses?.length) q = q.in("status", filter.statuses);
  if (filter.from) q = q.gte("reservation_date", `${filter.from}T00:00:00+08:00`);
  if (filter.to) q = q.lt("reservation_date", new Date(new Date(`${filter.to}T00:00:00+08:00`).getTime() + 86_400_000).toISOString());
  const { data, error } = await q;
  if (error) throw error;
  return data as Reservation[];
}

export async function createReservation(input: {
  reservation_date: string; party_size: number; customer_name: string; customer_phone: string; special_requests?: string;
}) {
  const { data, error } = await supabase.rpc("create_reservation", {
    p_reservation_date: input.reservation_date, p_party_size: input.party_size,
    p_customer_name: input.customer_name, p_customer_phone: input.customer_phone,
    p_special_requests: input.special_requests ?? null,
  });
  if (error) throw error;
  return data as { reservation_id: string; reservation_number: string };
}

export async function cancelReservation(id: string) {
  const { error } = await supabase.rpc("cancel_reservation", { p_reservation_id: id });
  if (error) throw error;
}

export type ReservationAction = "confirm" | "reject" | "seat" | "complete" | "cancel";

export async function manageReservation(id: string, action: ReservationAction, tableId?: string, note?: string) {
  const { error } = await supabase.rpc("manage_reservation", {
    p_reservation_id: id, p_action: action, p_table_id: tableId ?? null, p_note: note ?? null,
  });
  if (error) throw error;
}

export async function fetchAvailableTables(reservationId: string): Promise<DiningTable[]> {
  const { data, error } = await supabase.rpc("available_tables", { p_reservation_id: reservationId });
  if (error) throw error;
  return data as DiningTable[];
}

export async function fetchTables(): Promise<DiningTable[]> {
  const { data, error } = await supabase.from("dining_tables").select("*").order("table_number");
  if (error) throw error;
  return data as DiningTable[];
}

export async function saveTable(id: string | null, input: Omit<DiningTable, "id">) {
  const res = id ? await supabase.from("dining_tables").update(input).eq("id", id)
                 : await supabase.from("dining_tables").insert(input);
  if (res.error) {
    if (res.error.code === "23505") throw new Error("That table number already exists.");
    throw res.error;
  }
}
