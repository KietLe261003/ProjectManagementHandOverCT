import { useState } from 'react';
import { BarChart3, DollarSign, Package, TrendingUp } from 'lucide-react';
import { useOrderStats } from '../../hooks/useOrderManagement';
import { formatCurrency } from '../../utils/formatCurrency';
import type { LocalOrder } from '../../types/erpnext';
import { OrderForm } from './components/OrderForm';
import { OrderDetailView } from './components/OrderDetailView';
import { OrderList } from './components/OrderList';


type ViewMode = 'list' | 'create' | 'edit' | 'detail';

export function OrderManagementPage() {
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedOrder, setSelectedOrder] = useState<LocalOrder | null>(null);

  const { stats, isLoading: statsLoading } = useOrderStats();

  const handleCreateOrder = () => {
    setSelectedOrder(null);
    setViewMode('create');
  };

  const handleEditOrder = (order: LocalOrder) => {
    setSelectedOrder(order);
    setViewMode('edit');
  };

  const handleViewOrder = (order: LocalOrder) => {
    setSelectedOrder(order);
    setViewMode('detail');
  };

  const handleOrderSaved = () => {
    // Order saved successfully, return to list
    setSelectedOrder(null);
    setViewMode('list');
  };

  const handleCancel = () => {
    setSelectedOrder(null);
    setViewMode('list');
  };

  // Render based on current view mode
  if (viewMode === 'create' || viewMode === 'edit') {
    return (
      <OrderForm
        order={viewMode === 'edit' ? selectedOrder || undefined : undefined}
        onSave={handleOrderSaved}
        onCancel={handleCancel}
      />
    );
  }

  if (viewMode === 'detail' && selectedOrder) {
    return (
      <OrderDetailView
        orderId={selectedOrder.erpnext_id || selectedOrder.id || ''}
        onBack={handleCancel}
        onEdit={handleEditOrder}
      />
    );
  }

  // Default list view
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Quản lý Đơn hàng</h1>
          </div>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-lg border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Tổng đơn hàng</p>
              <p className="text-2xl font-bold text-gray-900">
                {statsLoading ? '-' : (stats?.totalOrders || 0)}
              </p>
            </div>
            <Package className="w-8 h-8 text-blue-500" />
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Doanh thu tổng</p>
              <p className="text-2xl font-bold text-gray-900">
                {statsLoading ? '-' : formatCurrency(stats?.totalRevenue || 0)}
              </p>
            </div>
            <DollarSign className="w-8 h-8 text-green-500" />
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Giá trị TB/đơn hàng</p>
              <p className="text-2xl font-bold text-gray-900">
                {statsLoading ? '-' : formatCurrency(stats?.averageOrderValue || 0)}
              </p>
            </div>
            <TrendingUp className="w-8 h-8 text-purple-500" />
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Đơn hàng tháng này</p>
              <p className="text-2xl font-bold text-gray-900">
                {statsLoading ? '-' : (stats?.thisMonthOrders || 0)}
              </p>
            </div>
            <BarChart3 className="w-8 h-8 text-orange-500" />
          </div>
        </div>
      </div>

      {/* Status Overview */}
      {stats && !statsLoading && (
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">
              Tình trạng đơn hàng
            </h2>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {stats.statusCounts && Object.entries(stats.statusCounts).map(([status, count]) => {
                const statusNames = {
                  'Draft': 'Nháp',
                  'To Deliver and Bill': 'Đã xác nhận',
                  'To Bill': 'Đã xác nhận',
                  'To Deliver': 'Đang sản xuất',
                  'Completed': 'Đã hoàn thành',
                  'Cancelled': 'Đã hủy'
                };
                return (
                  <div key={status} className="text-center p-4 bg-gray-50 rounded-lg">
                    <p className="text-2xl font-bold text-gray-900">{count}</p>
                    <p className="text-sm text-gray-600">
                      {statusNames[status as keyof typeof statusNames] || status}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Order List */}
      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">
            Danh sách đơn hàng
          </h2>
        </div>
        <div className="p-6">
          <OrderList
            onViewOrder={handleViewOrder}
            onEditOrder={handleEditOrder}
            onCreateOrder={handleCreateOrder}
          />
        </div>
      </div>
    </div>
  );
}