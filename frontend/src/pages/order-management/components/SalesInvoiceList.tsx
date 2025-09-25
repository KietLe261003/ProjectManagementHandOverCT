import { useState, useEffect } from 'react';
import { Receipt, Eye, Download, Calendar, DollarSign, AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import type { LocalOrder } from '../../../types/erpnext';
import { formatCurrency } from '../../../utils/formatCurrency';

interface SalesInvoice {
  name: string;
  posting_date: string;
  due_date?: string;
  customer: string;
  customer_name: string;
  grand_total: number;
  outstanding_amount: number;
  status: 'Draft' | 'Submitted' | 'Paid' | 'Cancelled';
  docstatus: number;
}

interface SalesInvoiceListProps {
  order: LocalOrder;
}

export function SalesInvoiceList({ order }: SalesInvoiceListProps) {
  const [salesInvoices, setSalesInvoices] = useState<SalesInvoice[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<any>(null);

  // Custom fetch function to get Sales Invoices for this Sales Order using ERPNext's reportview API
  const fetchSalesInvoices = async () => {
    if (!order.erpnext_id) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      console.log('Fetching Sales Invoices for Sales Order:', order.erpnext_id);
      
      // Use ERPNext's reportview API exactly like the curl command
      const reportViewUrl = `/api/method/frappe.desk.reportview.get`;
      
      // Prepare the form data exactly like the curl command
      const formData = new URLSearchParams();
      formData.append('doctype', 'Sales Invoice');
      formData.append('fields', JSON.stringify([
        '`tabSales Invoice`.`name`',
        '`tabSales Invoice`.`posting_date`',
        '`tabSales Invoice`.`due_date`',
        '`tabSales Invoice`.`customer`',
        '`tabSales Invoice`.`customer_name`',
        '`tabSales Invoice`.`grand_total`',
        '`tabSales Invoice`.`outstanding_amount`',
        '`tabSales Invoice`.`status`',
        '`tabSales Invoice`.`docstatus`'
      ]));
      formData.append('filters', JSON.stringify([
        ['Sales Invoice Item', 'sales_order', '=', order.erpnext_id]
      ]));
      formData.append('order_by', '`tabSales Invoice`.`posting_date` desc');
      formData.append('start', '0');
      formData.append('page_length', '100');
      formData.append('view', 'List');
      formData.append('group_by', '`tabSales Invoice`.`name`');
      formData.append('with_comment_count', '1');
      
      const response = await fetch(reportViewUrl, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Frappe-Doctype': 'Sales Invoice',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: formData
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch Sales Invoices: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Reportview API response:', data);
      
      // Check if response is empty or has no data
      if (!data.message || (Array.isArray(data.message) && data.message.length === 0)) {
        console.log('No Sales Invoices found for Sales Order:', order.erpnext_id);
        setSalesInvoices([]);
        return;
      }
      
      // Extract Sales Invoices from the response
      const salesInvoicesData = data.message?.values || [];
      console.log('Sales Invoices found:', salesInvoicesData.length);
      
      if (salesInvoicesData.length === 0) {
        console.log('No Sales Invoices found for Sales Order:', order.erpnext_id);
        setSalesInvoices([]);
        return;
      }
      
      // Convert the array data to objects based on the keys
      const keys = data.message?.keys || [];
      const salesInvoiceObjects = salesInvoicesData.map((values: any[]) => {
        const obj: any = {};
        keys.forEach((key: string, index: number) => {
          // Remove the table prefix and backticks from field names
          const cleanKey = key.replace(/`tab[^`]+`\.`([^`]+)`/, '$1');
          obj[cleanKey] = values[index];
        });
        return obj;
      });
      
      console.log('Processed Sales Invoices:', salesInvoiceObjects);
      setSalesInvoices(salesInvoiceObjects);
      
    } catch (err) {
      console.error('Error fetching Sales Invoices:', err);
      setError(err);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch on mount and when order changes
  useEffect(() => {
    fetchSalesInvoices();
  }, [order.erpnext_id]);

  const mutate = () => {
    fetchSalesInvoices();
  };

  // Get status color and icon
  const getStatusInfo = (invoice: any) => {
    if (invoice.docstatus === 0) {
      return {
        color: 'text-orange-600 bg-orange-50',
        icon: <Clock className="w-4 h-4" />,
        text: 'Draft'
      };
    } else if (invoice.docstatus === 1) {
      // For submitted invoices, check detailed status
      if (invoice.status === 'Paid' || (invoice.outstanding_amount === 0 && invoice.grand_total > 0)) {
        return {
          color: 'text-green-600 bg-green-50',
          icon: <CheckCircle className="w-4 h-4" />,
          text: 'Paid'
        };
      } else if (invoice.outstanding_amount > 0) {
        // Check if overdue
        const dueDate = invoice.due_date ? new Date(invoice.due_date) : null;
        const today = new Date();
        if (dueDate && dueDate < today) {
          return {
            color: 'text-red-600 bg-red-50',
            icon: <AlertCircle className="w-4 h-4" />,
            text: 'Overdue'
          };
        } else {
          return {
            color: 'text-yellow-600 bg-yellow-50',
            icon: <Clock className="w-4 h-4" />,
            text: 'Unpaid'
          };
        }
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

  // Handle view Sales Invoice in ERPNext
  const handleViewInvoice = (invoiceName: string) => {
    const baseUrl = (import.meta as any).env.VITE_ERPNEXT_URL || '';
    const url = `${baseUrl}/app/sales-invoice/${invoiceName}`;
    window.open(url, '_blank');
  };

  const handleDownloadInvoice = (invoiceName: string) => {
    console.log('Download Sales Invoice:', invoiceName);
    // Implement download logic  
    window.open(`/api/method/frappe.utils.print_format.download_pdf?doctype=Sales%20Invoice&name=${invoiceName}&format=Standard&no_letterhead=0`, '_blank');
  };


  if (!order.erpnext_id) {
    return (
      <div className="bg-gray-50 rounded-lg p-6 text-center">
        <Receipt className="w-12 h-12 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-500">Đơn hàng chưa được đồng bộ với ERPNext</p>
        <p className="text-sm text-gray-400 mt-2">
          Cần có ERPNext ID để hiển thị Sales Invoices
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 mb-4">
          <Receipt className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-medium text-gray-900">Sales Invoices</h3>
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
        <p className="text-red-600 font-medium">Lỗi khi tải Sales Invoices</p>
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
          <Receipt className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-medium text-gray-900">Sales Invoices</h3>
          <span className="bg-blue-100 text-blue-800 text-sm font-medium px-2.5 py-0.5 rounded">
            {salesInvoices?.length || 0}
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

      {!salesInvoices || salesInvoices.length === 0 ? (
        <div className="bg-gray-50 rounded-lg p-8 text-center">
          <Receipt className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h4 className="text-lg font-medium text-gray-900 mb-2">Chưa có Sales Invoice</h4>
          <p className="text-gray-500">Sales Invoices created from this order will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {salesInvoices.map((invoice) => {
            const statusInfo = getStatusInfo(invoice);
            
            return (
              <div
                key={invoice.name}
                className="border border-gray-200 rounded-lg p-4 hover:shadow-sm transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h4 className="font-medium text-gray-900">{invoice.name}</h4>
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${statusInfo.color}`}>
                        {statusInfo.icon}
                        {statusInfo.text}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        <div>
                          <p className="text-gray-600">Posting Date</p>
                          <p className="font-medium">
                            {new Date(invoice.posting_date).toLocaleDateString('vi-VN')}
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-gray-400" />
                        <div>
                          <p className="text-gray-600">Grand Total</p>
                          <p className="font-medium text-green-600">
                            {formatCurrency(invoice.grand_total)}
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-gray-400" />
                        <div>
                          <p className="text-gray-600">Outstanding</p>
                          <p className={`font-medium ${invoice.outstanding_amount > 0 ? 'text-red-600' : 'text-green-600'}`}>
                            {formatCurrency(invoice.outstanding_amount)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {invoice.due_date && (
                      <div className="mt-2 text-sm">
                        <span className="text-gray-600">Due Date: </span>
                        <span className={`font-medium ${new Date(invoice.due_date) < new Date() && invoice.outstanding_amount > 0 ? 'text-red-600' : 'text-gray-900'}`}>
                          {new Date(invoice.due_date).toLocaleDateString('vi-VN')}
                          {new Date(invoice.due_date) < new Date() && invoice.outstanding_amount > 0 && (
                            <span className="ml-1 text-red-600">(Overdue)</span>
                          )}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 ml-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleViewInvoice(invoice.name)}
                    >
                      <Eye className="w-4 h-4 mr-1" />
                      View
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDownloadInvoice(invoice.name)}
                    >
                      <Download className="w-4 h-4 mr-1" />
                      PDF
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
