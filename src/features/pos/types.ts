import type { CookieBoxPricingMode } from "@/features/cookie-boxes/schemas";
import type { RecordedPaymentMethod } from "./schemas";

export interface ReceiptLineItem {
  id: number;
  productId: number;
  productSku: string;
  productName: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export interface ReceiptBoxFlavor {
  productId: number;
  productSku: string;
  productName: string;
  quantityPerBox: number;
  totalQuantity: number;
}

export interface ReceiptBoxLine {
  id: number;
  cookieBoxId: number | null;
  boxName: string;
  capacity: number;
  pricingMode: CookieBoxPricingMode;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  flavors: ReceiptBoxFlavor[];
}

export interface ReceiptOrder {
  id: number;
  receiptNumber: string;
  status: "completed" | "voided";
  paymentMethod: RecordedPaymentMethod;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  tenderedCents: number;
  changeCents: number;
  customerName: string | null;
  notes: string | null;
  cashierName: string;
  createdAt: string;
  items: ReceiptLineItem[];
  boxes: ReceiptBoxLine[];
}

export interface CheckoutResponse {
  receipt: ReceiptOrder;
  idempotentReplay: boolean;
}
