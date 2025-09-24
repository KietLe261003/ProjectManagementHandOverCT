import { useFrappeGetDocList, useFrappeGetDoc, useFrappeCreateDoc, useFrappeUpdateDoc, useFrappeDeleteDoc } from 'frappe-react-sdk';
import type { 
  PurchaseReceipt, 
  PurchaseReceiptFormData, 
  WorkflowActionResult 
} from '@/types/Purchase';

// Custom hooks for Purchase Receipt management
export const usePurchaseReceipts = (filters?: any[]) => {
  return useFrappeGetDocList<PurchaseReceipt>('Purchase Receipt', {
    fields: [
      'name', 
      'title', 
      'supplier', 
      'supplier_name', 
      'posting_date',
      'status', 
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

export const usePurchaseReceipt = (name: string) => {
  return useFrappeGetDoc<PurchaseReceipt>('Purchase Receipt', name);
};

export const useCreatePurchaseReceipt = () => {
  return useFrappeCreateDoc<PurchaseReceipt>();
};

export const useUpdatePurchaseReceipt = () => {
  return useFrappeUpdateDoc<PurchaseReceipt>();
};

export const useDeletePurchaseReceipt = () => {
  return useFrappeDeleteDoc();
};

// Purchase Receipt business logic service
export class PurchaseReceiptService {
  
  // Create a new purchase receipt manually
  static async createPurchaseReceipt(data: PurchaseReceiptFormData): Promise<PurchaseReceipt> {
    const createDoc = useFrappeCreateDoc<PurchaseReceipt>();
    
    const purchaseReceiptData = {
      doctype: 'Purchase Receipt',
      ...data,
      status: 'Draft' as const,
      per_billed: 0
    };

    return await createDoc.createDoc('Purchase Receipt', purchaseReceiptData);
  }

  // Update existing purchase receipt
  static async updatePurchaseReceipt(name: string, data: Partial<PurchaseReceiptFormData>): Promise<PurchaseReceipt> {
    const updateDoc = useFrappeUpdateDoc<PurchaseReceipt>();
    
    return await updateDoc.updateDoc('Purchase Receipt', name, data);
  }

  // Delete purchase receipt
  static async deletePurchaseReceipt(name: string): Promise<WorkflowActionResult> {
    try {
      const deleteDoc = useFrappeDeleteDoc();
      await deleteDoc.deleteDoc('Purchase Receipt', name);
      
      return {
        success: true,
        message: 'Purchase Receipt deleted successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to delete purchase receipt'
      };
    }
  }

  // Submit purchase receipt
  static async submitPurchaseReceipt(name: string): Promise<WorkflowActionResult> {
    try {
      const updateDoc = useFrappeUpdateDoc<PurchaseReceipt>();
      
      await updateDoc.updateDoc('Purchase Receipt', name, {
        status: 'To Bill'
      });
      
      return {
        success: true,
        message: 'Purchase Receipt submitted successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to submit purchase receipt'
      };
    }
  }

  // Cancel purchase receipt
  static async cancelPurchaseReceipt(name: string): Promise<WorkflowActionResult> {
    try {
      const updateDoc = useFrappeUpdateDoc<PurchaseReceipt>();
      
      await updateDoc.updateDoc('Purchase Receipt', name, {
        status: 'Cancelled'
      });
      
      return {
        success: true,
        message: 'Purchase Receipt cancelled successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to cancel purchase receipt'
      };
    }
  }

  // Get related purchase orders for a purchase receipt
  static async getRelatedPurchaseOrders(name: string): Promise<string[]> {
    try {
      const receiptDoc = useFrappeGetDoc<PurchaseReceipt>('Purchase Receipt', name);
      const receipt = await receiptDoc.data;
      
      if (!receipt) return [];
      
      const purchaseOrders = receipt.items
        .map(item => item.purchase_order)
        .filter((po, index, arr) => po && arr.indexOf(po) === index) as string[];
      
      return purchaseOrders;
    } catch (error) {
      console.error('Error getting related purchase orders:', error);
      return [];
    }
  }
}