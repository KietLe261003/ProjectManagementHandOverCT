import React from 'react';
import { Link } from 'react-router-dom';
import { 
  FileText, 
  ShoppingCart, 
  Package, 
  Receipt, 
  CreditCard,
  TrendingUp,
  Clock,
  CheckCircle,
  XCircle,
  Plus
} from 'lucide-react';
import { usePurchaseRequests } from '@/services/purchase/purchaseRequestService';
import { Card } from '@/components/Card';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const purchaseModules = [
  {
    name: 'Yêu cầu Mua hàng',
    description: 'Quản lý yêu cầu mua sắm từ các bộ phận',
    icon: FileText,
    href: '/purchase/requests',
    color: 'bg-blue-500',
    count: 'requests'
  },
  {
    name: 'Yêu cầu Báo giá',
    description: 'Gửi yêu cầu báo giá cho nhà cung cấp',
    icon: Package,
    href: '/purchase/rfq',
    color: 'bg-purple-500',
    count: 'rfqs'
  },
  {
    name: 'Đơn đặt hàng',
    description: 'Quản lý đơn đặt hàng với nhà cung cấp',
    icon: ShoppingCart,
    href: '/purchase/orders',
    color: 'bg-green-500',
    count: 'orders'
  },
  {
    name: 'Phiếu Nhập kho',
    description: 'Ghi nhận hàng hóa nhập về kho',
    icon: Receipt,
    href: '/purchase/receipts',
    color: 'bg-orange-500',
    count: 'receipts'
  },
  {
    name: 'Hóa đơn Mua hàng',
    description: 'Quản lý hóa đơn và thanh toán',
    icon: CreditCard,
    href: '/purchase/invoices',
    color: 'bg-red-500',
    count: 'invoices'
  }
];

const statusCards = [
  {
    title: 'Chờ duyệt',
    count: 0,
    icon: Clock,
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-50',
    borderColor: 'border-yellow-200'
  },
  {
    title: 'Đã duyệt',
    count: 0,
    icon: CheckCircle,
    color: 'text-green-600',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-200'
  },
  {
    title: 'Đã từ chối',
    count: 0,
    icon: XCircle,
    color: 'text-red-600',
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200'
  },
  {
    title: 'Tổng yêu cầu',
    count: 0,
    icon: TrendingUp,
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200'
  }
];

export const PurchaseHomePage: React.FC = () => {
  const { data: purchaseRequests, isLoading } = usePurchaseRequests();

  // Calculate status counts
  const statusCounts = React.useMemo(() => {
    if (!purchaseRequests) return { pending: 0, approved: 0, rejected: 0, total: 0 };
    
    return {
      pending: purchaseRequests.filter(pr => pr.status === 'Pending').length,
      approved: purchaseRequests.filter(pr => pr.status === 'Approved').length,
      rejected: purchaseRequests.filter(pr => pr.status === 'Rejected').length,
      total: purchaseRequests.length
    };
  }, [purchaseRequests]);

  // Update status cards with actual counts
  const updatedStatusCards = statusCards.map(card => ({
    ...card,
    count: card.title === 'Chờ duyệt' ? statusCounts.pending :
           card.title === 'Đã duyệt' ? statusCounts.approved :
           card.title === 'Đã từ chối' ? statusCounts.rejected :
           statusCounts.total
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Module Mua hàng</h1>
          <p className="mt-1 text-sm text-gray-500">
            Quản lý toàn bộ quy trình mua sắm của doanh nghiệp
          </p>
        </div>
        <Link to="/purchase/request/new">
          <Button className="bg-blue-600 hover:bg-blue-700">
            <Plus className="h-4 w-4 mr-2" />
            Tạo yêu cầu mua hàng
          </Button>
        </Link>
      </div>

      {/* Status Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {updatedStatusCards.map((card, index) => (
          <Card key={index} className={`p-6 ${card.bgColor} ${card.borderColor} border`}>
            <div className="flex items-center">
              <div className={`p-2 rounded-md ${card.bgColor}`}>
                <card.icon className={`h-6 w-6 ${card.color}`} />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">{card.title}</p>
                <p className={`text-2xl font-semibold ${card.color}`}>
                  {isLoading ? '...' : card.count}
                </p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Purchase Modules */}
      <div>
        <h2 className="text-lg font-medium text-gray-900 mb-4">Chức năng chính</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {purchaseModules.map((module, index) => (
            <Link key={index} to={module.href}>
              <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer group">
                <div className="flex items-center space-x-4">
                  <div className={`p-3 rounded-lg ${module.color} text-white group-hover:scale-110 transition-transform`}>
                    <module.icon className="h-6 w-6" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-medium text-gray-900 group-hover:text-blue-600 transition-colors">
                      {module.name}
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">
                      {module.description}
                    </p>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent Purchase Requests */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-medium text-gray-900">Yêu cầu mua hàng gần đây</h2>
          <Link to="/purchase/requests">
            <Button variant="outline" size="sm">
              Xem tất cả
            </Button>
          </Link>
        </div>
        
        {isLoading ? (
          <LoadingSpinner />
        ) : (
          <div className="space-y-3">
            {purchaseRequests?.slice(0, 5).map((pr) => (
              <Card key={pr.name} className="p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <h4 className="font-medium text-gray-900">{pr.title}</h4>
                      <Badge 
                        className={
                          pr.status === 'Draft' ? 'bg-gray-100 text-gray-800' :
                          pr.status === 'Pending' ? 'bg-yellow-100 text-yellow-800' :
                          pr.status === 'Approved' ? 'bg-green-100 text-green-800' :
                          pr.status === 'Rejected' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-600'
                        }
                      >
                        {pr.status === 'Draft' && 'Nháp'}
                        {pr.status === 'Pending' && 'Chờ duyệt'}
                        {pr.status === 'Approved' && 'Đã duyệt'}
                        {pr.status === 'Rejected' && 'Đã từ chối'}
                        {pr.status === 'Cancelled' && 'Đã hủy'}
                      </Badge>
                    </div>
                    <div className="text-sm text-gray-500 mt-1 grid grid-cols-3 gap-4">
                      <span>Mặt hàng: {pr.item_name}</span>
                      <span>SL: {pr.qty}</span>
                      <span>Người yêu cầu: {pr.requested_by}</span>
                    </div>
                  </div>
                  <Link to={`/purchase/request/${pr.name}`}>
                    <Button variant="outline" size="sm">
                      Xem
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
            
            {!purchaseRequests?.length && (
              <Card className="p-8 text-center">
                <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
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
        )}
      </div>
    </div>
  );
};