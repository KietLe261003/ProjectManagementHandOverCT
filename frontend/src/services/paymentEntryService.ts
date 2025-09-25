// Payment Entry Service for ERPNext integration
export interface PaymentEntryData {
  naming_series: string;
  payment_type: 'Receive' | 'Pay' | 'Internal Transfer';
  party_type: 'Customer' | 'Supplier';
  party: string;
  party_name: string;
  company: string;
  posting_date: string;
  paid_amount: number;
  received_amount: number;
  target_exchange_rate: number;
  paid_to: string;
  paid_from: string;
  reference_no?: string;
  reference_date?: string;
  references: PaymentReference[];
}

export interface PaymentReference {
  reference_doctype: 'Sales Invoice' | 'Purchase Invoice' | 'Sales Order';
  reference_name: string;
  total_amount: number;
  outstanding_amount: number;
  allocated_amount: number;
}

export interface PaymentEntryResponse {
  name: string;
  doctype: string;
  docstatus: number;
  payment_type: string;
  party: string;
  party_name: string;
  posting_date: string;
  paid_amount: number;
  received_amount: number;
  status: string;
  references: PaymentReference[];
}

class PaymentEntryService {
  private baseUrl = '/api';

  // Get Payment Entry doctype metadata
  async getPaymentEntryDoctype(): Promise<any> {
    try {
      const response = await fetch(`${this.baseUrl}/method/frappe.desk.form.load.getdoctype?doctype=Payment%20Entry&with_parent=1&cached_timestamp=${new Date().getTime()}&_=${Date.now()}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include'
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to get Payment Entry doctype: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.message || result.data || result;
    } catch (error) {
      console.error('Error in getPaymentEntryDoctype:', error);
      throw error;
    }
  }

  // Create Payment Entry from Sales Order using mapper
  async createFromSalesOrder(salesOrderId: string, paymentData?: Partial<PaymentEntryData>): Promise<PaymentEntryResponse> {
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
          method: 'erpnext.selling.doctype.sales_order.sales_order.make_payment_entry',
          source_name: salesOrderId,
          target_doctype: 'Payment Entry'
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to create Payment Entry: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      let paymentDoc = result.message || result.data || result;
      
      // Apply custom data if provided
      if (paymentData && paymentDoc) {
        paymentDoc.posting_date = paymentData.posting_date || paymentDoc.posting_date;
        paymentDoc.paid_amount = paymentData.paid_amount || paymentDoc.paid_amount;
        paymentDoc.received_amount = paymentData.received_amount || paymentDoc.received_amount;
        paymentDoc.reference_no = paymentData.reference_no || paymentDoc.reference_no;
        paymentDoc.reference_date = paymentData.reference_date || paymentDoc.reference_date;
      }
      
      // Save the document
      return await this.savePaymentEntry(paymentDoc);
    } catch (error) {
      console.error('Error in createFromSalesOrder:', error);
      throw error;
    }
  }

  // Save Payment Entry document  
  async savePaymentEntry(paymentDoc: any): Promise<PaymentEntryResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/resource/Payment Entry`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include',
        body: JSON.stringify({
          ...paymentDoc,
          docstatus: 0 // Save as draft
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to save Payment Entry: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('Error in savePaymentEntry:', error);
      throw error;
    }
  }

  // Create Payment Entry directly
  async createPaymentEntryDirect(paymentData: PaymentEntryData): Promise<PaymentEntryResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/resource/Payment Entry`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include',
        body: JSON.stringify(paymentData)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to create Payment Entry: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('Error in createPaymentEntryDirect:', error);
      throw error;
    }
  }

  // Submit Payment Entry (convert from Draft to Submitted)
  async submitPaymentEntry(paymentEntryName: string): Promise<PaymentEntryResponse> {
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
            doctype: 'Payment Entry',
            name: paymentEntryName
          })
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to submit Payment Entry: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.message || result.data || result;
    } catch (error) {
      console.error('Error in submitPaymentEntry:', error);
      throw error;
    }
  }

  // Get Payment Entry by name
  async getPaymentEntry(paymentEntryName: string): Promise<PaymentEntryResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/resource/Payment Entry/${paymentEntryName}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include'
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to get Payment Entry: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('Error in getPaymentEntry:', error);
      throw error;
    }
  }

  // Get Payment Entries for a Sales Order
  async getPaymentEntriesForSalesOrder(salesOrderId: string): Promise<PaymentEntryResponse[]> {
    try {
      // Use the correct API method to get payment entries linked to a sales order
      const response = await fetch(`${this.baseUrl}/method/frappe.client.get_list`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include',
        body: JSON.stringify({
          doctype: 'Payment Entry',
          fields: ['name', 'payment_type', 'party', 'party_name', 'posting_date', 'paid_amount', 'received_amount', 'status', 'docstatus', 'references'],
          filters: {
            'docstatus': ['!=', 2] // Exclude cancelled entries
          },
          limit_page_length: 100
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to get Payment Entries: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      const allPayments = result.message || result.data || [];
      
      // Filter payments that reference the specific sales order
      // This is a client-side filter for now, but ideally should be done server-side
      const filteredPayments = allPayments.filter((payment: any) => {
        return payment.references && payment.references.some((ref: any) => 
          ref.reference_doctype === 'Sales Order' && ref.reference_name === salesOrderId
        );
      });
      
      return filteredPayments;
    } catch (error) {
      console.error('Error in getPaymentEntriesForSalesOrder:', error);
      throw error;
    }
  }

  // Helper method to get CSRF token
  private getCSRFToken(): string {
    const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
    return token || '';
  }
}

// Export singleton instance
export const paymentEntryService = new PaymentEntryService();