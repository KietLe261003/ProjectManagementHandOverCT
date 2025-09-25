import React, { useState, useEffect } from 'react';
import { X, Calendar, Receipt, Plus, Trash2, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { LocalOrder } from '@/types/erpnext';
import { formatCurrency } from '@/utils/formatCurrency';
import { salesInvoiceService, type SalesInvoiceData as ERPSalesInvoiceData } from '@/services/salesInvoiceService';

interface SalesInvoiceFormProps {
  order: LocalOrder;
  onClose: () => void;
  onSave: (salesInvoice: any) => void;
}

interface SalesInvoiceItem {
  item_code: string;
  item_name: string;
  description?: string;
  qty: number;
  uom: string;
  rate: number;
  amount: number;
  warehouse?: string;
}

interface SalesInvoiceData {
  series: string;
  date: string;
  customer: string;
  customer_name: string;
  posting_time: string;
  payment_due_date: string;
  include_payment: boolean;
  is_return: boolean;
  is_rate_adjustment: boolean;
  items: SalesInvoiceItem[];
  total_qty: number;
  total: number;
  taxes_total: number;
  grand_total: number;
  tax_category: string;
  shipping_rule: string;
  incoterm: string;
}

export function SalesInvoiceForm({ order, onClose, onSave }: SalesInvoiceFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [salesInvoice, setSalesInvoice] = useState<SalesInvoiceData>({
    series: 'ACC-SINV-YYYY-',
    date: new Date().toISOString().split('T')[0],
    customer: order.customer,
    customer_name: order.customer_name,
    posting_time: new Date().toLocaleTimeString('en-GB', { hour12: false }),
    payment_due_date: new Date().toISOString().split('T')[0],
    include_payment: false,
    is_return: false,
    is_rate_adjustment: false,
    items: order.items.map(item => ({
      item_code: item.item_code,
      item_name: item.item_name,
      description: item.description,
      qty: item.qty,
      uom: item.uom,
      rate: item.rate,
      amount: item.amount,
      warehouse: item.warehouse
    })),
    total_qty: order.total_qty,
    total: order.total,
    taxes_total: order.taxes_total,
    grand_total: order.grand_total,
    tax_category: '',
    shipping_rule: '',
    incoterm: ''
  });

  // Recalculate totals when items change
  useEffect(() => {
    const total_qty = salesInvoice.items.reduce((sum, item) => sum + item.qty, 0);
    const total = salesInvoice.items.reduce((sum, item) => sum + item.amount, 0);
    const taxes_total = total * 0.1; // 10% tax - adjust as needed
    const grand_total = total + taxes_total;

    setSalesInvoice(prev => ({
      ...prev,
      total_qty,
      total,
      taxes_total,
      grand_total
    }));
  }, [salesInvoice.items]);

  const handleItemChange = (index: number, field: keyof SalesInvoiceItem, value: any) => {
    const updatedItems = [...salesInvoice.items];
    updatedItems[index] = {
      ...updatedItems[index],
      [field]: value
    };

    // Recalculate amount if qty or rate changes
    if (field === 'qty' || field === 'rate') {
      updatedItems[index].amount = updatedItems[index].qty * updatedItems[index].rate;
    }

    setSalesInvoice(prev => ({
      ...prev,
      items: updatedItems
    }));
  };

  const addItem = () => {
    const newItem: SalesInvoiceItem = {
      item_code: '',
      item_name: '',
      description: '',
      qty: 1,
      uom: 'Nos',
      rate: 0,
      amount: 0,
      warehouse: ''
    };

    setSalesInvoice(prev => ({
      ...prev,
      items: [...prev.items, newItem]
    }));
  };

  const removeItem = (index: number) => {
    setSalesInvoice(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (!order.erpnext_id) {
        throw new Error('Sales Order ID không tồn tại');
      }

      // Prepare the Sales Invoice data for ERPNext
      const invoiceData: ERPSalesInvoiceData = {
        naming_series: salesInvoice.series,
        posting_date: salesInvoice.date,
        customer: salesInvoice.customer,
        customer_name: salesInvoice.customer_name,
        posting_time: salesInvoice.posting_time,
        due_date: salesInvoice.payment_due_date,
        include_payment: salesInvoice.include_payment ? 1 : 0,
        is_return: salesInvoice.is_return ? 1 : 0,
        is_debit_note: salesInvoice.is_rate_adjustment ? 1 : 0,
        items: salesInvoice.items.map(item => ({
          item_code: item.item_code,
          item_name: item.item_name,
          description: item.description,
          qty: item.qty,
          uom: item.uom,
          rate: item.rate,
          amount: item.amount,
          warehouse: item.warehouse,
          sales_order: order.erpnext_id // Link to Sales Order for proper relationship
        })),
        taxes_and_charges_template: salesInvoice.tax_category,
        shipping_rule: salesInvoice.shipping_rule,
        incoterm: salesInvoice.incoterm
      };

      console.log('Creating Sales Invoice with data:', invoiceData);

      // Try creating Sales Invoice directly instead of using mapper
      let result;
      try {
        console.log('Trying direct Sales Invoice creation...');
        result = await salesInvoiceService.createSalesInvoiceDirect(invoiceData);
      } catch (directError) {
        console.warn('Direct creation failed, trying mapper:', directError);
        
        // Fallback to mapper API with correct format
        try {
          result = await salesInvoiceService.createFromSalesOrder(order.erpnext_id, invoiceData);
        } catch (mapperError) {
          console.error('Mapper also failed:', mapperError);
          
          // Last resort: try alternative API format
          const response = await fetch('/api/method/erpnext.selling.doctype.sales_order.sales_order.make_sales_invoice', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
              'X-Frappe-CSRF-Token': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
            },
            credentials: 'include',
            body: JSON.stringify({
              source_name: order.erpnext_id,
              target_doc: invoiceData
            })
          });

          if (!response.ok) {
            const errorText = await response.text();
            console.error('Alternative API error response:', errorText);
            throw new Error(`HTTP ${response.status}: ${errorText}`);
          }

          result = await response.json();
        }
      }

      console.log('Sales Invoice created successfully:', result);
      
      onSave(result);
      alert('Sales Invoice đã được tạo thành công!');
      onClose();
    } catch (error: any) {
      console.error('Error creating Sales Invoice:', error);
      alert(`Có lỗi xảy ra khi tạo Sales Invoice: ${error.message || error}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Receipt className="w-6 h-6 text-blue-600" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                New Sales Invoice For Order {order.erpnext_id}
              </h2>
              <p className="text-sm text-orange-600">
                Not Saved
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              onClick={onClose}
              variant="outline"
            >
              <X className="w-4 h-4 mr-2" />
              Close
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={isLoading}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
                  Creating...
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4 mr-2" />
                  Create Sales Invoice
                </>
              )}
            </Button>
          </div>
        </div>

        <form className="p-6 space-y-6">
            {/* Basic Info */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label htmlFor="series">Series *</Label>
                <select
                  id="series"
                  value={salesInvoice.series}
                  onChange={(e) => setSalesInvoice(prev => ({ ...prev, series: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="ACC-SINV-YYYY-">ACC-SINV-YYYY-</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="date">Date *</Label>
                <div className="relative">
                  <Input
                    id="date"
                    type="date"
                    value={salesInvoice.date}
                    onChange={(e) => setSalesInvoice(prev => ({ ...prev, date: e.target.value }))}
                    className="pr-10"
                  />
                  <Calendar className="absolute right-3 top-2.5 h-4 w-4 text-gray-400" />
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="include_payment"
                    checked={salesInvoice.include_payment}
                    onChange={(e) => setSalesInvoice(prev => ({ ...prev, include_payment: e.target.checked }))}
                    className="rounded border-gray-300"
                  />
                  <Label htmlFor="include_payment" className="text-sm">Include Payment (POS)</Label>
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="is_return"
                    checked={salesInvoice.is_return}
                    onChange={(e) => setSalesInvoice(prev => ({ ...prev, is_return: e.target.checked }))}
                    className="rounded border-gray-300"
                  />
                  <Label htmlFor="is_return" className="text-sm">Is Return (Credit Note)</Label>
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="is_rate_adjustment"
                    checked={salesInvoice.is_rate_adjustment}
                    onChange={(e) => setSalesInvoice(prev => ({ ...prev, is_rate_adjustment: e.target.checked }))}
                    className="rounded border-gray-300"
                  />
                  <Label htmlFor="is_rate_adjustment" className="text-sm">Is Rate Adjustment Entry (Debit Note)</Label>
                </div>
              </div>
            </div>

            {/* Customer Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="customer">Customer</Label>
                <Input
                  id="customer"
                  value={salesInvoice.customer_name}
                  disabled
                  className="bg-gray-50"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="posting_time">Posting Time</Label>
                  <Input
                    id="posting_time"
                    type="time"
                    value={salesInvoice.posting_time}
                    onChange={(e) => setSalesInvoice(prev => ({ ...prev, posting_time: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="payment_due_date">Payment Due Date *</Label>
                  <Input
                    id="payment_due_date"
                    type="date"
                    value={salesInvoice.payment_due_date}
                    onChange={(e) => setSalesInvoice(prev => ({ ...prev, payment_due_date: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            {/* Items Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-gray-900">Items</h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addItem}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Row
                </Button>
              </div>

              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          #
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Item
                        </th>
                        <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Quantity
                        </th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Rate (VND)
                        </th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Amount (VND)
                        </th>
                        <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {salesInvoice.items.map((item, index) => (
                        <tr key={index}>
                          <td className="px-3 py-2 text-sm text-gray-900">
                            {index + 1}
                          </td>
                          <td className="px-3 py-2">
                            <div>
                              <p className="font-medium text-sm">{item.item_name}</p>
                              <p className="text-xs text-gray-500">{item.item_code}</p>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center">
                            <span className="text-sm font-medium">
                              {item.qty} {item.uom}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Input
                              type="number"
                              value={item.rate}
                              onChange={(e) => handleItemChange(index, 'rate', parseFloat(e.target.value) || 0)}
                              className="text-sm text-right w-32"
                            />
                          </td>
                          <td className="px-3 py-2 text-right font-medium">
                            {formatCurrency(item.amount)}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeItem(index)}
                              className="text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Totals */}
              <div className="flex justify-end">
                <div className="w-80 space-y-2 bg-gray-50 p-4 rounded-lg">
                  <div className="flex justify-between text-sm">
                    <span>Total Quantity:</span>
                    <span className="font-medium">{salesInvoice.total_qty}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Total (VND):</span>
                    <span className="font-medium">{formatCurrency(salesInvoice.total)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold border-t border-gray-300 pt-2">
                    <span>Grand Total:</span>
                    <span className="text-blue-600">{formatCurrency(salesInvoice.grand_total)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Taxes and Charges */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium text-gray-900">Taxes and Charges</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="tax_category">Tax Category</Label>
                  <Input
                    id="tax_category"
                    value={salesInvoice.tax_category}
                    onChange={(e) => setSalesInvoice(prev => ({ ...prev, tax_category: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="shipping_rule">Shipping Rule</Label>
                  <Input
                    id="shipping_rule"
                    value={salesInvoice.shipping_rule}
                    onChange={(e) => setSalesInvoice(prev => ({ ...prev, shipping_rule: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="incoterm">Incoterm</Label>
                  <Input
                    id="incoterm"
                    value={salesInvoice.incoterm}
                    onChange={(e) => setSalesInvoice(prev => ({ ...prev, incoterm: e.target.value }))}
                  />
                </div>
              </div>
            </div>
        </form>
      </div>
    </div>
  );
}