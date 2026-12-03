import { supabase } from "@/lib/supabase";
import type { Category, Product } from "@/types/database";
import { fileExt } from "@/utils/storage";

export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  let q = supabase.from("categories").select("*").order("sort_order").order("name");
  if (!includeInactive) q = q.eq("is_active", true);
  const { data, error } = await q;
  if (error) throw error;
  return data as Category[];
}

export async function fetchProducts(opts: { admin?: boolean } = {}): Promise<Product[]> {
  let q = supabase.from("products").select("*").order("name");
  if (!opts.admin) q = q.eq("is_active", true).eq("is_available", true);
  const { data, error } = await q;
  if (error) throw error;
  return (data as Product[]).map(normalizeProduct);
}

export async function fetchProductBySlug(slug: string): Promise<Product | null> {
  const { data, error } = await supabase.from("products").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data ? normalizeProduct(data as Product) : null;
}

function normalizeProduct(p: Product): Product {
  return { ...p, price: Number(p.price) };
}

export type ProductInput = Omit<Product, "id" | "created_at" | "updated_at">;

export async function saveProduct(id: string | null, input: Partial<ProductInput>) {
  const res = id
    ? await supabase.from("products").update(input).eq("id", id)
    : await supabase.from("products").insert(input);
  if (res.error) {
    if (res.error.code === "23505") throw new Error("A product with that URL name already exists.");
    throw res.error;
  }
}

export async function uploadProductImage(file: File): Promise<string> {
  const path = `products/${crypto.randomUUID()}.${fileExt(file)}`;
  const { error } = await supabase.storage.from("product-images").upload(path, file, { contentType: file.type });
  if (error) throw error;
  return path;
}

export type CategoryInput = Pick<Category, "name" | "slug" | "description" | "sort_order" | "is_active">;

export async function saveCategory(id: string | null, input: CategoryInput) {
  const res = id
    ? await supabase.from("categories").update(input).eq("id", id)
    : await supabase.from("categories").insert(input);
  if (res.error) {
    if (res.error.code === "23505") throw new Error("A category with that URL name already exists.");
    throw res.error;
  }
}

export async function deleteCategory(id: string) {
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) throw error;
}
