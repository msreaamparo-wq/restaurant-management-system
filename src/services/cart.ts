import { supabase } from "@/lib/supabase";
import type { CartItem } from "@/types/database";

async function ensureCart(userId: string): Promise<string> {
  const { data } = await supabase.from("carts").select("id").eq("user_id", userId).maybeSingle();
  if (data) return data.id;
  const { data: created, error } = await supabase.from("carts").insert({ user_id: userId }).select("id").single();
  if (error) {
    // Lost a race with another tab: read again.
    const again = await supabase.from("carts").select("id").eq("user_id", userId).single();
    if (again.error) throw error;
    return again.data.id;
  }
  return created.id;
}

export async function fetchCart(userId: string): Promise<CartItem[]> {
  const { data: cart } = await supabase.from("carts").select("id").eq("user_id", userId).maybeSingle();
  if (!cart) return [];
  const { data, error } = await supabase
    .from("cart_items")
    .select("id, cart_id, product_id, quantity, product:products(id, name, slug, price, image_path, is_available, is_active, track_stock, stock_quantity)")
    .eq("cart_id", cart.id)
    .order("created_at");
  if (error) throw error;
  return (data as unknown as CartItem[]).map((i) => ({
    ...i, product: i.product ? { ...i.product, price: Number(i.product.price) } : null,
  }));
}

export async function addToCart(userId: string, productId: string, quantity: number) {
  const cartId = await ensureCart(userId);
  const { data: existing } = await supabase.from("cart_items").select("id, quantity")
    .eq("cart_id", cartId).eq("product_id", productId).maybeSingle();
  if (existing) {
    const { error } = await supabase.from("cart_items")
      .update({ quantity: Math.min(99, existing.quantity + quantity) }).eq("id", existing.id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from("cart_items").insert({ cart_id: cartId, product_id: productId, quantity });
    if (error) throw error;
  }
}

export async function setCartQuantity(itemId: string, quantity: number) {
  const { error } = await supabase.from("cart_items").update({ quantity }).eq("id", itemId);
  if (error) throw error;
}

export async function removeCartItem(itemId: string) {
  const { error } = await supabase.from("cart_items").delete().eq("id", itemId);
  if (error) throw error;
}
