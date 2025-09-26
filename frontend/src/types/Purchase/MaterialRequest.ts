// Material Request Types - ERPNext Standard

export interface MaterialRequest {
  name?: string;
  title?: string;
  naming_series?: string; // Series như MAT-MR-YYYY.-
  material_request_type: 'Purchase' | 'Material Transfer' | 'Material Issue' | 'Manufacture' | 'Customer Provided';
  purpose?: string; // Deprecated, use material_request_type
  transaction_date: string;
  schedule_date?: string;
  required_by?: string; // Người yêu cầu
  set_warehouse?: string;
  set_from_warehouse?: string;
  company: string;
  status: 'Draft' | 'Submitted' | 'Stopped' | 'Cancelled' | 'Pending' | 'Partially Ordered' | 'Ordered';
  per_ordered?: number;
  items: MaterialRequestItem[];
  creation?: string;
  modified?: string;
  owner?: string;
  requested_by?: string;
  department?: string;
  cost_center?: string;
  project?: string;
}

export interface MaterialRequestItem {
  item_code: string;
  item_name: string;
  description?: string;
  item_group?: string;
  brand?: string;
  image?: string;
  qty: number;
  stock_qty?: number;
  uom: string;
  stock_uom?: string;
  conversion_factor?: number;
  warehouse?: string;
  required_by: string; // Date when required
  rate?: number;
  amount?: number;
  project?: string;
  page_break?: boolean;
  // Ordering information
  ordered_qty?: number;
  stock_balance?: number;
  min_order_qty?: number;
  // Links
  sales_order?: string;
  sales_order_item?: string;
  material_request_plan_item?: string;
}

// Form data type for creating/updating
export interface MaterialRequestFormData extends Omit<MaterialRequest, 'name' | 'creation' | 'modified' | 'owner' | 'status' | 'per_ordered'> {
  status?: MaterialRequest['status'];
}

export interface MaterialRequestItemFormData extends Omit<MaterialRequestItem, 'ordered_qty' | 'stock_balance'> {}

// Workflow actions
export type MaterialRequestWorkflowAction = 'submit' | 'cancel' | 'stop' | 'unstop' | 'close' | 'reopen';

export interface MaterialRequestWorkflowResult {
  success: boolean;
  message?: string;
  doc?: MaterialRequest;
}

// List view filters
export interface MaterialRequestFilters {
  material_request_type?: string[];
  status?: string[];
  company?: string;
  required_by_from?: string;
  required_by_to?: string;
  requested_by?: string;
  department?: string;
}