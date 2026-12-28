export type ProductStatus = 'draft' | 'published' | 'archived';

export interface Eligibility {
  status: ProductStatus;
  identity_verified: boolean;
  documentation_verified: boolean;
  regulatory_verified: boolean;
  promotion_permitted: boolean;
  purchase_permitted: boolean;
}

export interface Product extends Eligibility {
  id: string;
  slug: string;
  display_name: string;
  ingredient_identity: string;
  category: string;
  short_description: string;
  description: string;
  specifications: string;
  price_centavos: number | null;
  stock: number;
  featured: boolean;
  sort_order: number;
  art_key: string;
  image_url: string | null;
  gallery: string[];
}

export type DocumentKind = 'guide' | 'coa' | 'manufacturer' | 'other';

export interface ProductDocument {
  id: string;
  product_id: string;
  kind: DocumentKind;
  title: string;
  path: string;
  reviewed: boolean;
}

export type PaymentStatus = 'unpaid' | 'paid' | 'failed' | 'refunded';
export type FulfillmentStatus = 'pending' | 'processing' | 'shipped' | 'completed' | 'cancelled';

export interface Customer {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  province: string;
  postal_code: string;
}

export interface OrderItem {
  product_id: string;
  name: string;
  unit_price_centavos: number;
  quantity: number;
}

export interface Order {
  id: string;
  public_token: string;
  user_id: string | null;
  customer: Customer;
  subtotal_centavos: number;
  shipping_centavos: number;
  total_centavos: number;
  payment_status: PaymentStatus;
  fulfillment_status: FulfillmentStatus;
  is_test: boolean;
  created_at: string;
  items: OrderItem[];
}

export interface CartLine {
  productId: string;
  quantity: number;
}
