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
}

export interface CheckoutResponse {
  receipt: ReceiptOrder;
  idempotentReplay: boolean;
}
