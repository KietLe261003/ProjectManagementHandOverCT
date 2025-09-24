// Purchase Module Types

// Import Material Request types
export * from './MaterialRequest';

export interface PurchaseRequest {
  name?: string;
  title: string;
  item_code?: string;
  item_name: string;
  description?: string;
  qty: number;
  rate?: number;
  amount?: number;
  required_date: string;
  status: 'Draft' | 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
  requested_by: string;
  department?: string;
  company: string;
  creation?: string;
  modified?: string;
  owner?: string;
}

export interface RequestForQuotation {
  name?: string;
  title: string;
  supplier?: string;
  transaction_date: string;
  schedule_date?: string;
  status: 'Draft' | 'Sent' | 'Received' | 'Partially Received' | 'Completed' | 'Cancelled';
  company: string;
  items: RFQItem[];
  suppliers: RFQSupplier[];
  creation?: string;
  modified?: string;
  owner?: string;
}

export interface RFQItem {
  item_code: string;
  item_name: string;
  description?: string;
  qty: number;
  uom?: string;
  stock_uom?: string;
  rate?: number;
  amount?: number;
  purchase_request?: string;
}

export interface RFQSupplier {
  supplier: string;
  supplier_name?: string;
  contact_person?: string;
  email_id?: string;
  quote_status?: 'Pending' | 'Received' | 'No Quote';
}

export interface PurchaseOrder {
  name?: string;
  title?: string;
  supplier: string;
  supplier_name?: string;
  supplier_address?: string;
  contact_person?: string;
  contact_email?: string;
  transaction_date: string;
  schedule_date?: string;
  status: 'Draft' | 'To Receive and Bill' | 'To Receive' | 'To Bill' | 'Completed' | 'Cancelled';
  per_received?: number;
  per_billed?: number;
  total_qty: number;
  total: number;
  grand_total: number;
  currency: string;
  conversion_rate?: number;
  payment_terms_template?: string;
  tc_name?: string;
  terms?: string;
  company: string;
  items: PurchaseOrderItem[];
  taxes?: PurchaseOrderTax[];
  creation?: string;
  modified?: string;
  owner?: string;
}

export interface PurchaseOrderItem {
  item_code: string;
  item_name: string;
  description?: string;
  qty: number;
  received_qty?: number;
  billed_qty?: number;
  rate: number;
  amount: number;
  uom?: string;
  stock_uom?: string;
  warehouse?: string;
  schedule_date?: string;
  purchase_request?: string;
  request_for_quotation?: string;
}

export interface PurchaseOrderTax {
  charge_type: string;
  account_head: string;
  description?: string;
  rate?: number;
  tax_amount: number;
  total: number;
}

export interface PurchaseReceipt {
  name?: string;
  title?: string;
  supplier: string;
  supplier_name?: string;
  posting_date: string;
  posting_time?: string;
  status: 'Draft' | 'To Bill' | 'Completed' | 'Cancelled';
  per_billed?: number;
  total_qty: number;
  total: number;
  grand_total: number;
  currency: string;
  company: string;
  items: PurchaseReceiptItem[];
  creation?: string;
  modified?: string;
  owner?: string;
}

export interface PurchaseReceiptItem {
  item_code: string;
  item_name: string;
  description?: string;
  qty: number;
  received_qty: number;
  rate: number;
  amount: number;
  uom?: string;
  stock_uom?: string;
  warehouse: string;
  purchase_order?: string;
  purchase_order_item?: string;
  purchase_request?: string;
}

export interface PurchaseInvoice {
  name?: string;
  title?: string;
  supplier: string;
  supplier_name?: string;
  posting_date: string;
  due_date?: string;
  status: 'Draft' | 'Unpaid' | 'Partially Paid' | 'Paid' | 'Cancelled' | 'Overdue';
  outstanding_amount?: number;
  paid_amount?: number;
  total_qty: number;
  total: number;
  grand_total: number;
  currency: string;
  company: string;
  items: PurchaseInvoiceItem[];
  taxes?: PurchaseOrderTax[];
  creation?: string;
  modified?: string;
  owner?: string;
}

export interface PurchaseInvoiceItem {
  item_code: string;
  item_name: string;
  description?: string;
  qty: number;
  rate: number;
  amount: number;
  uom?: string;
  stock_uom?: string;
  purchase_order?: string;
  purchase_receipt?: string;
  purchase_request?: string;
}

// Supplier related types  
export interface Supplier {
  name: string;
  supplier_name: string;
  supplier_group?: string;
  supplier_type?: string;
  country?: string;
  mobile_no?: string;
  email_id?: string;
  website?: string;
  tax_id?: string;
  disabled?: boolean;
}

// Item related types
export interface Item {
  name: string;
  item_code: string;
  item_name: string;
  item_group?: string;
  description?: string;
  stock_uom: string;
  purchase_uom?: string;
  is_stock_item?: boolean;
  is_purchase_item?: boolean;
  disabled?: boolean;
}

// Form state types
export interface PurchaseRequestFormData extends Omit<PurchaseRequest, 'name' | 'creation' | 'modified' | 'owner'> {}
export interface PurchaseOrderFormData extends Omit<PurchaseOrder, 'name' | 'creation' | 'modified' | 'owner'> {}
export interface RFQFormData extends Omit<RequestForQuotation, 'name' | 'creation' | 'modified' | 'owner'> {}
export interface PurchaseReceiptFormData extends Omit<PurchaseReceipt, 'name' | 'creation' | 'modified' | 'owner'> {}
export interface PurchaseInvoiceFormData extends Omit<PurchaseInvoice, 'name' | 'creation' | 'modified' | 'owner'> {}

// List view configuration
export interface PurchaseListViewConfig {
  title: string;
  doctype: string;
  fields: string[];
  filters?: Record<string, any>;
  orderBy?: string;
}

// Workflow actions
export type WorkflowAction = 'submit' | 'cancel' | 'approve' | 'reject' | 'close' | 'reopen';

export interface WorkflowActionResult {
  success: boolean;
  message?: string;
  doc?: any;
}