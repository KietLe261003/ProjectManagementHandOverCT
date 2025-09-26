import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Filter, Eye, Edit, Send, CheckCircle, XCircle } from 'lucide-react';
import { usePurchaseRequests, PurchaseRequestService } from '@/services/purchase/purchaseRequestService';
import type { PurchaseRequest } from '@/types/Purchase';
import { Card } from '@/components/Card';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import ErrorLoading from '@/components/ErrorLoading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

const statusColors = {
  'Draft': 'bg-gray-100 text-gray-800',
  'Pending': 'bg-yellow-100 text-yellow-800',
  'Approved': 'bg-green-100 text-green-800',
  'Rejected': 'bg-red-100 text-red-800',
  'Cancelled': 'bg-gray-100 text-gray-600'
};

export const PurchaseRequestListPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [isPerformingAction, setIsPerformingAction] = useState<string | null>(null);

  // Build filters array for the API call
  const filters = [];
  if (statusFilter) {
    filters.push(['status', '=', statusFilter]);
  }
  if (searchTerm) {
    filters.push(['title', 'like', `%${searchTerm}%`]);
  }

  const { data: purchaseRequests, error, isLoading, mutate } = usePurchaseRequests(filters.length > 0 ? filters : undefined);

  const handleAction = async (action: string, name: string) => {
    setIsPerformingAction(name);
    try {
      let result;
      switch (action) {
        case 'submit':
          result = await PurchaseRequestService.submitPurchaseRequest(name);
          break;
        case 'approve':
          result = await PurchaseRequestService.approvePurchaseRequest(name);
          break;
        case 'reject':
          result = await PurchaseRequestService.rejectPurchaseRequest(name);
          break;
        case 'cancel':
          result = await PurchaseRequestService.cancelPurchaseRequest(name);
          break;
        default:
          return;
      }

      if (result.success) {
        toast.success(result.message);
        mutate(); // Refresh the data
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      toast.error('An error occurred while performing the action');
    } finally {
      setIsPerformingAction(null);
    }
  };

  const getAvailableActions = (purchaseRequest: PurchaseRequest) => {
    const actions = [];
    
    switch (purchaseRequest.status) {
      case 'Draft':
        actions.push({ key: 'submit', label: 'Submit', icon: Send, color: 'bg-blue-500 hover:bg-blue-600' });
        break;
      case 'Pending':
        actions.push({ key: 'approve', label: 'Approve', icon: CheckCircle, color: 'bg-green-500 hover:bg-green-600' });
        actions.push({ key: 'reject', label: 'Reject', icon: XCircle, color: 'bg-red-500 hover:bg-red-600' });
        break;
      case 'Approved':
        // Could add convert to PO/RFQ actions here
        break;
      default:
        break;
    }
    
    if (purchaseRequest.status !== 'Cancelled') {
      actions.push({ key: 'cancel', label: 'Cancel', icon: XCircle, color: 'bg-gray-500 hover:bg-gray-600' });
    }
    
    return actions;
  };

  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorLoading error={new Error(error.message || 'Failed to load purchase requests')} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Yêu cầu Mua hàng</h1>
          <p className="mt-1 text-sm text-gray-500">
            Quản lý các yêu cầu mua hàng từ các bộ phận
          </p>
        </div>
        <Link to="/purchase/request/new">
          <Button className="bg-blue-600 hover:bg-blue-700">
            <Plus className="h-4 w-4 mr-2" />
            Tạo mới
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Tìm kiếm theo tiêu đề..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Lọc theo trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Tất cả trạng thái</SelectItem>
              <SelectItem value="Draft">Nháp</SelectItem>
              <SelectItem value="Pending">Chờ duyệt</SelectItem>
              <SelectItem value="Approved">Đã duyệt</SelectItem>
              <SelectItem value="Rejected">Đã từ chối</SelectItem>
              <SelectItem value="Cancelled">Đã hủy</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-gray-400" />
            <span className="text-sm text-gray-500">
              {purchaseRequests?.length || 0} kết quả
            </span>
          </div>
        </div>
      </Card>

      {/* Purchase Requests List */}
      <div className="grid gap-4">
        {purchaseRequests?.map((purchaseRequest) => (
          <Card key={purchaseRequest.name} className="p-6 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h3 className="text-lg font-medium text-gray-900">
                    {purchaseRequest.title}
                  </h3>
                  <Badge className={statusColors[purchaseRequest.status]}>
                    {purchaseRequest.status === 'Draft' && 'Nháp'}
                    {purchaseRequest.status === 'Pending' && 'Chờ duyệt'}
                    {purchaseRequest.status === 'Approved' && 'Đã duyệt'}
                    {purchaseRequest.status === 'Rejected' && 'Đã từ chối'}
                    {purchaseRequest.status === 'Cancelled' && 'Đã hủy'}
                  </Badge>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm text-gray-600 mb-4">
                  <div>
                    <span className="font-medium">Mặt hàng:</span>
                    <div>{purchaseRequest.item_name}</div>
                  </div>
                  <div>
                    <span className="font-medium">Số lượng:</span>
                    <div>{purchaseRequest.qty}</div>
                  </div>
                  <div>
                    <span className="font-medium">Ngày cần:</span>
                    <div>{new Date(purchaseRequest.required_date).toLocaleDateString('vi-VN')}</div>
                  </div>
                  <div>
                    <span className="font-medium">Người yêu cầu:</span>
                    <div>{purchaseRequest.requested_by}</div>
                  </div>
                </div>

                <div className="text-xs text-gray-400">
                  Tạo ngày: {new Date(purchaseRequest.creation || '').toLocaleDateString('vi-VN')}
                </div>
              </div>

              <div className="flex items-center gap-2 ml-4">
                {/* View Button */}
                <Link to={`/purchase/request/${purchaseRequest.name}`}>
                  <Button variant="outline" size="sm">
                    <Eye className="h-4 w-4" />
                  </Button>
                </Link>

                {/* Edit Button - only for Draft status */}
                {purchaseRequest.status === 'Draft' && (
                  <Link to={`/purchase/request/${purchaseRequest.name}/edit`}>
                    <Button variant="outline" size="sm">
                      <Edit className="h-4 w-4" />
                    </Button>
                  </Link>
                )}

                {/* Action Buttons */}
                {getAvailableActions(purchaseRequest).map((action) => (
                  <Button
                    key={action.key}
                    size="sm"
                    className={`text-white ${action.color}`}
                    onClick={() => handleAction(action.key, purchaseRequest.name!)}
                    disabled={isPerformingAction === purchaseRequest.name}
                  >
                    {isPerformingAction === purchaseRequest.name ? (
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <action.icon className="h-4 w-4" />
                    )}
                  </Button>
                ))}
              </div>
            </div>
          </Card>
        ))}

        {!purchaseRequests?.length && (
          <Card className="p-8 text-center">
            <div className="text-gray-400 mb-2">
              <Plus className="h-12 w-12 mx-auto" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Chưa có yêu cầu mua hàng nào
            </h3>
            <p className="text-gray-500 mb-4">
              Tạo yêu cầu mua hàng đầu tiên để bắt đầu quy trình mua sắm
            </p>
            <Link to="/purchase/request/new">
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Tạo yêu cầu mua hàng
              </Button>
            </Link>
          </Card>
        )}
      </div>
    </div>
  );
};