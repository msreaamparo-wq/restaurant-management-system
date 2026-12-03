export type AppRole = "customer" | "staff" | "admin";
export type OrderType = "pickup" | "delivery";
export type OrderStatus =
  | "pending" | "confirmed" | "preparing" | "ready"
  | "out_for_delivery" | "completed" | "cancelled" | "rejected";
export type PaymentMethod = "cash" | "gcash";
export type PaymentStatus = "unpaid" | "pending_verification" | "paid" | "failed" | "refunded";
export type ReservationStatus = "pending" | "confirmed" | "seated" | "completed" | "cancelled" | "rejected";

export interface Profile {
  id: string; email: string | null; full_name: string; phone: string | null;
  role: AppRole; is_active: boolean; created_at: string;
}

export interface DayHours { open: string; close: string; closed: boolean }
export type WeekKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type BusinessHours = Record<WeekKey, DayHours>;

export interface RestaurantSettings {
  id: number; restaurant_name: string; tagline: string | null; description: string | null;
  address: string | null; contact_number: string | null; contact_email: string | null;
  logo_path: string | null; hero_image_path: string | null; business_hours: BusinessHours;
  delivery_enabled: boolean; pickup_enabled: boolean; reservations_enabled: boolean;
  delivery_fee: number; min_order_amount: number; tax_rate: number; currency_code: string;
  gcash_account_name: string | null; gcash_number: string | null; gcash_instructions: string | null;
  max_party_size: number; default_reservation_minutes: number;
}

export interface Category {
  id: string; name: string; slug: string; description: string | null;
  sort_order: number; is_active: boolean; created_at: string;
}

export interface Product {
  id: string; category_id: string | null; name: string; slug: string; description: string | null;
  price: number; image_path: string | null; track_stock: boolean; stock_quantity: number;
  low_stock_threshold: number; is_available: boolean; is_active: boolean; is_featured: boolean;
  preparation_time: number; created_at: string; updated_at: string;
}

export interface CartItem {
  id: string; cart_id: string; product_id: string; quantity: number;
  product: Pick<Product, "id" | "name" | "slug" | "price" | "image_path" | "is_available" | "is_active" | "track_stock" | "stock_quantity"> | null;
}

export interface OrderItem {
  id: string; order_id: string; product_id: string | null; product_name_snapshot: string;
  unit_price: number; quantity: number; line_total: number;
}

export interface Payment {
  id: string; order_id: string; payment_method: PaymentMethod; payment_status: PaymentStatus;
  amount: number; reference_code: string | null; proof_path: string | null;
  verified_by: string | null; verified_at: string | null; verification_note: string | null;
  created_at: string; updated_at: string;
}

export interface Order {
  id: string; order_number: string; user_id: string; order_type: OrderType; status: OrderStatus;
  customer_name: string; customer_phone: string; delivery_address: string | null; notes: string | null;
  subtotal: number; discount: number; delivery_fee: number; tax_amount: number; total: number;
  created_at: string; updated_at: string;
}

export interface OrderWithDetails extends Order {
  order_items: OrderItem[];
  payments: Payment[] | Payment | null;
}

export interface OrderStatusHistory {
  id: string; order_id: string; changed_by: string | null; old_status: OrderStatus | null;
  new_status: OrderStatus; note: string | null; created_at: string;
}

export interface DiningTable {
  id: string; table_number: string; capacity: number; location: string | null; is_active: boolean;
}

export interface Reservation {
  id: string; reservation_number: string; user_id: string; table_id: string | null;
  customer_name: string; customer_phone: string; reservation_date: string; reservation_end: string;
  party_size: number; duration_minutes: number; status: ReservationStatus;
  special_requests: string | null; created_at: string;
  dining_tables?: Pick<DiningTable, "table_number" | "capacity"> | null;
}

export interface AppNotification {
  id: string; user_id: string; title: string; message: string;
  notification_type: "general" | "order" | "payment" | "reservation" | "system";
  link: string | null; read_at: string | null; created_at: string;
}

export interface SalesReport {
  revenue: number; orders_total: number; orders_completed: number; orders_cancelled: number;
  average_order: number; by_status: Partial<Record<OrderStatus, number>>;
  by_type: Partial<Record<OrderType, number>>; by_payment: Partial<Record<PaymentMethod, number>>;
  daily: { day: string; revenue: number; orders: number }[];
  best_sellers: { name: string; quantity: number; revenue: number }[];
}

export interface DashboardStats {
  sales_total: number; sales_today: number; sales_week: number; sales_month: number;
  orders_total: number; orders_pending: number; orders_active: number; orders_completed: number;
  reservations_pending: number; payments_pending: number;
  low_stock: { id: string; name: string; stock_quantity: number; threshold: number }[];
  unavailable_products: number;
}
