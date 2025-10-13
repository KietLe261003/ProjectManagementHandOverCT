// Delivery Note Service for ERPNext integration
export interface DeliveryNoteData {
  naming_series: string;
  posting_date: string;
  posting_time: string;
  set_posting_time: number;
  company: string;
  customer: string;
  customer_name: string;
  items: DeliveryNoteItemData[];
  tc_name?: string;
  terms?: string;
  lr_no?: string;
  lr_date?: string;
  transporter_name?: string;
  is_return?: number;
  against_sales_order?: string;
}

export interface DeliveryNoteItemData {
  item_code: string;
  item_name: string;
  description?: string;
  qty: number;
  uom: string;
  rate: number;
  amount: number;
  warehouse: string;
  so_detail?: string; // Sales Order Item reference
  against_sales_order?: string;
}

export interface DeliveryNoteResponse {
  name: string;
  doctype: string;
  docstatus: number;
  naming_series: string;
  customer: string;
  customer_name: string;
  posting_date: string;
  posting_time: string;
  grand_total: number;
  status: string;
  items: DeliveryNoteItemData[];
  company: string;
}

class DeliveryNoteService {
  private baseUrl = '/api';

  // Method using the general mapper API that you mentioned
  async createFromSalesOrderSimple(salesOrderId: string): Promise<DeliveryNoteResponse> {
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
          method: 'erpnext.selling.doctype.sales_order.sales_order.make_delivery_note',
          source_name: salesOrderId,
          target_doctype: 'Delivery Note'
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to create Delivery Note: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      const deliveryNoteDoc = this.handleAPIResponse(result);
      
      // Now save the document to persist it
      if (deliveryNoteDoc) {
        return await this.saveDeliveryNote(deliveryNoteDoc);
      }
      
      return deliveryNoteDoc;
    } catch (error) {
      console.error('Error in createFromSalesOrderSimple:', error);
      throw error;
    }
  }

  // Create Delivery Note from Sales Order with customizations using general mapper API
  async createFromSalesOrder(salesOrderId: string, deliveryNoteData?: DeliveryNoteData): Promise<DeliveryNoteResponse> {
    try {
      // First, create the delivery note from sales order using general mapper
      const response = await fetch(`${this.baseUrl}/method/frappe.model.mapper.make_mapped_doc`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include',
        body: JSON.stringify({
          method: 'erpnext.selling.doctype.sales_order.sales_order.make_delivery_note',
          source_name: salesOrderId,
          target_doctype: 'Delivery Note'
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to create Delivery Note: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      let deliveryNoteDoc = this.handleAPIResponse(result);
      
      // If we have custom data to apply, update the document
      if (deliveryNoteData && deliveryNoteDoc) {
        deliveryNoteDoc.posting_date = deliveryNoteData.posting_date;
        deliveryNoteDoc.posting_time = deliveryNoteData.posting_time;
        deliveryNoteDoc.set_posting_time = deliveryNoteData.set_posting_time;
        deliveryNoteDoc.lr_no = deliveryNoteData.lr_no;
        deliveryNoteDoc.lr_date = deliveryNoteData.lr_date;
        deliveryNoteDoc.transporter_name = deliveryNoteData.transporter_name;
        deliveryNoteDoc.tc_name = deliveryNoteData.tc_name;
        deliveryNoteDoc.terms = deliveryNoteData.terms;
        deliveryNoteDoc.is_return = deliveryNoteData.is_return;
        
        // Update items if provided
        if (deliveryNoteData.items && deliveryNoteDoc.items) {
          deliveryNoteDoc.items.forEach((docItem: any, index: number) => {
            if (deliveryNoteData.items[index]) {
              const formItem = deliveryNoteData.items[index];
              docItem.qty = formItem.qty;
              docItem.warehouse = formItem.warehouse;
              docItem.rate = formItem.rate;
              docItem.amount = formItem.amount;
            }
          });
        }
      }
      
      // Save the document to persist it
      return await this.saveDeliveryNote(deliveryNoteDoc);
    } catch (error) {
      console.error('Error in createFromSalesOrder:', error);
      throw error;
    }
  }

  // Alternative method: Create Delivery Note directly
  async createDeliveryNoteDirect(deliveryNoteData: DeliveryNoteData): Promise<DeliveryNoteResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/resource/Delivery Note`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include',
        body: JSON.stringify({
          doctype: 'Delivery Note',
          ...deliveryNoteData,
          docstatus: 0
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to create Delivery Note: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('Error in createDeliveryNoteDirect:', error);
      throw error;
    }
  }

  // Save Delivery Note document (persist to database)
  async saveDeliveryNote(deliveryNoteDoc: any): Promise<DeliveryNoteResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/resource/Delivery Note`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include',
        body: JSON.stringify({
          ...deliveryNoteDoc,
          docstatus: 0 // Save as draft
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to save Delivery Note: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('Error in saveDeliveryNote:', error);
      throw error;
    }
  }

  // Submit Delivery Note (convert from Draft to Submitted)
  async submitDeliveryNote(deliveryNoteName: string): Promise<DeliveryNoteResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/resource/Delivery Note/${deliveryNoteName}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include',
        body: JSON.stringify({
          docstatus: 1
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to submit Delivery Note: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('Error in submitDeliveryNote:', error);
      throw error;
    }
  }

  // Get Delivery Note by name
  async getDeliveryNote(deliveryNoteName: string): Promise<DeliveryNoteResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/resource/Delivery Note/${deliveryNoteName}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include'
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to get Delivery Note: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('Error in getDeliveryNote:', error);
      throw error;
    }
  }

  // Get Delivery Notes linked to a Sales Order
  async getDeliveryNotesBySalesOrder(salesOrderId: string): Promise<DeliveryNoteResponse[]> {
    try {
      const response = await fetch(`${this.baseUrl}/resource/Delivery Note?filters=[["items.against_sales_order","=","${salesOrderId}"]]&fields=["name","customer","customer_name","posting_date","grand_total","status","docstatus"]`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': this.getCSRFToken(),
        },
        credentials: 'include'
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to get Delivery Notes: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      return result.data || [];
    } catch (error) {
      console.error('Error in getDeliveryNotesBySalesOrder:', error);
      throw error;
    }
  }

  // Helper method to get CSRF token
  private getCSRFToken(): string {
    const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
    return token || '';
  }

  // Method to handle different API response formats
  private handleAPIResponse(response: any): any {
    if (response.message) {
      return response.message;
    } else if (response.data) {
      return response.data;
    } else {
      return response;
    }
  }
}

// Export singleton instance
export const deliveryNoteService = new DeliveryNoteService();