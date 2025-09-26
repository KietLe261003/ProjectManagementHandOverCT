// Purchase Module - Complete service exports and utilities

// Services
export * from './purchaseRequestService';
export * from './materialRequestService';
export * from './purchaseOrderService';
export * from './purchaseReceiptService';
export * from './purchaseInvoiceService';

// Re-export main service classes for easy access
export { PurchaseRequestService } from './purchaseRequestService';
export { MaterialRequestService } from './materialRequestService';
export { PurchaseOrderService } from './purchaseOrderService';
export { PurchaseReceiptService } from './purchaseReceiptService';
export { PurchaseInvoiceService } from './purchaseInvoiceService';

// Common hooks for Purchase module
export {
  usePurchaseRequests,
  usePurchaseRequest,
  useCreatePurchaseRequest,
  useUpdatePurchaseRequest,
  useDeletePurchaseRequest
} from './purchaseRequestService';

export {
  useMaterialRequests,
  useMaterialRequest,
  useCreateMaterialRequest,
  useUpdateMaterialRequest,
  useDeleteMaterialRequest
} from './materialRequestService';

export {
  usePurchaseOrders,
  usePurchaseOrder,
  useCreatePurchaseOrder,
  useUpdatePurchaseOrder,
  useDeletePurchaseOrder
} from './purchaseOrderService';

export {
  usePurchaseReceipts,
  usePurchaseReceipt,
  useCreatePurchaseReceipt,
  useUpdatePurchaseReceipt,
  useDeletePurchaseReceipt
} from './purchaseReceiptService';

export {
  usePurchaseInvoices,
  usePurchaseInvoice,
  useCreatePurchaseInvoice,
  useUpdatePurchaseInvoice,
  useDeletePurchaseInvoice
} from './purchaseInvoiceService';

// Utility functions for Purchase workflow
export class PurchaseWorkflowUtils {
  
  // Get purchase order status color for UI display
  static getStatusColor(status: string): string {
    switch (status) {
      case 'Draft':
        return 'gray';
      case 'To Receive and Bill':
        return 'yellow';
      case 'To Receive':
        return 'blue';
      case 'To Bill':
        return 'orange';
      case 'Completed':
        return 'green';
      case 'Cancelled':
        return 'red';
      default:
        return 'gray';
    }
  }

  // Get status badge text
  static getStatusBadgeText(status: string): string {
    switch (status) {
      case 'To Receive and Bill':
        return 'Chờ nhận hàng & lập hóa đơn';
      case 'To Receive':
        return 'Chờ nhận hàng';
      case 'To Bill':
        return 'Chờ lập hóa đơn';
      case 'Completed':
        return 'Hoàn thành';
      case 'Cancelled':
        return 'Đã hủy';
      case 'Draft':
        return 'Bản nháp';
      default:
        return status;
    }
  }

  // Validate purchase order before submission
  static validatePurchaseOrder(purchaseOrder: any): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!purchaseOrder.supplier) {
      errors.push('Vui lòng chọn nhà cung cấp');
    }

    if (!purchaseOrder.items || purchaseOrder.items.length === 0) {
      errors.push('Vui lòng thêm ít nhất một mặt hàng');
    }

    if (purchaseOrder.items) {
      purchaseOrder.items.forEach((item: any, index: number) => {
        if (!item.item_code) {
          errors.push(`Mặt hàng ${index + 1}: Vui lòng chọn mã hàng`);
        }
        if (!item.qty || item.qty <= 0) {
          errors.push(`Mặt hàng ${index + 1}: Số lượng phải lớn hơn 0`);
        }
        if (!item.rate || item.rate <= 0) {
          errors.push(`Mặt hàng ${index + 1}: Đơn giá phải lớn hơn 0`);
        }
      });
    }

    if (!purchaseOrder.company) {
      errors.push('Vui lòng chọn công ty');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  // Calculate purchase order totals
  static calculateTotals(items: any[]): { totalQty: number; total: number; grandTotal: number } {
    let totalQty = 0;
    let total = 0;

    items.forEach(item => {
      totalQty += item.qty || 0;
      total += item.amount || (item.qty * item.rate) || 0;
    });

    return {
      totalQty,
      total,
      grandTotal: total // In real implementation, this would include taxes
    };
  }

  // Format currency for display
  static formatCurrency(amount: number, currency: string = 'VND'): string {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: currency === 'VND' ? 'VND' : currency,
      minimumFractionDigits: currency === 'VND' ? 0 : 2
    }).format(amount);
  }

  // Check if user can perform action on document
  static canPerformAction(action: string, docStatus: string, userRole: string): boolean {
    switch (action) {
      case 'edit':
        return docStatus === 'Draft';
      case 'submit':
        return docStatus === 'Draft' && ['Purchase Manager', 'Purchase User'].includes(userRole);
      case 'cancel':
        return docStatus === 'Submitted' && userRole === 'Purchase Manager';
      case 'delete':
        return docStatus === 'Draft' && ['Purchase Manager', 'Purchase User'].includes(userRole);
      default:
        return false;
    }
  }
}