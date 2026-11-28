// API models. Property names match the snake_case JSON returned by the backend.
export interface Envelope<T> { is_success: boolean; result_code: number; result_code_description: string; data: T; correlation_id?: string; }
export interface Paged<T> { items: T[]; page: number; page_size: number; total_count: number; }

export interface User { user_id: number; role: 'Customer' | 'Admin'; full_name: string | null; email: string | null; mobile: string | null; is_new: boolean; }
export interface LoginResult { token: string; expires_at: string; user: User; }

export interface Category { category_id: number; name: string; slug: string; description: string | null; image_url: string | null; show_in_menu?: boolean; product_count?: number; sort_order?: number; is_active?: boolean; }
export interface ProductCard {
  product_id: number; name: string; slug: string; short_description: string | null; category_id: number; category_name: string;
  base_price: number; compare_price?: number | null; starting_compare?: number | null; min_quantity: number; unit_label: string; starting_price: number; is_available: boolean; is_featured: boolean; popularity: number; rating_avg?: number | null; rating_count?: number; image_url: string | null;
}
export interface OptionValue { value_id?: number; label: string; price_adjust: number; price_mode: 'per_unit' | 'flat'; is_default: boolean; is_active: boolean; color_hex?: string | null; image_url?: string | null; unavailable_colours?: string[]; }
export interface ProductOption { option_id?: number; code: string; name: string; input_type: 'select' | 'file' | 'text' | 'matrix'; is_required: boolean; groups?: string[]; values: OptionValue[]; }
export interface ProductDetail extends ProductCard {
  description: string | null; quantity_step: number; rating_avg: number | null; rating_count: number; delivered_orders: number; images: { image_url: string; is_primary: boolean }[];
  price_tiers: { min_qty: number; unit_price: number }[]; options: ProductOption[];
}
export interface SizeQty { group: string; value_id: number; qty: number; }
export interface Selection { option_id: number; value_id?: number | null; text?: string | null; file_id?: number | null; quantities?: SizeQty[]; }
export interface Totals { subtotal: number; discount: number; tax_percent: number; tax_amount: number; delivery_charge: number; total_amount: number; }
export interface Customization { option_name: string; value_label: string | null; price_adjust: number; price_mode: string | null; file_id: number | null; }
export interface Quote { quantity: number; unit_price: number; line_total: number; customizations: Customization[]; totals: Totals; }

export interface CartItem {
  cart_item_id: number; product_id: number; product_name: string; slug: string; image_url: string | null; quantity: number; unit_label: string;
  min_quantity: number; quantity_step: number; is_matrix: boolean; unit_price: number; line_total: number; customizations: Customization[]; error: string | null;
}
export interface Offer { code: string; description: string | null; }
export interface Cart { items: CartItem[]; item_count: number; has_errors: boolean; totals: Totals; coupon: { code: string; discount: number; description?: string; error?: string } | null; offers: Offer[]; }

export interface Address {
  address_id?: number; label: string; full_name: string; mobile: string; line1: string; line2: string | null; city: string; state: string; pincode: string; is_default?: boolean;
}
export interface Profile { customer_id: number; full_name: string | null; email: string | null; mobile: string | null; }

export interface OrderSummary { order_id: number; order_number: string; status: string; payment_status: string; total_amount: number; created_at: string; item_count: number; summary: string; customer_name?: string; customer_mobile?: string; payment_method?: string; }
export interface OrderItem { order_item_id: number; product_id: number; product_name: string; quantity: number; unit_price: number; line_total: number; customizations: Customization[]; }
export interface OrderHistory { status: string; note: string | null; changed_by_type?: string; changed_at: string; }
export interface OrderDetail {
  order_id: number; order_number: string; customer_id: number; customer_name: string; customer_mobile: string | null; customer_email: string | null;
  status: string; payment_status: string; payment_method: string; subtotal: number; tax_percent: number; tax_amount: number; delivery_charge: number; discount_amount: number; coupon_code: string | null; total_amount: number;
  shipping_address: Address; billing_address: Address; customer_note: string | null; admin_notes?: string | null; created_at: string;
  items: OrderItem[]; history: OrderHistory[]; payments: { payment_id: number; method: string; amount: number; status: string; reference: string | null }[];
  files?: { file_id: number; original_name: string; content_type: string; size_bytes: number }[];
}
export interface Banner { banner_id: number; title: string; subtitle: string | null; image_url: string | null; link_url: string | null; button_text: string | null; position: 'hero' | 'promo'; sort_order: number; is_active: boolean; }
export interface Review { review_id: number; reviewer_name: string; rating: number; comment: string | null; image_url: string | null; is_verified: boolean; created_at: string; }
export interface ReviewList { page: number; page_size: number; total_count: number; summary: { avg: number | null; count: number; dist: Record<string, number> }; items: Review[]; }
export interface Testimonial { reviewer_name: string; rating: number; comment: string; image_url: string | null; product_name: string; slug: string; is_verified: boolean; }
export interface HomeData { testimonials: Testimonial[]; stats: { delivered_orders: number; customers: number; products: number; rating_avg: number | null; reviews: number }; hero_banners: Banner[]; promo_banners: Banner[]; categories: Category[]; featured: ProductCard[]; popular: ProductCard[]; latest: ProductCard[]; settings: Record<string, string>; }

export const ORDER_STATUSES = ['Pending', 'Confirmed', 'Processing', 'Printing', 'Ready for Dispatch', 'Shipped', 'Delivered', 'Cancelled'];
export const PAYMENT_STATUSES = ['Pending', 'Paid', 'Failed', 'Refunded'];
