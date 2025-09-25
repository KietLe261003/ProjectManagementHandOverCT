import { useState, useEffect } from 'react';
import { Truck, ExternalLink, Calendar, User, Package, AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { LocalOrder } from '@/types/erpnext';

interface DeliveryNoteItem {
  name: string;
  creation: string;
  modified: string;
  owner: string;
  docstatus: number;
  company: string;
  customer: string;
  customer_name: string;
  status: string;
  lr_no: string;
  lr_date: string;
  transporter_name: string;
  per_billed: number;
  per_installed: number;
  posting_date: string;
  posting_time: string;
}

interface DeliveryNoteListProps {
  order: LocalOrder;
}

export function DeliveryNoteList({ order }: DeliveryNoteListProps) {
  const [deliveryNotes, setDeliveryNotes] = useState<DeliveryNoteItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<any>(null);

  // Custom fetch function to get Delivery Notes for this Sales Order using ERPNext's reportview API
  const fetchDeliveryNotes = async () => {
    if (!order.erpnext_id) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      console.log('Fetching Delivery Notes for Sales Order:', order.erpnext_id);
      
      // Use ERPNext's reportview API exactly like the UI does
      const reportViewUrl = `/api/method/frappe.desk.reportview.get`;
      
      // Prepare the form data exactly like the curl command
      const formData = new URLSearchParams();
      formData.append('doctype', 'Delivery Note');
      formData.append('fields', JSON.stringify([
        '`tabDelivery Note`.`name`',
        '`tabDelivery Note`.`owner`',
        '`tabDelivery Note`.`creation`',
        '`tabDelivery Note`.`modified`',
        '`tabDelivery Note`.`modified_by`',
        '`tabDelivery Note`.`docstatus`',
        '`tabDelivery Note`.`company`',
        '`tabDelivery Note`.`customer`',
        '`tabDelivery Note`.`customer_name`',
        '`tabDelivery Note`.`status`',
        '`tabDelivery Note`.`lr_no`',
        '`tabDelivery Note`.`lr_date`',
        '`tabDelivery Note`.`transporter_name`',
        '`tabDelivery Note`.`per_billed`',
        '`tabDelivery Note`.`per_installed`',
        '`tabDelivery Note`.`posting_date`',
        '`tabDelivery Note`.`posting_time`'
      ]));
      formData.append('filters', JSON.stringify([
        ['Delivery Note Item', 'against_sales_order', '=', order.erpnext_id]
      ]));
      formData.append('order_by', '`tabDelivery Note`.`modified` desc');
      formData.append('start', '0');
      formData.append('page_length', '100');
      formData.append('view', 'List');
      formData.append('group_by', '`tabDelivery Note`.`name`');
      formData.append('with_comment_count', '1');
      
      const response = await fetch(reportViewUrl, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Frappe-Doctype': 'Delivery Note',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: formData
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch Delivery Notes: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Reportview API response:', data);
      
      // Check if response is empty or has no data
      if (!data.message || (Array.isArray(data.message) && data.message.length === 0)) {
        console.log('No Delivery Notes found for Sales Order:', order.erpnext_id);
        setDeliveryNotes([]);
        return;
      }
      
      // Extract Delivery Notes from the response
      const deliveryNotesData = data.message?.values || [];
      console.log('Delivery Notes found:', deliveryNotesData.length);
      
      if (deliveryNotesData.length === 0) {
        console.log('No Delivery Notes found for Sales Order:', order.erpnext_id);
        setDeliveryNotes([]);
        return;
      }
      
      // Convert the array data to objects based on the keys
      const keys = data.message?.keys || [];
      const deliveryNoteObjects = deliveryNotesData.map((values: any[]) => {
        const obj: any = {};
        keys.forEach((key: string, index: number) => {
          // Remove the table prefix and backticks from field names
          const cleanKey = key.replace(/`tab[^`]+`\.`([^`]+)`/, '$1');
          obj[cleanKey] = values[index];
        });
        return obj;
      });
      
      console.log('Processed Delivery Notes:', deliveryNoteObjects);
      setDeliveryNotes(deliveryNoteObjects);
      
    } catch (err) {
      console.error('Error fetching Delivery Notes:', err);
      setError(err);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch on mount and when order changes
  useEffect(() => {
    fetchDeliveryNotes();
  }, [order.erpnext_id]);

  const mutate = () => {
    fetchDeliveryNotes();
  };

  // Get status color and icon
  const getStatusInfo = (deliveryNote: DeliveryNoteItem) => {
    if (deliveryNote.docstatus === 0) {
      return {
        color: 'text-orange-600 bg-orange-50',
        icon: <Clock className="w-4 h-4" />,
        text: 'Draft'
      };
    } else if (deliveryNote.docstatus === 1) {
      if (deliveryNote.status === 'Completed') {
        return {
          color: 'text-green-600 bg-green-50',
          icon: <CheckCircle className="w-4 h-4" />,
          text: 'Completed'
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



  // Handle view Delivery Note in ERPNext
  const handleViewDeliveryNote = (deliveryNoteName: string) => {
    const baseUrl = import.meta.env.VITE_ERPNEXT_URL || '';
    const url = `${baseUrl}/app/delivery-note/${deliveryNoteName}`;
    window.open(url, '_blank');
  };

  if (!order.erpnext_id) {
    return (
      <div className="bg-gray-50 rounded-lg p-6 text-center">
        <Truck className="w-12 h-12 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-500">Đơn hàng chưa được đồng bộ với ERPNext</p>
        <p className="text-sm text-gray-400 mt-2">
          Cần có ERPNext ID để hiển thị Delivery Notes
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 mb-4">
          <Truck className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-medium text-gray-900">Delivery Notes</h3>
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
        <p className="text-red-600 font-medium">Lỗi khi tải Delivery Notes</p>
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
          <Truck className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-medium text-gray-900">Delivery Notes</h3>
          <span className="bg-blue-100 text-blue-800 text-sm font-medium px-2.5 py-0.5 rounded">
            {deliveryNotes?.length || 0}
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

      {!deliveryNotes || deliveryNotes.length === 0 ? (
        <div className="bg-blue-50 rounded-lg p-8 text-center border border-blue-200">
          <Truck className="w-12 h-12 text-blue-400 mx-auto mb-4" />
          <p className="text-blue-600 font-medium">Đơn hàng chưa có Delivery Note</p>
          <p className="text-sm text-blue-500 mt-2">
            Delivery Note sẽ được tạo khi cần giao hàng cho khách hàng
          </p>
          <p className="text-xs text-blue-400 mt-3">
            Sales Order: <span className="font-mono">{order.erpnext_id}</span>
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {deliveryNotes.map((deliveryNote) => {
            const statusInfo = getStatusInfo(deliveryNote);
            
            return (
              <div 
                key={deliveryNote.name}
                className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h4 className="font-medium text-gray-900">{deliveryNote.name}</h4>
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${statusInfo.color}`}>
                        {statusInfo.icon}
                        {statusInfo.text}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">
                      Customer: {deliveryNote.customer_name}
                      {deliveryNote.lr_no && ` • LR: ${deliveryNote.lr_no}`}
                      {deliveryNote.transporter_name && ` • ${deliveryNote.transporter_name}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => handleViewDeliveryNote(deliveryNote.name)}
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
                      Posting Date
                    </p>
                    <p className="font-medium">{deliveryNote.posting_date}</p>
                  </div>
                  <div>
                    <p className="text-gray-500 mb-1">
                      <User className="w-4 h-4 inline mr-1" />
                      Người tạo
                    </p>
                    <p className="font-medium">{deliveryNote.owner}</p>
                  </div>
                  <div>
                    <p className="text-gray-500 mb-1">
                      <Package className="w-4 h-4 inline mr-1" />
                      Billed %
                    </p>
                    <p className="font-medium">{deliveryNote.per_billed}%</p>
                  </div>
                  <div>
                    <p className="text-gray-500 mb-1">
                      <CheckCircle className="w-4 h-4 inline mr-1" />
                      Installed %
                    </p>
                    <p className="font-medium">{deliveryNote.per_installed}%</p>
                  </div>
                </div>

                {deliveryNote.per_billed > 0 && deliveryNote.per_billed < 100 && (
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="text-gray-600">Billing Progress</span>
                      <span className="font-medium">{deliveryNote.per_billed}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-green-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${deliveryNote.per_billed}%` }}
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