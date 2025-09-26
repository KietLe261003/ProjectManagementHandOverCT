import { useFrappeGetDocList, useFrappeGetDoc, useFrappeCreateDoc, useFrappeUpdateDoc, useFrappeDeleteDoc } from 'frappe-react-sdk';
import type { 
  PurchaseInvoice, 
  PurchaseInvoiceFormData, 
  WorkflowActionResult 
} from '@/types/Purchase';

// Custom hooks for Purchase Invoice management
export const usePurchaseInvoices = (filters?: any[]) => {
  return useFrappeGetDocList<PurchaseInvoice>('Purchase Invoice', {
    fields: [
      'name', 
      'title', 
      'supplier', 
      'supplier_name', 
      'posting_date',
      'due_date',
      'status', 
      'outstanding_amount',
      'paid_amount',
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

export const usePurchaseInvoice = (name: string) => {
  return useFrappeGetDoc<PurchaseInvoice>('Purchase Invoice', name);
};

export const useCreatePurchaseInvoice = () => {
  return useFrappeCreateDoc<PurchaseInvoice>();
};

export const useUpdatePurchaseInvoice = () => {
  return useFrappeUpdateDoc<PurchaseInvoice>();
};

export const useDeletePurchaseInvoice = () => {
  return useFrappeDeleteDoc();
};

// Purchase Invoice business logic service
export class PurchaseInvoiceService {
  
  // Create a new purchase invoice manually
  static async createPurchaseInvoice(data: PurchaseInvoiceFormData): Promise<PurchaseInvoice> {
    const createDoc = useFrappeCreateDoc<PurchaseInvoice>();
    
    const purchaseInvoiceData = {
      doctype: 'Purchase Invoice',
      ...data,
      status: 'Draft' as const,
      outstanding_amount: data.grand_total,
      paid_amount: 0
    };

    return await createDoc.createDoc('Purchase Invoice', purchaseInvoiceData);
  }

  // Update existing purchase invoice
  static async updatePurchaseInvoice(name: string, data: Partial<PurchaseInvoiceFormData>): Promise<PurchaseInvoice> {
    const updateDoc = useFrappeUpdateDoc<PurchaseInvoice>();
    
    return await updateDoc.updateDoc('Purchase Invoice', name, data);
  }

  // Delete purchase invoice
  static async deletePurchaseInvoice(name: string): Promise<WorkflowActionResult> {
    try {
      const deleteDoc = useFrappeDeleteDoc();
      await deleteDoc.deleteDoc('Purchase Invoice', name);
      
      return {
        success: true,
        message: 'Purchase Invoice deleted successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to delete purchase invoice'
      };
    }
  }

  // Submit purchase invoice
  static async submitPurchaseInvoice(name: string): Promise<WorkflowActionResult> {
    try {
      const updateDoc = useFrappeUpdateDoc<PurchaseInvoice>();
      
      await updateDoc.updateDoc('Purchase Invoice', name, {
        status: 'Unpaid'
      });
      
      return {
        success: true,
        message: 'Purchase Invoice submitted successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to submit purchase invoice'
      };
    }
  }

  // Cancel purchase invoice
  static async cancelPurchaseInvoice(name: string): Promise<WorkflowActionResult> {
    try {
      const updateDoc = useFrappeUpdateDoc<PurchaseInvoice>();
      
      await updateDoc.updateDoc('Purchase Invoice', name, {
        status: 'Cancelled'
      });
      
      return {
        success: true,
        message: 'Purchase Invoice cancelled successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to cancel purchase invoice'
      };
    }
  }

  // Make payment against purchase invoice
  static async makePayment(name: string, paymentAmount: number, paymentDate?: string): Promise<WorkflowActionResult> {
    try {
      const invoiceDoc = useFrappeGetDoc<PurchaseInvoice>('Purchase Invoice', name);
      const invoice = await invoiceDoc.data;
      
      if (!invoice) {
        throw new Error('Purchase Invoice not found');
      }

      if (invoice.status === 'Cancelled') {
        throw new Error('Cannot make payment against cancelled invoice');
      }

      const newPaidAmount = (invoice.paid_amount || 0) + paymentAmount;
      const newOutstandingAmount = invoice.grand_total - newPaidAmount;
      
      let newStatus = invoice.status;
      if (newOutstandingAmount <= 0) {
        newStatus = 'Paid';
      } else if (newPaidAmount > 0) {
        newStatus = 'Partially Paid';
      }

      // Check if payment is overdue (use paymentDate if provided, otherwise current date)
      const currentDate = paymentDate ? new Date(paymentDate) : new Date();
      if (invoice.due_date && new Date(invoice.due_date) < currentDate && newOutstandingAmount > 0) {
        newStatus = 'Overdue';
      }

      const updateDoc = useFrappeUpdateDoc<PurchaseInvoice>();
      await updateDoc.updateDoc('Purchase Invoice', name, {
        paid_amount: newPaidAmount,
        outstanding_amount: newOutstandingAmount,
        status: newStatus
      });

      // Here you would typically create a Payment Entry document
      // For now, we'll just update the invoice
      
      return {
        success: true,
        message: `Payment of ${paymentAmount} recorded successfully`
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to record payment'
      };
    }
  }

  // Get related purchase orders for a purchase invoice
  static async getRelatedPurchaseOrders(name: string): Promise<string[]> {
    try {
      const invoiceDoc = useFrappeGetDoc<PurchaseInvoice>('Purchase Invoice', name);
      const invoice = await invoiceDoc.data;
      
      if (!invoice) return [];
      
      const purchaseOrders = invoice.items
        .map(item => item.purchase_order)
        .filter((po, index, arr) => po && arr.indexOf(po) === index) as string[];
      
      return purchaseOrders;
    } catch (error) {
      console.error('Error getting related purchase orders:', error);
      return [];
    }
  }

  // Get related purchase receipts for a purchase invoice
  static async getRelatedPurchaseReceipts(name: string): Promise<string[]> {
    try {
      const invoiceDoc = useFrappeGetDoc<PurchaseInvoice>('Purchase Invoice', name);
      const invoice = await invoiceDoc.data;
      
      if (!invoice) return [];
      
      const purchaseReceipts = invoice.items
        .map(item => item.purchase_receipt)
        .filter((pr, index, arr) => pr && arr.indexOf(pr) === index) as string[];
      
      return purchaseReceipts;
    } catch (error) {
      console.error('Error getting related purchase receipts:', error);
      return [];
    }
  }

  // Get overdue invoices
  static getOverdueInvoices(companyName?: string) {
    const today = new Date().toISOString().split('T')[0];
    const filters: any[] = [
      ['due_date', '<', today],
      ['status', 'in', ['Unpaid', 'Partially Paid', 'Overdue']],
      ['outstanding_amount', '>', 0]
    ];

    if (companyName) {
      filters.push(['company', '=', companyName]);
    }

    return useFrappeGetDocList<PurchaseInvoice>('Purchase Invoice', {
      fields: [
        'name', 
        'supplier', 
        'supplier_name', 
        'posting_date',
        'due_date',
        'outstanding_amount',
        'grand_total',
        'currency'
      ],
      filters,
      orderBy: {
        field: 'due_date',
        order: 'asc'
      }
    });
  }
}