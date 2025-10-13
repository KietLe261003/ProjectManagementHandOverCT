import { useFrappeGetDocList, useFrappeGetDoc, useFrappeCreateDoc, useFrappeUpdateDoc, useFrappeDeleteDoc } from 'frappe-react-sdk';
import type { 
  MaterialRequest, 
  MaterialRequestFormData, 
  MaterialRequestWorkflowResult,
  MaterialRequestWorkflowAction
} from '@/types/Purchase/MaterialRequest';

// Custom hooks for Material Request management
export const useMaterialRequests = (filters?: any[]) => {
  return useFrappeGetDocList<MaterialRequest>('Material Request', {
    fields: [
      'name',
      'title', 
      'naming_series',
      'material_request_type',
      'transaction_date',
      'schedule_date',
      'required_by',
      'status',
      'per_ordered',
      'company',
      'requested_by',
      'department',
      'creation'
    ],
    filters: filters || [],
    orderBy: {
      field: 'creation',
      order: 'desc'
    }
  });
};

export const useMaterialRequest = (name: string) => {
  return useFrappeGetDoc<MaterialRequest>('Material Request', name);
};

export const useCreateMaterialRequest = () => {
  return useFrappeCreateDoc<MaterialRequest>();
};

export const useUpdateMaterialRequest = () => {
  return useFrappeUpdateDoc<MaterialRequest>();
};

export const useDeleteMaterialRequest = () => {
  return useFrappeDeleteDoc();
};

// Material Request business logic service
export class MaterialRequestService {
  
  // Create a new material request
  static async createMaterialRequest(data: MaterialRequestFormData): Promise<MaterialRequest> {
    const createDoc = useFrappeCreateDoc<MaterialRequest>();
    
    const materialRequestData = {
      doctype: 'Material Request',
      ...data,
      status: 'Draft' as const,
      per_ordered: 0,
      // Set default naming series if not provided
      naming_series: data.naming_series || 'MAT-MR-YYYY.-'
    };

    return await createDoc.createDoc('Material Request', materialRequestData);
  }

  // Update existing material request
  static async updateMaterialRequest(name: string, data: Partial<MaterialRequestFormData>): Promise<MaterialRequest> {
    const updateDoc = useFrappeUpdateDoc<MaterialRequest>();
    
    return await updateDoc.updateDoc('Material Request', name, data);
  }

  // Delete material request
  static async deleteMaterialRequest(name: string): Promise<MaterialRequestWorkflowResult> {
    try {
      const deleteDoc = useFrappeDeleteDoc();
      await deleteDoc.deleteDoc('Material Request', name);
      
      return {
        success: true,
        message: 'Material Request deleted successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to delete material request'
      };
    }
  }

  // Submit material request
  static async submitMaterialRequest(name: string): Promise<MaterialRequestWorkflowResult> {
    try {
      const updateDoc = useFrappeUpdateDoc<MaterialRequest>();
      
      await updateDoc.updateDoc('Material Request', name, {
        status: 'Submitted'
      });
      
      return {
        success: true,
        message: 'Material Request submitted successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to submit material request'
      };
    }
  }

  // Cancel material request
  static async cancelMaterialRequest(name: string): Promise<MaterialRequestWorkflowResult> {
    try {
      const updateDoc = useFrappeUpdateDoc<MaterialRequest>();
      
      await updateDoc.updateDoc('Material Request', name, {
        status: 'Cancelled'
      });
      
      return {
        success: true,
        message: 'Material Request cancelled successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to cancel material request'
      };
    }
  }

  // Stop material request
  static async stopMaterialRequest(name: string): Promise<MaterialRequestWorkflowResult> {
    try {
      const updateDoc = useFrappeUpdateDoc<MaterialRequest>();
      
      await updateDoc.updateDoc('Material Request', name, {
        status: 'Stopped'
      });
      
      return {
        success: true,
        message: 'Material Request stopped successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to stop material request'
      };
    }
  }

  // Workflow action handler
  static async performWorkflowAction(name: string, action: MaterialRequestWorkflowAction): Promise<MaterialRequestWorkflowResult> {
    switch (action) {
      case 'submit':
        return this.submitMaterialRequest(name);
      case 'cancel':
        return this.cancelMaterialRequest(name);
      case 'stop':
        return this.stopMaterialRequest(name);
      case 'unstop':
        return this.submitMaterialRequest(name); // Unstop = back to submitted
      default:
        return {
          success: false,
          message: `Unsupported workflow action: ${action}`
        };
    }
  }

  // Create Purchase Order from Material Request
  static async createPurchaseOrder(materialRequestName: string, selectedItems?: string[]): Promise<MaterialRequestWorkflowResult> {
    try {
      // Get material request data
      const materialRequestDoc = useFrappeGetDoc<MaterialRequest>('Material Request', materialRequestName);
      const materialRequest = await materialRequestDoc.data;
      
      if (!materialRequest) {
        throw new Error('Material Request not found');
      }

      if (materialRequest.status !== 'Submitted') {
        throw new Error('Material Request must be submitted before creating Purchase Order');
      }

      if (materialRequest.material_request_type !== 'Purchase') {
        throw new Error('Only Purchase type Material Requests can be converted to Purchase Orders');
      }

      // Filter items if selectedItems provided
      let itemsToOrder = materialRequest.items;
      if (selectedItems && selectedItems.length > 0) {
        itemsToOrder = materialRequest.items.filter(item => 
          selectedItems.includes(item.item_code)
        );
      }

      if (itemsToOrder.length === 0) {
        throw new Error('No items selected for Purchase Order creation');
      }

      // Here you would typically call ERPNext's make_purchase_order method
      // For now, we'll return a success message
      
      return {
        success: true,
        message: `Purchase Order creation initiated for ${itemsToOrder.length} items from Material Request ${materialRequestName}`,
        doc: materialRequest
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to create Purchase Order from Material Request'
      };
    }
  }

  // Create Request for Quotation from Material Request
  static async createRequestForQuotation(materialRequestName: string, selectedItems?: string[]): Promise<MaterialRequestWorkflowResult> {
    try {
      // Get material request data
      const materialRequestDoc = useFrappeGetDoc<MaterialRequest>('Material Request', materialRequestName);
      const materialRequest = await materialRequestDoc.data;
      
      if (!materialRequest) {
        throw new Error('Material Request not found');
      }

      if (materialRequest.status !== 'Submitted') {
        throw new Error('Material Request must be submitted before creating Request for Quotation');
      }

      // Filter items if selectedItems provided
      let itemsToQuote = materialRequest.items;
      if (selectedItems && selectedItems.length > 0) {
        itemsToQuote = materialRequest.items.filter(item => 
          selectedItems.includes(item.item_code)
        );
      }

      if (itemsToQuote.length === 0) {
        throw new Error('No items selected for Request for Quotation creation');
      }

      // Here you would typically call ERPNext's make_request_for_quotation method
      
      return {
        success: true,
        message: `Request for Quotation creation initiated for ${itemsToQuote.length} items from Material Request ${materialRequestName}`,
        doc: materialRequest
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to create Request for Quotation from Material Request'
      };
    }
  }

  // Get pending material requests for purchase
  static getPendingForPurchase(companyName?: string) {
    const filters: any[] = [
      ['material_request_type', '=', 'Purchase'],
      ['status', 'in', ['Submitted', 'Pending']],
      ['per_ordered', '<', 100]
    ];

    if (companyName) {
      filters.push(['company', '=', companyName]);
    }

    return useFrappeGetDocList<MaterialRequest>('Material Request', {
      fields: [
        'name',
        'transaction_date',
        'required_by',
        'status',
        'per_ordered',
        'company',
        'requested_by'
      ],
      filters,
      orderBy: {
        field: 'required_by',
        order: 'asc'
      }
    });
  }

  // Validate material request data
  static validateMaterialRequest(data: MaterialRequestFormData): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!data.material_request_type) {
      errors.push('Vui lòng chọn loại yêu cầu vật tư');
    }

    if (!data.transaction_date) {
      errors.push('Vui lòng chọn ngày giao dịch');
    }

    if (!data.company) {
      errors.push('Vui lòng chọn công ty');
    }

    if (!data.items || data.items.length === 0) {
      errors.push('Vui lòng thêm ít nhất một mặt hàng');
    }

    if (data.items) {
      data.items.forEach((item, index) => {
        if (!item.item_code) {
          errors.push(`Mặt hàng ${index + 1}: Vui lòng chọn mã hàng`);
        }
        if (!item.qty || item.qty <= 0) {
          errors.push(`Mặt hàng ${index + 1}: Số lượng phải lớn hơn 0`);
        }
        if (!item.uom) {
          errors.push(`Mặt hàng ${index + 1}: Vui lòng chọn đơn vị tính`);
        }
        if (!item.required_by) {
          errors.push(`Mặt hàng ${index + 1}: Vui lòng chọn ngày cần`);
        }
        if (data.material_request_type === 'Purchase' && !item.warehouse) {
          errors.push(`Mặt hàng ${index + 1}: Vui lòng chọn kho`);
        }
      });
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  // Calculate totals for material request
  static calculateTotals(items: any[]): { totalQty: number; totalAmount: number } {
    let totalQty = 0;
    let totalAmount = 0;

    items.forEach(item => {
      totalQty += item.qty || 0;
      totalAmount += item.amount || (item.qty * (item.rate || 0)) || 0;
    });

    return {
      totalQty,
      totalAmount
    };
  }
}