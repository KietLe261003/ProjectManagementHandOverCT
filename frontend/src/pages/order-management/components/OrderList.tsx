import { useState, useMemo } from 'react';
import { Search, Filter, RefreshCw, Eye, Trash2, Plus } from 'lucide-react';
import type { LocalOrder } from '@/types/erpnext';
import { useDeleteOrder, useOrders } from '@/hooks/useOrderManagement';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components';
import { formatCurrency } from '@/utils/formatCurrency';


interface OrderListProps {
  onViewOrder: (order: LocalOrder) => void;
  onEditOrder: (order: LocalOrder) => void;
  onCreateOrder: () => void;
}

export function OrderList({ onViewOrder, onCreateOrder }: OrderListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date' | 'amount' | 'customer'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // ERPNext filters based on status
  const erpNextFilters = useMemo(() => {
    if (statusFilter === 'all') return [];
    
    const statusMap = {
      'draft': 'Draft',
      'confirmed': ['To Deliver and Bill', 'To Bill'],
      'producing': 'To Deliver',
      'delivered': 'Completed'
    };
    
    const erpStatus = statusMap[statusFilter as keyof typeof statusMap];
    if (Array.isArray(erpStatus)) {
      return [['status', 'in', erpStatus]];
    } else {
      return erpStatus ? [['status', '=', erpStatus]] : [];
    }
  }, [statusFilter]);

  const { orders, isLoading, error, mutate } = useOrders(erpNextFilters, searchTerm);
  const { deleteOrder, loading: deleteLoading } = useDeleteOrder();

  // Sort orders locally
  const sortedOrders = useMemo(() => {
    if (!orders) return [];
    
    return [...orders].sort((a, b) => {
      let comparison = 0;
      
      switch (sortBy) {
        case 'date':
          comparison = new Date(a.transaction_date).getTime() - new Date(b.transaction_date).getTime();
          break;
        case 'amount':
          comparison = a.grand_total - b.grand_total;
          break;
        case 'customer':
          comparison = a.customer_name.localeCompare(b.customer_name);
          break;
      }
      
      return sortOrder === 'desc' ? -comparison : comparison;
    });
  }, [orders, sortBy, sortOrder]);

  const handleDeleteOrder = async (order: LocalOrder) => {
    if (!order.erpnext_id) return;
    
    if (window.confirm(`Bạn có chắc chắn muốn xóa đơn hàng ${order.id}?`)) {
      try {
        await deleteOrder(order.erpnext_id);
        mutate(); // Refresh the list
      } catch (error) {
        console.error('Error deleting order:', error);
        alert('Có lỗi xảy ra khi xóa đơn hàng');
      }
    }
  };



  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <h3 className="text-red-800 font-medium mb-2">Lỗi tải dữ liệu</h3>
        <p className="text-red-600 text-sm">{error.message}</p>
        <Button 
          onClick={() => mutate()} 
          className="mt-3"
          variant="outline"
          size="sm"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Thử lại
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with controls */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Tìm kiếm đơn hàng..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent w-full"
            />
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="draft">Nháp</option>
            <option value="confirmed">Đã xác nhận</option>
            <option value="producing">Đang sản xuất</option>
            <option value="delivered">Đã giao</option>
          </select>

          {/* Sort Options */}
          <div className="flex gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="date">Ngày tạo</option>
              <option value="amount">Giá trị</option>
              <option value="customer">Khách hàng</option>
            </select>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            >
              {sortOrder === 'asc' ? '↑' : '↓'}
            </Button>
          </div>
        </div>

        {/* Create Order Button */}
        <Button onClick={onCreateOrder} className="whitespace-nowrap">
          <Plus className="w-4 h-4 mr-2" />
          Tạo đơn hàng
        </Button>
      </div>

      {/* Refresh Button */}
      <div className="flex justify-between items-center">
        <p className="text-sm text-gray-600">
          {sortedOrders.length} đơn hàng
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => mutate()}
          disabled={isLoading}
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Làm mới
        </Button>
      </div>

      {/* Order List */}
      {isLoading ? (
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="bg-white border border-gray-200 rounded-lg p-6 animate-pulse">
              <div className="flex justify-between items-start">
                <div className="space-y-3 flex-1">
                  <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/3"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                </div>
                <div className="h-6 bg-gray-200 rounded w-20"></div>
              </div>
            </div>
          ))}
        </div>
      ) : sortedOrders.length === 0 ? (
        <div className="text-center py-12 bg-white border border-gray-200 rounded-lg">
          <Filter className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">Không có đơn hàng</h3>
          <p className="mt-1 text-sm text-gray-500">
            {searchTerm || statusFilter !== 'all' 
              ? 'Không tìm thấy đơn hàng phù hợp với bộ lọc' 
              : 'Chưa có đơn hàng nào được tạo'}
          </p>
          {!searchTerm && statusFilter === 'all' && (
            <Button onClick={onCreateOrder} className="mt-4">
              <Plus className="w-4 h-4 mr-2" />
              Tạo đơn hàng đầu tiên
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {sortedOrders.map((order) => (
            <div key={order.id} className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="font-semibold text-lg text-gray-900">
                      {order.id || order.erpnext_id}
                    </h3>
                    <StatusBadge 
                      status={order.status}
                    />
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-gray-600">
                    <div>
                      <p className="font-medium">Khách hàng:</p>
                      <p>{order.customer_name}</p>
                    </div>
                    <div>
                      <p className="font-medium">Ngày đặt hàng:</p>
                      <p>{new Date(order.transaction_date).toLocaleDateString('vi-VN')}</p>
                    </div>
                    <div>
                      <p className="font-medium">Ngày giao:</p>
                      <p>{new Date(order.delivery_date).toLocaleDateString('vi-VN')}</p>
                    </div>
                  </div>

                  {order.notes && (
                    <p className="mt-3 text-sm text-gray-500 italic">
                      {order.notes}
                    </p>
                  )}
                </div>

                <div className="ml-6 flex flex-col items-end gap-3">
                  <div className="text-right">
                    <p className="text-2xl font-bold text-gray-900">
                      {formatCurrency(order.grand_total)}
                    </p>
                    <p className="text-sm text-gray-500">
                      {order.total_qty} sản phẩm
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onViewOrder(order)}
                    >
                      <Eye className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDeleteOrder(order)}
                      disabled={deleteLoading}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}