import { useState } from 'react';
import { ArrowLeft, Edit, Trash2, Download, Calendar, Package, User, CreditCard, Plus, ChevronDown, FileText, Truck, Wrench, Receipt, ShoppingCart, Clipboard, DollarSign } from 'lucide-react';
import type { LocalOrder } from '@/types/erpnext';
import { useDeleteOrder, useOrder, useUpdateOrder } from '@/hooks/useOrderManagement';
import { useSalesInvoiceId } from '@/hooks/useSalesInvoiceId';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components';
import { formatCurrency } from '@/utils/formatCurrency';
import { PickListForm } from './PickListForm';
import { PickListList } from './PickListList';
import { DeliveryNoteForm } from './DeliveryNoteForm';
import { DeliveryNoteList } from './DeliveryNoteList';
import { SalesInvoiceForm } from './SalesInvoiceForm';
import { SalesInvoiceList } from './SalesInvoiceList';
import { PaymentForm } from './PaymentForm';
import { PaymentList } from './PaymentList';

interface OrderDetailViewProps {
  orderId: string;
  onBack: () => void;
  onEdit: (order: LocalOrder) => void;
}

export function OrderDetailView({ orderId, onBack, onEdit }: OrderDetailViewProps) {
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [showPickListForm, setShowPickListForm] = useState(false);
  const [showDeliveryNoteForm, setShowDeliveryNoteForm] = useState(false);
  const [showSalesInvoiceForm, setShowSalesInvoiceForm] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  
  const { order, isLoading, error, mutate } = useOrder(orderId);
  const { updateOrder } = useUpdateOrder();
  const { deleteOrder, loading: deleteLoading } = useDeleteOrder();
  const { salesInvoiceId } = useSalesInvoiceId(order?.erpnext_id);

  // All hooks must be called before any early returns
  const [forceToBill] = useState(false);

  // Early returns after all hooks
  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto p-6">
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="animate-pulse p-6 space-y-6">
            <div className="flex justify-between items-start">
              <div className="space-y-3 flex-1">
                <div className="h-8 bg-gray-200 rounded w-1/3"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2"></div>
              </div>
              <div className="h-6 bg-gray-200 rounded w-20"></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                  <div className="h-6 bg-gray-200 rounded"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-6xl mx-auto p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <h3 className="text-red-800 font-medium mb-2">Lỗi tải dữ liệu</h3>
          <p className="text-red-600 text-sm">
            {(error as any)?.message || 'Không thể tải thông tin đơn hàng'}
          </p>
          <div className="flex gap-3 mt-4">
            <Button onClick={onBack} variant="outline">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Quay lại
            </Button>
            <Button onClick={() => mutate()}>
              Thử lại
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const handleStatusUpdate = async (newStatus: LocalOrder['status']) => {
    if (!order?.erpnext_id) return;
    
    setIsUpdatingStatus(true);
    try {
      await updateOrder(order.erpnext_id, { ...order, status: newStatus });
      mutate(); // Refresh data
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Có lỗi xảy ra khi cập nhật trạng thái');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!order?.erpnext_id) return;
    
    if (window.confirm(`Bạn có chắc chắn muốn xóa đơn hàng ${order.id}?`)) {
      try {
        await deleteOrder(order.erpnext_id);
        onBack(); // Go back to list after deletion
      } catch (error) {
        console.error('Error deleting order:', error);
        alert('Có lỗi xảy ra khi xóa đơn hàng');
      }
    }
  };

  const getStatusOptions = (currentStatus: LocalOrder['status']) => {
    const statusFlow = {
      'draft': ['confirmed'],
      'confirmed': ['producing', 'draft'],
      'producing': ['delivered', 'confirmed'],
      'delivered': ['to-bill'],
      'to-bill': ['payment'],
      'payment': []
    };
    return statusFlow[currentStatus] || [];
  };

  const getStatusDisplayName = (status: LocalOrder['status']) => {
    const statusNames = {
      'draft': 'Nháp',
      'confirmed': 'Đã xác nhận',
      'producing': 'Đang sản xuất',
      'delivered': 'Đã giao',
      'to-bill': 'Chờ xuất hóa đơn',
      'payment': 'Thanh toán'
    };
    return statusNames[status] || status;
  };

  // Check if order has both Pick Lists and Delivery Notes
  const hasPickLists = () => {
    // This would check if there are any pick lists for this order
    // For now, we'll check if there's any data in the PickListList component
    // You can implement this based on your actual data structure
    return false; // Set to false for now, will be true when actual data exists
  };

  const hasDeliveryNotes = () => {
    // This would check if there are any delivery notes for this order
    // For now, we'll check if there's any data in the DeliveryNoteList component
    // You can implement this based on your actual data structure
    return false; // Set to false for now, will be true when actual data exists
  };

  const hasSalesInvoices = () => {
    // Check if we have a valid sales invoice ID
    return salesInvoiceId !== null && salesInvoiceId !== undefined;
  };



  // Early returns should come after all hooks
  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto p-6">
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="animate-pulse p-6 space-y-6">
            <div className="flex justify-between items-start">
              <div className="space-y-3 flex-1">
                <div className="h-8 bg-gray-200 rounded w-1/3"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2"></div>
              </div>
              <div className="h-6 bg-gray-200 rounded w-20"></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                  <div className="h-6 bg-gray-200 rounded"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-6xl mx-auto p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <h3 className="text-red-800 font-medium mb-2">Lỗi tải dữ liệu</h3>
          <p className="text-red-600 text-sm">
            {(error as any)?.message || 'Không thể tải thông tin đơn hàng'}
          </p>
          <div className="flex gap-3 mt-4">
            <Button onClick={onBack} variant="outline">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Quay lại
            </Button>
            <Button onClick={() => mutate()}>
              Thử lại
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Determine if order should be in "To Bill" status
  const shouldBeInToBillStatus = () => {
    return (order.status === 'delivered' && hasPickLists() && hasDeliveryNotes()) || forceToBill;
  };

  // Determine if order should be in "Payment" status
  const shouldBeInPaymentStatus = () => {
    return (order.status === 'to-bill' && hasSalesInvoices()) || 
           (order.status === 'delivered' && hasSalesInvoices());
  };

  // Get effective status (including To Bill and Payment logic)
  const getEffectiveStatus = (): LocalOrder['status'] => {
    if (shouldBeInPaymentStatus()) {
      return 'payment';
    }
    if (shouldBeInToBillStatus()) {
      return 'to-bill';
    }
    return order.status;
  };

  // Quick create options based on order status
  const getCreateOptions = () => {
    const currentEffectiveStatus = getEffectiveStatus();
    console.log('Current status:', order.status, 'Effective status:', currentEffectiveStatus, 'Force to bill:', forceToBill);
    
    const options = [
      { 
        id: 'pick-list', 
        label: 'Pick List', 
        icon: Clipboard, 
        description: 'Tạo danh sách lấy hàng' 
      },
      { 
        id: 'delivery-note', 
        label: 'Delivery Note', 
        icon: Truck, 
        description: 'Tạo phiếu giao hàng' 
      },
      { 
        id: 'work-order', 
        label: 'Work Order', 
        icon: Wrench, 
        description: 'Tạo lệnh sản xuất' 
      },
      { 
        id: 'sales-invoice', 
        label: 'Sales Invoice', 
        icon: Receipt, 
        description: 'Tạo hóa đơn bán hàng' 
      },
      { 
        id: 'material-request', 
        label: 'Material Request', 
        icon: ShoppingCart, 
        description: 'Tạo yêu cầu vật tư' 
      },
      { 
        id: 'purchase-order', 
        label: 'Purchase Order', 
        icon: FileText, 
        description: 'Tạo đơn mua hàng' 
      },
      { 
        id: 'payment-request', 
        label: 'Payment Request', 
        icon: DollarSign, 
        description: 'Tạo yêu cầu thanh toán' 
      }
    ];

    // Filter options based on effective status
    if (currentEffectiveStatus === 'payment') {
      return options.filter(opt => ['payment-request'].includes(opt.id));
    } else if (currentEffectiveStatus === 'to-bill') {
      return options.filter(opt => ['sales-invoice'].includes(opt.id));
    } else if (order.status === 'confirmed') {
      return options.filter(opt => ['pick-list','delivery-note', 'material-request', 'purchase-order'].includes(opt.id));
    } else if (order.status === 'producing') {
      return options.filter(opt => ['pick-list', 'delivery-note', 'sales-invoice'].includes(opt.id));
    } else if (order.status === 'delivered') {
      return options.filter(opt => ['sales-invoice', 'payment-request'].includes(opt.id));
    }
    
    return [];
  };

  // Handle create action
  const handleCreateDocument = (optionId: string) => {
    setShowCreateMenu(false);
    
    // Handle different document types
    switch (optionId) {
      case 'pick-list':
        console.log('Creating Pick List for order:', order.id);
        setShowPickListForm(true);
        break;
      case 'delivery-note':
        console.log('Creating Delivery Note for order:', order.id);
        setShowDeliveryNoteForm(true);
        break;
      case 'work-order':
        console.log('Creating Work Order for order:', order.id);
        alert('Tính năng tạo Work Order đang được phát triển');
        break;
      case 'sales-invoice':
        console.log('Creating Sales Invoice for order:', order.id);
        setShowSalesInvoiceForm(true);
        break;
      case 'material-request':
        console.log('Creating Material Request for order:', order.id);
        alert('Tính năng tạo Material Request đang được phát triển');
        break;
      case 'purchase-order':
        console.log('Creating Purchase Order for order:', order.id);
        alert('Tính năng tạo Purchase Order đang được phát triển');
        break;
      case 'payment-request':
        console.log('Creating Payment Entry for order:', order.id);
        if (salesInvoiceId) {
          setShowPaymentForm(true);
        } else {
          alert('Cần có Sales Invoice trước khi tạo Payment Entry. Vui lòng tạo Sales Invoice trước.');
        }
        break;
      default:
        console.log('Unknown create option:', optionId);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                onClick={onBack}
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Quay lại
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Đơn hàng {order.id || order.erpnext_id}
                </h1>
                <p className="text-gray-600">
                  Tạo ngày {new Date(order.transaction_date).toLocaleDateString('vi-VN')}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <StatusBadge status={getStatusDisplayName(getEffectiveStatus())} />
              
              {/* Quick Create Dropdown - only show for confirmed+ orders */}
              {(['confirmed', 'producing', 'delivered'].includes(order.status) || ['to-bill', 'payment'].includes(getEffectiveStatus())) && getCreateOptions().length > 0 && (
                <div className="relative">
                  <Button
                    variant="default"
                    onClick={() => setShowCreateMenu(!showCreateMenu)}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Create
                    <ChevronDown className="w-4 h-4 ml-2" />
                  </Button>
                  
                  {showCreateMenu && (
                    <>
                      {/* Backdrop to close dropdown */}
                      <div 
                        className="fixed inset-0 z-10" 
                        onClick={() => setShowCreateMenu(false)}
                      />
                      
                      {/* Dropdown Menu */}
                      <div className="absolute right-0 mt-2 w-72 bg-white rounded-lg shadow-lg border border-gray-200 z-20">
                        <div className="py-2">
                          <div className="px-4 py-2 border-b border-gray-100">
                            <h3 className="text-sm font-medium text-gray-900">Tạo nhanh</h3>
                          </div>
                          {getCreateOptions().map((option) => {
                            const IconComponent = option.icon;
                            return (
                              <button
                                key={option.id}
                                onClick={() => handleCreateDocument(option.id)}
                                className="w-full px-4 py-3 text-left hover:bg-gray-50 flex items-start gap-3 transition-colors"
                              >
                                <IconComponent className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                                <div>
                                  <div className="text-sm font-medium text-gray-900">
                                    {option.label}
                                  </div>
                                  <div className="text-xs text-gray-500">
                                    {option.description}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
              
              <Button
                variant="outline"
                onClick={() => onEdit(order)}
              >
                <Edit className="w-4 h-4 mr-2" />
                Chỉnh sửa
              </Button>
              <Button
                variant="outline"
                onClick={handleDelete}
                disabled={deleteLoading}
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Xóa
              </Button>
            </div>
          </div>
        </div>

        {/* Order Info */}
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-start gap-3">
              <Package className="w-5 h-5 text-gray-400 mt-1" />
              <div>
                <h3 className="font-medium text-gray-900">Công ty</h3>
                <p className="text-gray-600">{order.company}</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <User className="w-5 h-5 text-gray-400 mt-1" />
              <div>
                <h3 className="font-medium text-gray-900">Khách hàng</h3>
                <p className="text-gray-600">{order.customer_name}</p>
                <p className="text-sm text-gray-500">ID: {order.customer}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Calendar className="w-5 h-5 text-gray-400 mt-1" />
              <div>
                <h3 className="font-medium text-gray-900">Ngày giao hàng</h3>
                <p className="text-gray-600">
                  {new Date(order.delivery_date).toLocaleDateString('vi-VN')}
                </p>
                {new Date(order.delivery_date) < new Date() && order.status !== 'delivered' && (
                  <p className="text-sm text-red-600">Đã quá hạn</p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CreditCard className="w-5 h-5 text-gray-400 mt-1" />
              <div>
                <h3 className="font-medium text-gray-900">Tổng giá trị</h3>
                <p className="text-2xl font-bold text-blue-600">
                  {formatCurrency(order.grand_total)}
                </p>
                <p className="text-sm text-gray-500">
                  {order.total_qty} sản phẩm
                </p>
              </div>
            </div>
          </div>

          {order.notes && (
            <div className="mt-6 p-4 bg-gray-50 rounded-lg">
              <h4 className="font-medium text-gray-900 mb-2">Ghi chú</h4>
              <p className="text-gray-600">{order.notes}</p>
            </div>
          )}
        </div>
      </div>

      {/* Status Actions */}
      {getStatusOptions(order.status).length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Cập nhật trạng thái</h2>
          </div>
          <div className="p-6">
            <div className="flex gap-3">
              {getStatusOptions(order.status).map((status: string) => (
                <Button
                  key={status}
                  onClick={() => handleStatusUpdate(status as LocalOrder['status'])}
                  disabled={isUpdatingStatus}
                  variant={status === 'delivered' ? 'default' : 'outline'}
                >
                  {isUpdatingStatus ? (
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
                  ) : null}
                  Chuyển sang "{getStatusDisplayName(status as LocalOrder['status'])}"
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Order Items */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              Sản phẩm ({order.items.length})
            </h2>
            <Package className="w-5 h-5 text-gray-400" />
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">
                  Sản phẩm
                </th>
                <th className="px-6 py-3 text-right text-sm font-medium text-gray-700">
                  Số lượng
                </th>
                <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">
                  Kho
                </th>
                <th className="px-6 py-3 text-right text-sm font-medium text-gray-700">
                  Đơn giá
                </th>
                <th className="px-6 py-3 text-right text-sm font-medium text-gray-700">
                  Thành tiền
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {order.items.map((item, index) => (
                <tr key={index} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div>
                      <p className="font-medium text-gray-900">{item.item_name}</p>
                      <p className="text-sm text-gray-500">Mã: {item.item_code}</p>
                      {item.description && (
                        <p className="text-sm text-gray-600 mt-1">{item.description}</p>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span className="font-medium">{item.qty}</span>
                    <span className="text-sm text-gray-500 ml-1">{item.uom}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm text-gray-600">{item.warehouse || 'Chưa chọn kho'}</span>
                  </td>
                  <td className="px-6 py-4 text-right font-medium">
                    {formatCurrency(item.rate)}
                  </td>
                  <td className="px-6 py-4 text-right font-medium">
                    {formatCurrency(item.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Order Totals */}
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
          <div className="flex justify-end">
            <div className="w-80 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Tạm tính:</span>
                <span className="font-medium">{formatCurrency(order.total)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Thuế:</span>
                <span className="font-medium">{formatCurrency(order.taxes_total)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold border-t border-gray-300 pt-2">
                <span>Tổng cộng:</span>
                <span className="text-blue-600">{formatCurrency(order.grand_total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-6 py-4">
          <div className="flex gap-3">
            <Button variant="outline">
              <Download className="w-4 h-4 mr-2" />
              Xuất PDF
            </Button>
            <Button variant="outline">
              <Download className="w-4 h-4 mr-2" />
              Xuất Excel
            </Button>
          </div>
        </div>
      </div>

      {/* Pick Lists Section */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-6 py-4">
          <PickListList order={order} />
        </div>
      </div>

      {/* Delivery Notes Section */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-6 py-4">
          <DeliveryNoteList order={order} />
        </div>
      </div>

      {/* Sales Invoice Section */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-6 py-4">
          <SalesInvoiceList order={order} />
        </div>
      </div>

      {/* Payment Entries Section */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-6 py-4">
          <PaymentList 
            order={order} 
            salesInvoiceId={salesInvoiceId || undefined} // Use actual sales invoice ID
          />
        </div>
      </div>

      {/* Pick List Form Modal */}
      {showPickListForm && (
        <PickListForm
          order={order}
          onClose={() => setShowPickListForm(false)}
          onSave={(pickList) => {
            console.log('Pick List created:', pickList);
            // Handle the created pick list here
          }}
        />
      )}

      {/* Delivery Note Form Modal */}
      {showDeliveryNoteForm && (
        <DeliveryNoteForm
          order={order}
          onClose={() => setShowDeliveryNoteForm(false)}
          onSave={(deliveryNote) => {
            console.log('Delivery Note created:', deliveryNote);
            // Handle the created delivery note here
          }}
        />
      )}

      {/* Sales Invoice Form Modal */}
      {showSalesInvoiceForm && (
        <SalesInvoiceForm
          order={order}
          onClose={() => setShowSalesInvoiceForm(false)}
          onSave={(salesInvoice) => {
            console.log('Sales Invoice created:', salesInvoice);
            // Handle the created sales invoice here
            mutate(); // Refresh order data
          }}
        />
      )}

      {/* Payment Entry Form Modal */}
      {showPaymentForm && salesInvoiceId && (
        <PaymentForm
          order={order}
          onClose={() => setShowPaymentForm(false)}
          onSave={(paymentEntry) => {
            console.log('Payment Entry created:', paymentEntry);
            // Handle the created payment entry here
            mutate(); // Refresh order data
          }}
        />
      )}
    </div>
  );
}