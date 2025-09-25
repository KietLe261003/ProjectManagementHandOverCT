import { useState, useEffect } from 'react';
import { Package, Eye, ExternalLink, Calendar, User, Truck, AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFrappeGetDoc } from 'frappe-react-sdk';
import type { LocalOrder } from '@/types/erpnext';

interface PickListItem {
  name: string;
  creation: string;
  modified: string;
  owner: string;
  docstatus: number;
  company: string;
  purpose: string;
  customer: string;
  customer_name: string;
  status: string;
  delivery_status: string;
  per_delivered: number;
  for_qty: number;
}

interface PickListListProps {
  order: LocalOrder;
}

export function PickListList({ order }: PickListListProps) {
  const [selectedPickList, setSelectedPickList] = useState<string | null>(null);
  const [pickLists, setPickLists] = useState<PickListItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<any>(null);
  
  const {data: orderItem}=useFrappeGetDoc<LocalOrder>('Sales Order', order.erpnext_id);
  console.log('Order Item:', orderItem);

  // Custom fetch function to get Pick Lists for this Sales Order using ERPNext's reportview API
  const fetchPickLists = async () => {
    if (!order.erpnext_id) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      console.log('Fetching Pick Lists for Sales Order:', order.erpnext_id);
      
      // Use ERPNext's reportview API exactly like the UI does
      const reportViewUrl = `/api/method/frappe.desk.reportview.get`;
      
      // Prepare the form data exactly like the curl command
      const formData = new URLSearchParams();
      formData.append('doctype', 'Pick List');
      formData.append('fields', JSON.stringify([
        '`tabPick List`.`name`',
        '`tabPick List`.`owner`',
        '`tabPick List`.`creation`',
        '`tabPick List`.`modified`',
        '`tabPick List`.`modified_by`',
        '`tabPick List`.`docstatus`',
        '`tabPick List`.`company`',
        '`tabPick List`.`customer`',
        '`tabPick List`.`customer_name`',
        '`tabPick List`.`status`',
        '`tabPick List`.`delivery_status`',
        '`tabPick List`.`per_delivered`',
        '`tabPick List`.`purpose`',
        '`tabPick List`.`for_qty`'
      ]));
      formData.append('filters', JSON.stringify([
        ['Pick List Item', 'sales_order', '=', order.erpnext_id]
      ]));
      formData.append('order_by', '`tabPick List`.`modified` desc');
      formData.append('start', '0');
      formData.append('page_length', '100');
      formData.append('view', 'List');
      formData.append('group_by', '`tabPick List`.`name`');
      formData.append('with_comment_count', '1');
      
      const response = await fetch(reportViewUrl, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Frappe-Doctype': 'Pick List',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: formData
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch Pick Lists: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Reportview API response:', data);
      
      // Check if response is empty or has no data
      if (!data.message || (Array.isArray(data.message) && data.message.length === 0)) {
        console.log('No Pick Lists found for Sales Order:', order.erpnext_id);
        setPickLists([]);
        return;
      }
      
      // Extract Pick Lists from the response
      const pickListsData = data.message?.values || [];
      console.log('Pick Lists found:', pickListsData.length);
      
      if (pickListsData.length === 0) {
        setPickLists([]);
        return;
      }
      
      // Convert the array data to objects based on the keys
      const keys = data.message?.keys || [];
      const pickListObjects = pickListsData.map((values: any[]) => {
        const obj: any = {};
        keys.forEach((key: string, index: number) => {
          // Remove the table prefix and backticks from field names
          const cleanKey = key.replace(/`tab[^`]+`\.`([^`]+)`/, '$1');
          obj[cleanKey] = values[index];
        });
        return obj;
      });
      
      console.log('Processed Pick Lists:', pickListObjects);
      setPickLists(pickListObjects);
      
    } catch (err) {
      console.error('Error fetching Pick Lists:', err);
      setError(err);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch on mount and when order changes
  useEffect(() => {
    fetchPickLists();
  }, [order.erpnext_id]);

  const mutate = () => {
    fetchPickLists();
  };

  // Get status color and icon
  const getStatusInfo = (pickList: PickListItem) => {
    if (pickList.docstatus === 0) {
      return {
        color: 'text-orange-600 bg-orange-50',
        icon: <Clock className="w-4 h-4" />,
        text: 'Draft'
      };
    } else if (pickList.docstatus === 1) {
      if (pickList.delivery_status === 'Delivered') {
        return {
          color: 'text-green-600 bg-green-50',
          icon: <CheckCircle className="w-4 h-4" />,
          text: 'Delivered'
        };
      } else if (pickList.delivery_status === 'Partially Delivered') {
        return {
          color: 'text-blue-600 bg-blue-50',
          icon: <Truck className="w-4 h-4" />,
          text: 'Partially Delivered'
        };
      } else {
        return {
          color: 'text-blue-600 bg-blue-50',
          icon: <CheckCircle className="w-4 h-4" />,
          text: 'Submitted'
        };
      }
    } else {
      return {
        color: 'text-red-600 bg-red-50',
        icon: <AlertCircle className="w-4 h-4" />,
        text: 'Cancelled'
      };
    }
  };

  // Format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('vi-VN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Handle view Pick List in ERPNext
  const handleViewPickList = (pickListName: string) => {
    const baseUrl = import.meta.env.VITE_ERPNEXT_URL || '';
    const url = `${baseUrl}/app/pick-list/${pickListName}`;
    window.open(url, '_blank');
  };

  if (!order.erpnext_id) {
    return (
      <div className="bg-gray-50 rounded-lg p-6 text-center">
        <Package className="w-12 h-12 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-500">Đơn hàng chưa được đồng bộ với ERPNext</p>
        <p className="text-sm text-gray-400 mt-2">
          Cần có ERPNext ID để hiển thị Pick Lists
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 mb-4">
          <Package className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-medium text-gray-900">Pick Lists</h3>
        </div>
        <div className="space-y-3">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="bg-white border border-gray-200 rounded-lg p-4 animate-pulse">
              <div className="flex justify-between items-start mb-3">
                <div className="space-y-2 flex-1">
                  <div className="h-5 bg-gray-200 rounded w-1/3"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                </div>
                <div className="h-6 bg-gray-200 rounded w-20"></div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[...Array(4)].map((_, j) => (
                  <div key={j} className="space-y-1">
                    <div className="h-3 bg-gray-200 rounded w-2/3"></div>
                    <div className="h-4 bg-gray-200 rounded"></div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 rounded-lg p-6 text-center">
        <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
        <p className="text-red-600 font-medium">Lỗi khi tải Pick Lists</p>
        <p className="text-sm text-red-500 mt-2">{error?.message || error}</p>
        <Button
          onClick={() => mutate()}
          variant="outline"
          className="mt-4"
        >
          Thử lại
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Package className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-medium text-gray-900">Pick Lists</h3>
          <span className="bg-blue-100 text-blue-800 text-sm font-medium px-2.5 py-0.5 rounded">
            {pickLists?.length || 0}
          </span>
        </div>
        <Button
          onClick={() => mutate()}
          variant="outline"
          size="sm"
        >
          Refresh
        </Button>
      </div>

      {!pickLists || pickLists.length === 0 ? (
        <div className="bg-blue-50 rounded-lg p-8 text-center border border-blue-200">
          <Package className="w-12 h-12 text-blue-400 mx-auto mb-4" />
          <p className="text-blue-600 font-medium">Đơn hàng chưa có Pick List</p>
          <p className="text-sm text-blue-500 mt-2">
            Pick List sẽ được tạo khi cần chuẩn bị hàng để giao cho khách hàng
          </p>
          <p className="text-xs text-blue-400 mt-3">
            Sales Order: <span className="font-mono">{order.erpnext_id}</span>
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {pickLists.map((pickList) => {
            const statusInfo = getStatusInfo(pickList);
            
            return (
              <div 
                key={pickList.name}
                className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h4 className="font-medium text-gray-900">{pickList.name}</h4>
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${statusInfo.color}`}>
                        {statusInfo.icon}
                        {statusInfo.text}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">
                      Purpose: {pickList.purpose} • Customer: {pickList.customer_name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => handleViewPickList(pickList.name)}
                      variant="outline"
                      size="sm"
                    >
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Xem trong ERPNext
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <p className="text-gray-500 mb-1">
                      <Calendar className="w-4 h-4 inline mr-1" />
                      Ngày tạo
                    </p>
                    <p className="font-medium">{formatDate(pickList.creation)}</p>
                  </div>
                  <div>
                    <p className="text-gray-500 mb-1">
                      <User className="w-4 h-4 inline mr-1" />
                      Người tạo
                    </p>
                    <p className="font-medium">{pickList.owner}</p>
                  </div>
                  <div>
                    <p className="text-gray-500 mb-1">
                      <Truck className="w-4 h-4 inline mr-1" />
                      Delivery Status
                    </p>
                    <p className="font-medium">{pickList.delivery_status}</p>
                  </div>
                  <div>
                    <p className="text-gray-500 mb-1">
                      <Package className="w-4 h-4 inline mr-1" />
                      Delivered %
                    </p>
                    <p className="font-medium">{pickList.per_delivered}%</p>
                  </div>
                </div>

                {pickList.per_delivered > 0 && pickList.per_delivered < 100 && (
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="text-gray-600">Delivery Progress</span>
                      <span className="font-medium">{pickList.per_delivered}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${pickList.per_delivered}%` }}
                      ></div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}