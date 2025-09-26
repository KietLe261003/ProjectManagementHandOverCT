import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Edit, Send, CheckCircle, XCircle, FileText, Package } from 'lucide-react';
import { usePurchaseRequest, PurchaseRequestService } from '@/services/purchase/purchaseRequestService';
import { Card } from '@/components/Card';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import ErrorLoading from '@/components/ErrorLoading';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

const statusColors = {
  'Draft': 'bg-gray-100 text-gray-800',
  'Pending': 'bg-yellow-100 text-yellow-800',
  'Approved': 'bg-green-100 text-green-800',
  'Rejected': 'bg-red-100 text-red-800',
  'Cancelled': 'bg-gray-100 text-gray-600'
};

const statusLabels = {
  'Draft': 'Nháp',
  'Pending': 'Chờ duyệt',
  'Approved': 'Đã duyệt',
  'Rejected': 'Đã từ chối',
  'Cancelled': 'Đã hủy'
};

export const PurchaseRequestDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [isPerformingAction, setIsPerformingAction] = useState<string | null>(null);

  const { data: purchaseRequest, error, isLoading, mutate } = usePurchaseRequest(id || '');

  const handleAction = async (action: string) => {
    if (!purchaseRequest?.name) return;
    
    setIsPerformingAction(action);
    try {
      let result;
      switch (action) {
        case 'submit':
          result = await PurchaseRequestService.submitPurchaseRequest(purchaseRequest.name);
          break;
        case 'approve':
          result = await PurchaseRequestService.approvePurchaseRequest(purchaseRequest.name);
          break;
        case 'reject':
          result = await PurchaseRequestService.rejectPurchaseRequest(purchaseRequest.name);
          break;
        case 'cancel':
          result = await PurchaseRequestService.cancelPurchaseRequest(purchaseRequest.name);
          break;
        case 'convert_to_po':
          result = await PurchaseRequestService.convertToPurchaseOrder(purchaseRequest.name);
          break;
        case 'convert_to_rfq':
          result = await PurchaseRequestService.convertToRFQ(purchaseRequest.name);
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

  const getAvailableActions = () => {
    if (!purchaseRequest) return [];
    
    const actions = [];
    
    switch (purchaseRequest.status) {
      case 'Draft':
        actions.push({ 
          key: 'submit', 
          label: 'Gửi duyệt', 
          icon: Send, 
          color: 'bg-blue-500 hover:bg-blue-600',
          description: 'Gửi yêu cầu để phê duyệt'
        });
        break;
      case 'Pending':
        actions.push({ 
          key: 'approve', 
          label: 'Phê duyệt', 
          icon: CheckCircle, 
          color: 'bg-green-500 hover:bg-green-600',
          description: 'Phê duyệt yêu cầu mua hàng'
        });
        actions.push({ 
          key: 'reject', 
          label: 'Từ chối', 
          icon: XCircle, 
          color: 'bg-red-500 hover:bg-red-600',
          description: 'Từ chối yêu cầu mua hàng'
        });
        break;
      case 'Approved':
        actions.push({ 
          key: 'convert_to_po', 
          label: 'Tạo Đơn đặt hàng', 
          icon: FileText, 
          color: 'bg-purple-500 hover:bg-purple-600',
          description: 'Chuyển đổi thành đơn đặt hàng'
        });
        actions.push({ 
          key: 'convert_to_rfq', 
          label: 'Tạo Yêu cầu báo giá', 
          icon: Package, 
          color: 'bg-indigo-500 hover:bg-indigo-600',
          description: 'Chuyển đổi thành yêu cầu báo giá'
        });
        break;
      default:
        break;
    }
    
    if (purchaseRequest.status !== 'Cancelled') {
      actions.push({ 
        key: 'cancel', 
        label: 'Hủy', 
        icon: XCircle, 
        color: 'bg-gray-500 hover:bg-gray-600',
        description: 'Hủy yêu cầu mua hàng'
      });
    }
    
    return actions;
  };

  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorLoading error={new Error(error.message || 'Failed to load Purchase Request')} />;
  if (!purchaseRequest) return <ErrorLoading error={new Error('Purchase Request not found')} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            onClick={() => navigate('/purchase/requests')}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại
          </Button>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">
              Chi tiết Yêu cầu Mua hàng
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Mã: {purchaseRequest.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Edit Button - only for Draft status */}
          {purchaseRequest.status === 'Draft' && (
            <Link to={`/purchase/request/${purchaseRequest.name}/edit`}>
              <Button variant="outline">
                <Edit className="h-4 w-4 mr-2" />
                Chỉnh sửa
              </Button>
            </Link>
          )}

          {/* Status Badge */}
          <Badge className={statusColors[purchaseRequest.status]}>
            {statusLabels[purchaseRequest.status]}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Information */}
          <Card className="p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Thông tin cơ bản</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">
                  Tiêu đề
                </label>
                <p className="text-sm text-gray-900">{purchaseRequest.title}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">
                  Người yêu cầu
                </label>
                <p className="text-sm text-gray-900">{purchaseRequest.requested_by}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">
                  Bộ phận
                </label>
                <p className="text-sm text-gray-900">{purchaseRequest.department || 'Không xác định'}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">
                  Công ty
                </label>
                <p className="text-sm text-gray-900">{purchaseRequest.company}</p>
              </div>
            </div>
          </Card>

          {/* Item Information */}
          <Card className="p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Thông tin mặt hàng</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">
                  Mã mặt hàng
                </label>
                <p className="text-sm text-gray-900">{purchaseRequest.item_code || 'Không có'}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">
                  Tên mặt hàng
                </label>
                <p className="text-sm text-gray-900 font-medium">{purchaseRequest.item_name}</p>
              </div>
              {purchaseRequest.description && (
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-500 mb-1">
                    Mô tả
                  </label>
                  <p className="text-sm text-gray-900">{purchaseRequest.description}</p>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">
                  Số lượng
                </label>
                <p className="text-sm text-gray-900">{purchaseRequest.qty}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">
                  Ngày cần hàng
                </label>
                <p className="text-sm text-gray-900">
                  {new Date(purchaseRequest.required_date).toLocaleDateString('vi-VN')}
                </p>
              </div>
              {purchaseRequest.rate && (
                <div>
                  <label className="block text-sm font-medium text-gray-500 mb-1">
                    Đơn giá
                  </label>
                  <p className="text-sm text-gray-900 font-medium">
                    {purchaseRequest.rate.toLocaleString('vi-VN')} VND
                  </p>
                </div>
              )}
              {purchaseRequest.amount && (
                <div>
                  <label className="block text-sm font-medium text-gray-500 mb-1">
                    Thành tiền
                  </label>
                  <p className="text-sm text-gray-900 font-medium text-green-600">
                    {purchaseRequest.amount.toLocaleString('vi-VN')} VND
                  </p>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Actions Sidebar */}
        <div className="space-y-6">
          {/* Status Information */}
          <Card className="p-6">
            <h3 className="text-sm font-medium text-gray-900 mb-3">Thông tin trạng thái</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Trạng thái hiện tại:</span>
                <Badge className={statusColors[purchaseRequest.status]}>
                  {statusLabels[purchaseRequest.status]}
                </Badge>
              </div>
              <hr className="border-gray-200" />
              <div className="text-xs text-gray-400 space-y-1">
                <div>Tạo: {new Date(purchaseRequest.creation || '').toLocaleString('vi-VN')}</div>
                <div>Cập nhật: {new Date(purchaseRequest.modified || '').toLocaleString('vi-VN')}</div>
                {purchaseRequest.owner && <div>Người tạo: {purchaseRequest.owner}</div>}
              </div>
            </div>
          </Card>

          {/* Actions */}
          <Card className="p-6">
            <h3 className="text-sm font-medium text-gray-900 mb-3">Hành động</h3>
            <div className="space-y-2">
              {getAvailableActions().map((action) => (
                <Button
                  key={action.key}
                  onClick={() => handleAction(action.key)}
                  disabled={isPerformingAction === action.key}
                  className={`w-full justify-start text-white ${action.color}`}
                  size="sm"
                >
                  {isPerformingAction === action.key ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2" />
                  ) : (
                    <action.icon className="h-4 w-4 mr-2" />
                  )}
                  {action.label}
                </Button>
              ))}
              
              {getAvailableActions().length === 0 && (
                <p className="text-sm text-gray-500 text-center py-4">
                  Không có hành động khả dụng
                </p>
              )}
            </div>
          </Card>

          {/* Related Documents */}
          <Card className="p-6">
            <h3 className="text-sm font-medium text-gray-900 mb-3">Tài liệu liên quan</h3>
            <div className="space-y-2">
              <p className="text-sm text-gray-500">
                Chưa có tài liệu liên quan
              </p>
              {/* Here you would show related Purchase Orders, RFQs, etc. */}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};