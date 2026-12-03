import { supabase } from "@/lib/supabase";
import type { PaymentStatus } from "@/types/database";
import { fileExt } from "@/utils/storage";
import { invokeFunction } from "./functions";

/** Uploads to the PRIVATE bucket at <user_id>/<order_id>/<file>, then records it. */
export async function submitGcashProof(userId: string, orderId: string, reference: string, file: File) {
  const path = `${userId}/${orderId}/${Date.now()}.${fileExt(file)}`;
  const up = await supabase.storage.from("payment-proofs").upload(path, file, { contentType: file.type });
  if (up.error) throw up.error;
  const { error } = await supabase.rpc("submit_payment_proof", {
    p_order_id: orderId, p_reference_code: reference, p_proof_path: path,
  });
  if (error) throw error;
}

/** Short-lived signed URL; private proofs are never stored as public URLs. */
export async function proofUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from("payment-proofs").createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
}

export function verifyPayment(paymentId: string, status: Extract<PaymentStatus, "paid" | "failed" | "refunded">, note?: string) {
  return invokeFunction<{ payment_status: PaymentStatus }>("verify-payment", { payment_id: paymentId, status, note });
}

export async function fetchPayments(statuses?: PaymentStatus[]) {
  let q = supabase.from("payments")
    .select("*, orders(id, order_number, customer_name, customer_phone, order_type, status, total, created_at)")
    .order("created_at", { ascending: false }).limit(200);
  if (statuses?.length) q = q.in("payment_status", statuses);
  const { data, error } = await q;
  if (error) throw error;
  return data as (import("@/types/database").Payment & {
    orders: { id: string; order_number: string; customer_name: string; customer_phone: string; order_type: string; status: string; total: number; created_at: string } | null;
  })[];
}
