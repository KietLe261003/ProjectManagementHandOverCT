import { useFrappeGetDocList, useFrappeGetDoc, useFrappeCreateDoc, useFrappeUpdateDoc, useFrappeDeleteDoc } from 'frappe-react-sdk';
import type { 
  PurchaseOrder, 
  PurchaseOrderFormData, 
  PurchaseReceipt,
  PurchaseReceiptFormData,
  PurchaseInvoice,
  PurchaseInvoiceFormData,
  WorkflowActionResult 
} from '@/types/Purchase';

// Custom hooks for Purchase Order management
export const usePurchaseOrders = (filters?: any[]) => {
  return useFrappeGetDocList<PurchaseOrder>('Purchase Order', {
    fields: [
      'name', 
      'title', 
      'supplier', 
      'supplier_name', 
      'transaction_date',
      'schedule_date',
      'status', 
      'per_received',
      'per_billed',
      'total_qty',
      'total',
      'grand_total', 
      'currency',
      'creation'
    ],
    filters: filters || [],
    orderBy: {
      field: 'creation',
      order: 'desc'
    }
  });
};

export const usePurchaseOrder = (name: string) => {
  return useFrappeGetDoc<PurchaseOrder>('Purchase Order', name);
};

export const useCreatePurchaseOrder = () => {
  return useFrappeCreateDoc<PurchaseOrder>();
};

export const useUpdatePurchaseOrder = () => {
  return useFrappeUpdateDoc<PurchaseOrder>();
};

export const useDeletePurchaseOrder = () => {
  return useFrappeDeleteDoc();
};

// Purchase Order business logic service
export class PurchaseOrderService {
  
  // Create a new purchase order manually
  static async createPurchaseOrder(data: PurchaseOrderFormData): Promise<PurchaseOrder> {
    const createDoc = useFrappeCreateDoc<PurchaseOrder>();
    
    const purchaseOrderData = {
      doctype: 'Purchase Order',
      ...data,
      status: 'Draft' as const,
      per_received: 0,
      per_billed: 0
    };

    return await createDoc.createDoc('Purchase Order', purchaseOrderData);
  }

  // Update existing purchase order
  static async updatePurchaseOrder(name: string, data: Partial<PurchaseOrderFormData>): Promise<PurchaseOrder> {
    const updateDoc = useFrappeUpdateDoc<PurchaseOrder>();
    
    return await updateDoc.updateDoc('Purchase Order', name, data);
  }

  // Delete purchase order
  static async deletePurchaseOrder(name: string): Promise<WorkflowActionResult> {
    try {
      const deleteDoc = useFrappeDeleteDoc();
      await deleteDoc.deleteDoc('Purchase Order', name);
      
      return {
        success: true,
        message: 'Purchase Order deleted successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to delete purchase order'
      };
    }
  }

  // Submit purchase order (chuyển trạng thái từ Draft sang To Receive and Bill)
  static async submitPurchaseOrder(name: string): Promise<WorkflowActionResult> {
    try {
      const updateDoc = useFrappeUpdateDoc<PurchaseOrder>();
      
      await updateDoc.updateDoc('Purchase Order', name, {
        status: 'To Receive and Bill'
      });
      
      return {
        success: true,
        message: 'Purchase Order submitted successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to submit purchase order'
      };
    }
  }

  // Cancel purchase order
  static async cancelPurchaseOrder(name: string): Promise<WorkflowActionResult> {
    try {
      const updateDoc = useFrappeUpdateDoc<PurchaseOrder>();
      
      await updateDoc.updateDoc('Purchase Order', name, {
        status: 'Cancelled'
      });
      
      return {
        success: true,
        message: 'Purchase Order cancelled successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to cancel purchase order'
      };
    }
  }

  // Create from Supplier Quotation (đã duyệt)
  static async createFromSupplierQuotation(supplierQuotationName: string): Promise<WorkflowActionResult> {
    try {
      // Get supplier quotation data
      const quotationDoc = useFrappeGetDoc('Supplier Quotation', supplierQuotationName);
      const quotation = await quotationDoc.data;
      
      if (!quotation) {
        throw new Error('Supplier Quotation not found');
      }

      if (quotation.status !== 'Submitted') {
        throw new Error('Supplier Quotation must be submitted before converting to Purchase Order');
      }

      // Create purchase order from quotation data
      const purchaseOrderData: PurchaseOrderFormData = {
        title: `PO from ${quotation.name}`,
        supplier: quotation.supplier,
        supplier_name: quotation.supplier_name,
        supplier_address: quotation.supplier_address,
        contact_person: quotation.contact_person,
        contact_email: quotation.contact_email,
        transaction_date: new Date().toISOString().split('T')[0],
        schedule_date: quotation.schedule_date,
        status: 'Draft',
        total_qty: quotation.total_qty || 0,
        total: quotation.total || 0,
        grand_total: quotation.grand_total || 0,
        currency: quotation.currency || 'VND',
        conversion_rate: quotation.conversion_rate || 1,
        payment_terms_template: quotation.payment_terms_template,
        tc_name: quotation.tc_name,
        terms: quotation.terms,
        company: quotation.company,
        items: quotation.items?.map((item: any) => ({
          item_code: item.item_code,
          item_name: item.item_name,
          description: item.description,
          qty: item.qty,
          rate: item.rate || 0,
          amount: item.amount || 0,
          uom: item.uom,
          stock_uom: item.stock_uom,
          warehouse: item.warehouse,
          schedule_date: item.schedule_date,
          request_for_quotation: supplierQuotationName
        })) || [],
        taxes: quotation.taxes || []
      };

      const newPurchaseOrder = await this.createPurchaseOrder(purchaseOrderData);
      
      return {
        success: true,
        message: `Purchase Order ${newPurchaseOrder.name} created successfully from Supplier Quotation`,
        doc: newPurchaseOrder
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to create Purchase Order from Supplier Quotation'
      };
    }
  }

  // Create Purchase Receipt from Purchase Order
  static async createPurchaseReceipt(purchaseOrderName: string, receivedItems: Array<{item_code: string, received_qty: number, warehouse: string}>): Promise<WorkflowActionResult> {
    try {
      // Get purchase order data
      const purchaseOrderDoc = useFrappeGetDoc<PurchaseOrder>('Purchase Order', purchaseOrderName);
      const purchaseOrder = await purchaseOrderDoc.data;
      
      if (!purchaseOrder) {
        throw new Error('Purchase Order not found');
      }

      if (purchaseOrder.status === 'Cancelled') {
        throw new Error('Cannot create Purchase Receipt from cancelled Purchase Order');
      }

      // Create purchase receipt data
      const purchaseReceiptData: PurchaseReceiptFormData = {
        title: `Receipt for ${purchaseOrder.name}`,
        supplier: purchaseOrder.supplier,
        supplier_name: purchaseOrder.supplier_name,
        posting_date: new Date().toISOString().split('T')[0],
        status: 'Draft',
        total_qty: 0,
        total: 0,
        grand_total: 0,
        currency: purchaseOrder.currency,
        company: purchaseOrder.company,
        items: []
      };

      // Process received items
      let totalQty = 0;
      let totalAmount = 0;

      for (const receivedItem of receivedItems) {
        const poItem = purchaseOrder.items.find(item => item.item_code === receivedItem.item_code);
        if (poItem && receivedItem.received_qty > 0) {
          const amount = receivedItem.received_qty * poItem.rate;
          
          purchaseReceiptData.items.push({
            item_code: poItem.item_code,
            item_name: poItem.item_name,
            description: poItem.description,
            qty: receivedItem.received_qty,
            received_qty: receivedItem.received_qty,
            rate: poItem.rate,
            amount: amount,
            uom: poItem.uom,
            stock_uom: poItem.stock_uom,
            warehouse: receivedItem.warehouse,
            purchase_order: purchaseOrderName,
            purchase_order_item: poItem.item_code,
            purchase_request: poItem.purchase_request
          });

          totalQty += receivedItem.received_qty;
          totalAmount += amount;
        }
      }

      purchaseReceiptData.total_qty = totalQty;
      purchaseReceiptData.total = totalAmount;
      purchaseReceiptData.grand_total = totalAmount;

      // Create purchase receipt
      const createDoc = useFrappeCreateDoc<PurchaseReceipt>();
      const newPurchaseReceipt = await createDoc.createDoc('Purchase Receipt', purchaseReceiptData);

      // Update purchase order status and received quantities
      await this.updatePurchaseOrderProgress(purchaseOrderName);

      return {
        success: true,
        message: `Purchase Receipt ${newPurchaseReceipt.name} created successfully`,
        doc: newPurchaseReceipt
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to create Purchase Receipt'
      };
    }
  }

  // Create Purchase Invoice from Purchase Order
  static async createPurchaseInvoice(purchaseOrderName: string, billedItems: Array<{item_code: string, qty: number}>): Promise<WorkflowActionResult> {
    try {
      // Get purchase order data
      const purchaseOrderDoc = useFrappeGetDoc<PurchaseOrder>('Purchase Order', purchaseOrderName);
      const purchaseOrder = await purchaseOrderDoc.data;
      
      if (!purchaseOrder) {
        throw new Error('Purchase Order not found');
      }

      if (purchaseOrder.status === 'Cancelled') {
        throw new Error('Cannot create Purchase Invoice from cancelled Purchase Order');
      }

      // Create purchase invoice data
      const purchaseInvoiceData: PurchaseInvoiceFormData = {
        title: `Invoice for ${purchaseOrder.name}`,
        supplier: purchaseOrder.supplier,
        supplier_name: purchaseOrder.supplier_name,
        posting_date: new Date().toISOString().split('T')[0],
        status: 'Draft',
        outstanding_amount: 0,
        paid_amount: 0,
        total_qty: 0,
        total: 0,
        grand_total: 0,
        currency: purchaseOrder.currency,
        company: purchaseOrder.company,
        items: [],
        taxes: purchaseOrder.taxes || []
      };

      // Process billed items
      let totalQty = 0;
      let totalAmount = 0;

      for (const billedItem of billedItems) {
        const poItem = purchaseOrder.items.find(item => item.item_code === billedItem.item_code);
        if (poItem && billedItem.qty > 0) {
          const amount = billedItem.qty * poItem.rate;
          
          purchaseInvoiceData.items.push({
            item_code: poItem.item_code,
            item_name: poItem.item_name,
            description: poItem.description,
            qty: billedItem.qty,
            rate: poItem.rate,
            amount: amount,
            uom: poItem.uom,
            stock_uom: poItem.stock_uom,
            purchase_order: purchaseOrderName,
            purchase_request: poItem.purchase_request
          });

          totalQty += billedItem.qty;
          totalAmount += amount;
        }
      }

      purchaseInvoiceData.total_qty = totalQty;
      purchaseInvoiceData.total = totalAmount;
      purchaseInvoiceData.grand_total = totalAmount;
      purchaseInvoiceData.outstanding_amount = totalAmount;

      // Create purchase invoice
      const createDoc = useFrappeCreateDoc<PurchaseInvoice>();
      const newPurchaseInvoice = await createDoc.createDoc('Purchase Invoice', purchaseInvoiceData);

      // Update purchase order status and billed quantities
      await this.updatePurchaseOrderProgress(purchaseOrderName);

      return {
        success: true,
        message: `Purchase Invoice ${newPurchaseInvoice.name} created successfully`,
        doc: newPurchaseInvoice
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to create Purchase Invoice'
      };
    }
  }

  // Update purchase order progress (per_received, per_billed, status)
  private static async updatePurchaseOrderProgress(purchaseOrderName: string): Promise<void> {
    try {
      // Get current purchase order
      const purchaseOrderDoc = useFrappeGetDoc<PurchaseOrder>('Purchase Order', purchaseOrderName);
      const purchaseOrder = await purchaseOrderDoc.data;
      
      if (!purchaseOrder) return;

      // Calculate progress based on related documents
      // This would typically be done by ERPNext's built-in methods
      // For now, we'll update the status based on common scenarios
      
      let newStatus = purchaseOrder.status;
      
      // Simple status logic - in real implementation, this would be more sophisticated
      if (purchaseOrder.per_received === 100 && purchaseOrder.per_billed === 100) {
        newStatus = 'Completed';
      } else if (purchaseOrder.per_received === 100 && purchaseOrder.per_billed === 0) {
        newStatus = 'To Bill';
      } else if (purchaseOrder.per_received === 0 && purchaseOrder.per_billed === 0) {
        newStatus = 'To Receive and Bill';
      }

      // Update purchase order
      if (newStatus !== purchaseOrder.status) {
        const updateDoc = useFrappeUpdateDoc<PurchaseOrder>();
        await updateDoc.updateDoc('Purchase Order', purchaseOrderName, {
          status: newStatus
        });
      }
    } catch (error) {
      console.error('Failed to update purchase order progress:', error);
    }
  }

  // Duplicate purchase order
  static async duplicatePurchaseOrder(originalName: string): Promise<WorkflowActionResult> {
    try {
      // Get original purchase order
      const originalDoc = useFrappeGetDoc<PurchaseOrder>('Purchase Order', originalName);
      const original = await originalDoc.data;
      
      if (!original) {
        throw new Error('Original Purchase Order not found');
      }

      // Create duplicate data
      const duplicateData: PurchaseOrderFormData = {
        title: `Copy of ${original.title || original.name}`,
        supplier: original.supplier,
        supplier_name: original.supplier_name,
        supplier_address: original.supplier_address,
        contact_person: original.contact_person,
        contact_email: original.contact_email,
        transaction_date: new Date().toISOString().split('T')[0],
        schedule_date: original.schedule_date,
        status: 'Draft',
        total_qty: original.total_qty,
        total: original.total,
        grand_total: original.grand_total,
        currency: original.currency,
        conversion_rate: original.conversion_rate,
        payment_terms_template: original.payment_terms_template,
        tc_name: original.tc_name,
        terms: original.terms,
        company: original.company,
        items: original.items.map(item => ({
          item_code: item.item_code,
          item_name: item.item_name,
          description: item.description,
          qty: item.qty,
          rate: item.rate,
          amount: item.amount,
          uom: item.uom,
          stock_uom: item.stock_uom,
          warehouse: item.warehouse,
          schedule_date: item.schedule_date
        })),
        taxes: original.taxes || []
      };

      const newPurchaseOrder = await this.createPurchaseOrder(duplicateData);
      
      return {
        success: true,
        message: `Purchase Order duplicated successfully as ${newPurchaseOrder.name}`,
        doc: newPurchaseOrder
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to duplicate Purchase Order'
      };
    }
  }
}