// ERPNext doctype interfaces for order management

export interface Customer {
  name: string;
  customer_name: string;
  customer_type: string;
  territory: string;
  customer_group: string;
  mobile_no?: string;
  email_id?: string;
  tax_id?: string;
  default_currency?: string;
  creation: string;
  modified: string;
}

export interface Item {
  name: string;
  item_name: string;
  item_code: string;
  item_group: string;
  stock_uom: string;
  standard_rate: number;
  description?: string;
  is_sales_item: number;
  is_purchase_item: number;
  has_variants: number;
  creation: string;
  modified: string;
}

export interface SalesOrder {
  name: string;
  customer: string;
  customer_name: string;
  company: string;
  transaction_date: string;
  delivery_date: string;
  status: 'Draft' | 'To Deliver and Bill' | 'To Bill' | 'To Deliver' | 'Completed' | 'Cancelled';
  total_qty: number;
  total: number;
  grand_total: number;
  currency: string;
  conversion_rate: number;
  items: SalesOrderItem[];
  taxes_and_charges?: string;
  taxes?: SalesOrderTax[];
  creation: string;
  modified: string;
  docstatus: 0 | 1 | 2; // 0 = Draft, 1 = Submitted, 2 = Cancelled
}

export interface SalesOrderItem {
  name?: string;
  item_code: string;
  item_name: string;
  description?: string;
  qty: number;
  uom: string;
  rate: number;
  amount: number;
  delivery_date: string;
  warehouse?: string;
}

export interface SalesOrderTax {
  name?: string;
  charge_type: string;
  account_head: string;
  description: string;
  rate?: number;
  tax_amount: number;
  total: number;
}

export interface SalesTaxesandChargesTemplate {
  name: string;
  title: string;
  company: string;
  taxes: SalesTaxesandChargesTemplateTax[];
}

export interface SalesTaxesandChargesTemplateTax {
  charge_type: string;
  account_head: string;
  description: string;
  rate?: number;
}

// Local order interface for UI state management
export interface LocalOrder {
  id?: string;
  customer: string;
  customer_name: string;
  company: string;
  transaction_date: string;
  delivery_date: string;
  status: 'draft' | 'confirmed' | 'producing' | 'delivered' | 'to-bill' | 'payment';
  items: LocalOrderItem[];
  total_qty: number;
  total: number;
  grand_total: number;
  taxes_total: number;
  currency: string;
  notes?: string;
  erpnext_id?: string; // Link to ERPNext Sales Order
}

export interface LocalOrderItem {
  item_code: string;
  item_name: string;
  description?: string;
  qty: number;
  uom: string;
  rate: number;
  amount: number;
  warehouse?: string;
}

// Status mapping between local and ERPNext
export const STATUS_MAPPING = {
  // Local -> ERPNext
  draft: 'Draft',
  confirmed: 'To Deliver and Bill',
  producing: 'To Deliver',
  delivered: 'Completed',
  'to-bill': 'To Bill',
  // ERPNext -> Local
  'Draft': 'draft',
  'To Deliver and Bill': 'confirmed',
  'To Bill': 'to-bill',
  'To Deliver': 'producing',
  'Completed': 'delivered',
  'Cancelled': 'draft'
} as const;