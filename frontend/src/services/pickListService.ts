// No need for apiClient import - using fetch directly

// Pick List interfaces based on ERPNext API response
export interface PickListLocation {
  owner: string;
  docstatus: number;
  idx: number;
  item_code: string;
  item_name: string;
  description: string;
  item_group: string;
  warehouse: string;
  qty: number;
  stock_qty: number;
  picked_qty: number;
  stock_reserved_qty: number;
  uom: string;
  conversion_factor: number;
  stock_uom: string;
  delivered_qty: number;
  use_serial_batch_fields: number;
  sales_order: string;
  sales_order_item: string;
  parentfield: string;
  parenttype: string;
  doctype: string;
  __islocal: number;
  __unsaved: number;
}

export interface PickListResponse {
  owner: string;
  docstatus: number;
  idx: number;
  naming_series: string;
  company: string;
  purpose: string;
  customer: string;
  customer_name: string;
  for_qty: number;
  consider_rejected_warehouses: number;
  pick_manually: number;
  ignore_pricing_rule: number;
  scan_mode: number;
  prompt_qty: number;
  group_same_items: number;
  status: string;
  delivery_status: string;
  per_delivered: number;
  doctype: string;
  locations: PickListLocation[];
  __islocal: number;
  __onload?: {
    load_after_mapping: boolean;
  };
  __unsaved: number;
}

export interface PickListCreateParams {
  source_name: string; // Sales Order ID
  target_doc?: string;
  source_doctype: string;
  target_doctype: string;
  throw_if_missing?: boolean;
}

// Service functions
export const pickListService = {
  // Configuration for API endpoints
  getApiUrl(endpoint: string = '') {
    // Check if we're in development mode with specific port configuration
    const isDev = import.meta.env.MODE === 'development';
    const baseUrl = isDev && import.meta.env.VITE_ERPNEXT_URL 
      ? import.meta.env.VITE_ERPNEXT_URL 
      : '';
    
    const fullUrl = baseUrl + endpoint;
    
    // Debug logging in development
    if (isDev) {
      console.log(`[PickList API] ${endpoint} -> ${fullUrl}`);
    }
    
    return fullUrl;
  },

  // Debug helper for API responses
  debugResponse(response: any, context: string) {
    if (import.meta.env.MODE === 'development') {
      console.log(`[PickList API] ${context} Response:`, response);
    }
  },

  // Get CSRF token from meta tag or cookie
  getCSRFToken(): string {
    // Try to get from meta tag first
    const metaTag = document.querySelector('meta[name="csrf-token"]');
    if (metaTag) {
      return metaTag.getAttribute('content') || '';
    }
    
    // Try to get from frappe global object
    if (typeof window !== 'undefined' && (window as any).frappe?.csrf_token) {
      return (window as any).frappe.csrf_token;
    }
    
    return '';
  },
  // Create Pick List from Sales Order using ERPNext API (Direct method)
  async createFromSalesOrder(salesOrderId: string): Promise<PickListResponse> {
    try {
      // Method 1: Use specific ERPNext method for creating pick list
      const formData = new URLSearchParams();
      formData.append('method', 'erpnext.selling.doctype.sales_order.sales_order.create_pick_list');
      formData.append('source_name', salesOrderId);
      formData.append('args', '');
      formData.append('selected_children', '{}');

      const response = await fetch(this.getApiUrl('/api/method/frappe.model.mapper.make_mapped_doc'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'Accept': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: formData,
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      this.debugResponse(data, 'createFromSalesOrder');
      
      if (data?.message) {
        return data.message;
      } else {
        throw new Error('Invalid response format from API');
      }
    } catch (error: any) {
      console.error('Error creating pick list from sales order:', error);
      throw new Error(error.response?.data?.message || 'Failed to create pick list');
    }
  },

  // Alternative method using direct ERPNext method call (exact curl equivalent)
  async createFromSalesOrderDirect(salesOrderId: string): Promise<PickListResponse> {
    try {
      // Use the exact method from curl command
      const formData = new URLSearchParams();
      formData.append('method', 'erpnext.selling.doctype.sales_order.sales_order.create_pick_list');
      formData.append('source_name', salesOrderId);
      formData.append('args', '');
      formData.append('selected_children', '{}');

      const response = await fetch(this.getApiUrl('/api/method/frappe.model.mapper.make_mapped_doc'), {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Accept-Language': 'vi,en-US;q=0.9,en;q=0.8',
          'Connection': 'keep-alive',
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: formData.toString(),
        credentials: 'include' // This includes cookies for authentication
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
      }

      const data = await response.json();
      this.debugResponse(data, 'createFromSalesOrderDirect');
      
      if (data?.message) {
        return data.message;
      } else {
        throw new Error('Invalid response format from API');
      }
    } catch (error: any) {
      console.error('Error creating pick list from sales order (direct):', error);
      throw new Error(error.message || 'Failed to create pick list');
    }
  },

  // Alternative method using fetch API with exact curl configuration
  async createFromSalesOrderFetch(salesOrderId: string): Promise<PickListResponse> {
    // For backward compatibility, call the direct method
    return this.createFromSalesOrderDirect(salesOrderId);
  },

  // Submit Pick List (save to ERPNext)
  async submitPickList(pickListData: any): Promise<any> {
    try {
      const response = await fetch(this.getApiUrl('/api/resource/Pick List'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(pickListData),
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      console.error('Error submitting pick list:', error);
      throw new Error(error.message || 'Failed to submit pick list');
    }
  },

  // Get Pick List by ID
  async getPickList(pickListId: string): Promise<PickListResponse> {
    try {
      const response = await fetch(this.getApiUrl(`/api/resource/Pick List/${pickListId}`), {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        },
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.data;
    } catch (error: any) {
      console.error('Error fetching pick list:', error);
      throw new Error(error.message || 'Failed to fetch pick list');
    }
  },

  // Update Pick List
  async updatePickList(pickListId: string, updateData: Partial<PickListResponse>): Promise<PickListResponse> {
    try {
      const response = await fetch(this.getApiUrl(`/api/resource/Pick List/${pickListId}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(updateData),
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data.data;
    } catch (error: any) {
      console.error('Error updating pick list:', error);
      throw new Error(error.message || 'Failed to update pick list');
    }
  },

  // Submit Pick List (change docstatus from 0 to 1) - Method 1: frappe.client.submit
  async submitPickListDocument(pickListId: string): Promise<any> {
    try {
      // Get the document first to ensure it exists
      const doc = await this.getPickList(pickListId);
      
      const response = await fetch(this.getApiUrl('/api/method/frappe.client.submit'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({
          doc: JSON.stringify(doc)
        }),
        credentials: 'include'
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
      }

      const data = await response.json();
      this.debugResponse(data, 'submitPickListDocument');
      
      return data.message || data;
    } catch (error: any) {
      console.error('Error submitting pick list document:', error);
      throw new Error(error.message || 'Failed to submit pick list document');
    }
  },

  // Alternative method: Submit Pick List by updating docstatus directly
  async submitPickListAlternative(pickListId: string): Promise<any> {
    try {
      // First get the current document
      const currentDoc = await this.getPickList(pickListId);
      
      // Update docstatus to 1 (Submitted)
      const updateData = {
        ...currentDoc,
        docstatus: 1
      };

      const response = await fetch(this.getApiUrl(`/api/resource/Pick List/${pickListId}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(updateData),
        credentials: 'include'
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
      }

      const data = await response.json();
      this.debugResponse(data, 'submitPickListAlternative');
      
      return data.data || data;
    } catch (error: any) {
      console.error('Error submitting pick list (alternative):', error);
      throw new Error(error.message || 'Failed to submit pick list');
    }
  },

  // Third method: Use frappe.desk.form.save.savedocs with submit action (EXACT CURL MATCH)
  async submitPickListMethod3(pickListId: string): Promise<any> {
    try {
      // First get the current document
      const currentDoc = await this.getPickList(pickListId);
      
      // Create the exact body format from curl command
      const docString = JSON.stringify(currentDoc);
      const body = `doc=${encodeURIComponent(docString)}&action=Submit`;
      
      // Get CSRF token if needed
      const csrfToken = this.getCSRFToken();
      const headers: Record<string, string> = {
        'Accept': 'application/json',
        'Accept-Language': 'vi,en-US;q=0.9,en;q=0.8',
        'Connection': 'keep-alive',
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Frappe-CMD': '',
        'X-Requested-With': 'XMLHttpRequest',
        'sec-ch-ua': '"Chromium";v="140", "Not=A?Brand";v="24", "Google Chrome";v="140"',
        'sec-ch-ua-mobile': '?1',
        'sec-ch-ua-platform': '"Android"'
      };
      
      // Add CSRF token if available
      if (csrfToken) {
        headers['X-Frappe-CSRF-Token'] = csrfToken;
      }
      
      const response = await fetch(this.getApiUrl('/api/method/frappe.desk.form.save.savedocs'), {
        method: 'POST',
        headers: headers,
        body: body,
        credentials: 'include'
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
      }

      const data = await response.json();
      this.debugResponse(data, 'submitPickListMethod3');
      
      return data.message || data;
    } catch (error: any) {
      console.error('Error submitting pick list (method 3):', error);
      throw new Error(error.message || 'Failed to submit pick list (method 3)');
    }
  },

  // Fourth method: Use frappe.model.document.submit API
  async submitPickListMethod4(pickListId: string): Promise<any> {
    try {
      const formData = new URLSearchParams();
      formData.append('dt', 'Pick List');
      formData.append('dn', pickListId);
      
      const response = await fetch(this.getApiUrl('/api/method/frappe.model.document.submit'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'Accept': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: formData.toString(),
        credentials: 'include'
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
      }

      const data = await response.json();
      this.debugResponse(data, 'submitPickListMethod4');
      
      return data.message || data;
    } catch (error: any) {
      console.error('Error submitting pick list (method 4):', error);
      throw new Error(error.message || 'Failed to submit pick list (method 4)');
    }
  }
};