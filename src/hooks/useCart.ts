import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { addToCart, fetchCart, removeCartItem, setCartQuantity } from "@/services/cart";

export function useCart() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const key = ["cart", user?.id];
  const query = useQuery({ queryKey: key, queryFn: () => fetchCart(user!.id), enabled: !!user });
  const invalidate = () => qc.invalidateQueries({ queryKey: key });

  const add = useMutation({
    mutationFn: ({ productId, quantity }: { productId: string; quantity: number }) => addToCart(user!.id, productId, quantity),
    onSuccess: invalidate,
  });
  const update = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) => setCartQuantity(itemId, quantity),
    onSuccess: invalidate,
  });
  const remove = useMutation({ mutationFn: (itemId: string) => removeCartItem(itemId), onSuccess: invalidate });

  const items = query.data ?? [];
  const valid = items.filter((i) => i.product && i.product.is_active && i.product.is_available);
  const subtotal = valid.reduce((s, i) => s + i.product!.price * i.quantity, 0);
  const count = items.reduce((s, i) => s + i.quantity, 0);
  return { ...query, items, valid, subtotal, count, add, update, remove };
}
