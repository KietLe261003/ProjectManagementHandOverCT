// Sales Invoice Service for ERPNext integration
export interface SalesInvoiceData {
  naming_series: string;
  posting_date: string;
  customer: string;
  customer_name: string;
  posting_time: string;
  due_date: string;
  include_payment: number;
  is_return: number;
  is_debit_note: number;
  items: SalesInvoiceItem[];
  taxes_and_charges_template?: string;
  shipping_rule?: string;
  incoterm?: string;
}

export interface SalesInvoiceItem {
  item_code: string;
  item_name: string;
  description?: string;
  qty: number;
  uom: string;
  rate: number;
  amount: number;
  warehouse?: string;
  sales_order?: string; // Link to Sales Order
}

export interface SalesInvoiceResponse {
  name: string;
  doctype: string;
  docstatus: number;
  naming_series: string;
  customer: string;
  customer_name: string;
  posting_date: string;
  due_date: string;
  grand_total: number;
  status: string;
  outstanding_amount?: number;
  items: SalesInvoiceItem[];
}

class SalesInvoiceService {
  private baseUrl = '/api';

  // Create Sales Invoice from Sales Order using make_mapped_doc
  async createFromSalesOrder(salesOrderId: string, salesInvoiceData: SalesInvoiceData): Promise<SalesInvoiceResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/method/frappe.model.mapper.make_mapped_doc`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include',
        body: JSON.stringify({
          method: 'frappe.model.mapper.make_mapped_doc',
          source_doctype: 'Sales Order',
          source_name: salesOrderId,
          target_doctype: 'Sales Invoice',
          target_doc: JSON.stringify(salesInvoiceData)
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to create Sales Invoice: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      
      if (result.message) {
        return result.message;
      } else if (result.data) {
        return result.data;
      } else {
        return result;
      }
    } catch (error) {
      console.error('Error in createFromSalesOrder:', error);
      throw error;
    }
  }

  // Alternative method: Create Sales Invoice directly
  async createSalesInvoiceDirect(salesInvoiceData: SalesInvoiceData): Promise<SalesInvoiceResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/resource/Sales Invoice`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include',
        body: JSON.stringify(salesInvoiceData)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to create Sales Invoice: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('Error in createSalesInvoiceDirect:', error);
      throw error;
    }
  }

  // Submit Sales Invoice (convert from Draft to Submitted)
  async submitSalesInvoice(invoiceName: string): Promise<SalesInvoiceResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/method/frappe.client.submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include',
        body: JSON.stringify({
          doc: JSON.stringify({
            doctype: 'Sales Invoice',
            name: invoiceName
          })
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to submit Sales Invoice: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.message || result.data || result;
    } catch (error) {
      console.error('Error in submitSalesInvoice:', error);
      throw error;
    }
  }

  // Get Sales Invoice by name
  async getSalesInvoice(invoiceName: string): Promise<SalesInvoiceResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/resource/Sales Invoice/${invoiceName}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include'
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to get Sales Invoice: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('Error in getSalesInvoice:', error);
      throw error;
    }
  }

  // Get all Sales Invoices for a customer
  async getSalesInvoicesForCustomer(customer: string): Promise<SalesInvoiceResponse[]> {
    try {
      const response = await fetch(`${this.baseUrl}/resource/Sales Invoice?filters=[["customer","=","${customer}"]]&fields=["name","customer","customer_name","posting_date","grand_total","status","docstatus"]`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include'
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to get Sales Invoices: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('Error in getSalesInvoicesForCustomer:', error);
      throw error;
    }
  }

  // Helper method to get CSRF token
  private getCSRFToken(): string {
    const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
    return token || '';
  }

  // Get Sales Invoices linked to a Sales Order
  async getSalesInvoicesBySalesOrder(salesOrderId: string): Promise<SalesInvoiceResponse[]> {
    try {
      const response = await fetch(`${this.baseUrl}/resource/Sales Invoice?filters=[["items.sales_order","=","${salesOrderId}"]]&fields=["name","customer","customer_name","posting_date","grand_total","status","docstatus","outstanding_amount","due_date"]`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include'
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to get Sales Invoices: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.data || [];
    } catch (error) {
      console.error('Error in getSalesInvoicesBySalesOrder:', error);
      throw error;
    }
  }

}

// Export singleton instance
export const salesInvoiceService = new SalesInvoiceService();