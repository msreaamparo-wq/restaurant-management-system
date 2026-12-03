import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { Category, Product } from "@/types/database";
import { saveProduct, uploadProductImage } from "@/services/menu";
import { Checkbox, SelectField, TextArea, TextField } from "@/components/forms/Field";
import { InlineError } from "@/components/common/States";
import { FoodImage } from "@/components/menu/FoodImage";
import { slugify } from "@/utils/format";
import { validateUpload } from "@/utils/storage";
import { errorMessage } from "@/utils/errors";

const schema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(120),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes"),
  category_id: z.string().optional(),
  description: z.string().max(600).optional(),
  price: z.coerce.number().min(0, "Price cannot be negative").max(99999999),
  preparation_time: z.coerce.number().int().min(0).max(600),
  track_stock: z.boolean(),
  stock_quantity: z.coerce.number().int().min(0, "Stock cannot be negative"),
  low_stock_threshold: z.coerce.number().int().min(0),
  is_available: z.boolean(),
  is_featured: z.boolean(),
});
type Values = z.infer<typeof schema>;

export function ProductForm({ product, categories, onDone, onCancel }: { product: Product | null; categories: Category[]; onDone: () => void; onCancel: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: product ? {
      name: product.name, slug: product.slug, category_id: product.category_id ?? "", description: product.description ?? "",
      price: product.price, preparation_time: product.preparation_time, track_stock: product.track_stock,
      stock_quantity: product.stock_quantity, low_stock_threshold: product.low_stock_threshold,
      is_available: product.is_available, is_featured: product.is_featured,
    } : { name: "", slug: "", category_id: categories[0]?.id ?? "", description: "", price: 0, preparation_time: 15, track_stock: false, stock_quantity: 0, low_stock_threshold: 5, is_available: true, is_featured: false },
  });
  const track = watch("track_stock");

  const onSubmit = async (v: Values) => {
    setError(null);
    try {
      let image_path = product?.image_path ?? null;
      if (file) {
        const bad = validateUpload(file);
        if (bad) { setError(bad); return; }
        image_path = await uploadProductImage(file);
      }
      await saveProduct(product?.id ?? null, {
        ...v, category_id: v.category_id || null, description: v.description || null, image_path,
        ...(product ? {} : { is_active: true }),
      });
      onDone();
    } catch (e) { setError(errorMessage(e)); }
  };

  return (
    <form className="form form--2 panel" onSubmit={handleSubmit(onSubmit)} noValidate>
      <h2 className="panel__title" style={{ gridColumn: "1/-1", margin: 0 }}>{product ? `Edit ${product.name}` : "New menu item"}</h2>
      <TextField label="Name" {...register("name", { onChange: (e) => { if (!product) setValue("slug", slugify(e.target.value)); } })} error={errors.name?.message} />
      <TextField label="URL name" hint="Used in the link to this dish" {...register("slug")} error={errors.slug?.message} />
      <SelectField label="Category" {...register("category_id")}>
        <option value="">No category</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}{c.is_active ? "" : " (hidden)"}</option>)}
      </SelectField>
      <TextField label="Price" type="number" step="0.01" min={0} {...register("price")} error={errors.price?.message} />
      <div style={{ gridColumn: "1/-1" }}><TextArea label="Description" rows={2} {...register("description")} /></div>
      <TextField label="Preparation time (minutes)" type="number" min={0} {...register("preparation_time")} error={errors.preparation_time?.message} />
      <label className="field">
        <span className="field__label">Photo</span>
        <div className="row">
          {product?.image_path && !file && <FoodImage path={product.image_path} alt="" className="thumb" />}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </div>
        <span className="field__hint">JPG, PNG or WebP, up to 5 MB.</span>
      </label>
      <div className="stack" style={{ gridColumn: "1/-1" }}>
        <Checkbox label="Available to order" {...register("is_available")} />
        <Checkbox label="Feature on the home page" {...register("is_featured")} />
        <Checkbox label="Track stock for this item" {...register("track_stock")} />
      </div>
      {track && <>
        <TextField label="Stock on hand" type="number" min={0} {...register("stock_quantity")} error={errors.stock_quantity?.message} />
        <TextField label="Warn when stock is at or below" type="number" min={0} {...register("low_stock_threshold")} />
      </>}
      <div style={{ gridColumn: "1/-1" }}>
        <InlineError message={error} />
        <div className="row">
          <button className="btn btn--primary" disabled={isSubmitting}>{isSubmitting ? "Saving…" : product ? "Save changes" : "Add item"}</button>
          <button type="button" className="btn btn--ghost" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </form>
  );
}
