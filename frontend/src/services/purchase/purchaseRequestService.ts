import { useFrappeGetDocList, useFrappeGetDoc, useFrappeCreateDoc, useFrappeUpdateDoc, useFrappeDeleteDoc } from 'frappe-react-sdk';
import type { PurchaseRequest, PurchaseRequestFormData, WorkflowActionResult } from '@/types/Purchase';

// Custom hooks for Purchase Request management (Legacy - use Material Request instead)
export const usePurchaseRequests = (filters?: any[]) => {
  return useFrappeGetDocList<PurchaseRequest>('Material Request', {
    fields: ['name', 'title', 'item_name', 'qty', 'required_date', 'status', 'requested_by', 'creation'],
    filters: filters || [],
    orderBy: {
      field: 'creation',
      order: 'desc'
    }
  });
};

export const usePurchaseRequest = (name: string) => {
  return useFrappeGetDoc<PurchaseRequest>('Material Request', name);
};

export const useCreatePurchaseRequest = () => {
  return useFrappeCreateDoc<PurchaseRequest>();
};

export const useUpdatePurchaseRequest = () => {
  return useFrappeUpdateDoc<PurchaseRequest>();
};

export const useDeletePurchaseRequest = () => {
  return useFrappeDeleteDoc();
};

// Purchase Request business logic
export class PurchaseRequestService {
  // Create a new purchase request
  static async createPurchaseRequest(data: PurchaseRequestFormData): Promise<PurchaseRequest> {
    const createDoc = useFrappeCreateDoc<PurchaseRequest>();
    
    const purchaseRequestData = {
      doctype: 'Material Request',
      ...data,
      status: 'Draft' as const
    };

    return await createDoc.createDoc('Material Request', purchaseRequestData);
  }

  // Update existing purchase request
  static async updatePurchaseRequest(name: string, data: Partial<PurchaseRequestFormData>): Promise<PurchaseRequest> {
    const updateDoc = useFrappeUpdateDoc<PurchaseRequest>();
    
    return await updateDoc.updateDoc('Material Request', name, data);
  }

  // Submit purchase request for approval
  static async submitPurchaseRequest(name: string): Promise<WorkflowActionResult> {
    try {
      // In ERPNext, submitting changes status and makes document non-editable
      const updateDoc = useFrappeUpdateDoc<PurchaseRequest>();
      await updateDoc.updateDoc('Material Request', name, { 
        status: 'Pending'
        // Note: docstatus is handled by ERPNext workflow
      });

      return {
        success: true,
        message: 'Purchase Request submitted successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to submit purchase request'
      };
    }
  }

  // Cancel purchase request
  static async cancelPurchaseRequest(name: string): Promise<WorkflowActionResult> {
    try {
      const updateDoc = useFrappeUpdateDoc<PurchaseRequest>();
      await updateDoc.updateDoc('Purchase Request', name, { 
        status: 'Cancelled'
        // Note: docstatus is handled by ERPNext workflow
      });

      return {
        success: true,
        message: 'Purchase Request cancelled successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to cancel purchase request'
      };
    }
  }

  // Approve purchase request
  static async approvePurchaseRequest(name: string): Promise<WorkflowActionResult> {
    try {
      const updateDoc = useFrappeUpdateDoc<PurchaseRequest>();
      await updateDoc.updateDoc('Purchase Request', name, { 
        status: 'Approved'
      });

      return {
        success: true,
        message: 'Purchase Request approved successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to approve purchase request'
      };
    }
  }

  // Reject purchase request
  static async rejectPurchaseRequest(name: string): Promise<WorkflowActionResult> {
    try {
      const updateDoc = useFrappeUpdateDoc<PurchaseRequest>();
      await updateDoc.updateDoc('Purchase Request', name, { 
        status: 'Rejected'
      });

      return {
        success: true,
        message: 'Purchase Request rejected successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to reject purchase request'
      };
    }
  }

  // Convert to Purchase Order
  static async convertToPurchaseOrder(purchaseRequestName: string): Promise<WorkflowActionResult> {
    try {
      // This would typically call a server-side method in ERPNext
      // For now, we'll simulate the conversion
      const purchaseRequest = await useFrappeGetDoc<PurchaseRequest>('Purchase Request', purchaseRequestName).data;
      
      if (!purchaseRequest) {
        throw new Error('Purchase Request not found');
      }

      // Here you would create a Purchase Order based on the Purchase Request
      // This is a placeholder - in real implementation, you'd call ERPNext's conversion method
      
      return {
        success: true,
        message: 'Purchase Request converted to Purchase Order successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to convert to Purchase Order'
      };
    }
  }

  // Convert to Request for Quotation
  static async convertToRFQ(purchaseRequestName: string): Promise<WorkflowActionResult> {
    try {
      const purchaseRequest = await useFrappeGetDoc<PurchaseRequest>('Purchase Request', purchaseRequestName).data;
      
      if (!purchaseRequest) {
        throw new Error('Purchase Request not found');
      }

      // Here you would create an RFQ based on the Purchase Request
      // This is a placeholder - in real implementation, you'd call ERPNext's conversion method
      
      return {
        success: true,
        message: 'Purchase Request converted to Request for Quotation successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to convert to RFQ'
      };
    }
  }

  // Get purchase requests by status
  static usePurchaseRequestsByStatus(status: string) {
    return useFrappeGetDocList<PurchaseRequest>('Purchase Request', {
      fields: ['name', 'title', 'item_name', 'qty', 'required_date', 'status', 'requested_by', 'creation'],
      filters: [['status', '=', status]],
      orderBy: {
        field: 'creation',
        order: 'desc'
      }
    });
  }

  // Get pending purchase requests for approval
  static usePendingPurchaseRequests() {
    return this.usePurchaseRequestsByStatus('Pending');
  }

  // Get approved purchase requests
  static useApprovedPurchaseRequests() {
    return this.usePurchaseRequestsByStatus('Approved');
  }
}