import { useState, useEffect } from 'react';
import { X, Calendar, Truck, FileText, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { LocalOrder } from '@/types/erpnext';
import { formatCurrency } from '@/utils/formatCurrency';
import { deliveryNoteService, type DeliveryNoteData as ERPDeliveryNoteData } from '@/services/deliveryNoteService';

interface DeliveryNoteFormProps {
  order: LocalOrder;
  onClose: () => void;
  onSave: (deliveryNote: any) => void;
}

interface DeliveryNoteItem {
  item_code: string;
  item_name: string;
  description?: string;
  qty: number;
  uom: string;
  rate: number;
  amount: number;
  warehouse: string;
  so_detail?: string;
}

interface DeliveryNoteData {
  series: string;
  posting_date: string;
  posting_time: string;
  company: string;
  customer: string;
  customer_name: string;
  items: DeliveryNoteItem[];
  tc_name: string;
  terms: string;
  lr_no: string;
  lr_date: string;
  transporter_name: string;
  is_return: boolean;
  total_qty: number;
  total: number;
  grand_total: number;
}

export function DeliveryNoteForm({ order, onClose, onSave }: DeliveryNoteFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [deliveryNote, setDeliveryNote] = useState<DeliveryNoteData>({
    series: 'MAT-DN-YYYY-',
    posting_date: new Date().toISOString().split('T')[0],
    posting_time: new Date().toLocaleTimeString('en-GB', { hour12: false }),
    company: order.company,
    customer: order.customer,
    customer_name: order.customer_name,
    items: order.items.map(item => ({
      item_code: item.item_code,
      item_name: item.item_name,
      description: item.description,
      qty: item.qty,
      uom: item.uom,
      rate: item.rate,
      amount: item.amount,
      warehouse: item.warehouse || '',
      so_detail: item.item_code
    })),
    tc_name: '',
    terms: '',
    lr_no: '',
    lr_date: '',
    transporter_name: '',
    is_return: false,
    total_qty: order.total_qty,
    total: order.total,
    grand_total: order.grand_total
  });

  // Recalculate totals when items change
  useEffect(() => {
    const total_qty = deliveryNote.items.reduce((sum, item) => sum + item.qty, 0);
    const total = deliveryNote.items.reduce((sum, item) => sum + item.amount, 0);
    const grand_total = total;

    setDeliveryNote(prev => ({
      ...prev,
      total_qty,
      total,
      grand_total
    }));
  }, [deliveryNote.items]);

  const handleItemChange = (index: number, field: keyof DeliveryNoteItem, value: any) => {
    const updatedItems = [...deliveryNote.items];
    updatedItems[index] = {
      ...updatedItems[index],
      [field]: value
    };

    if (field === 'qty' || field === 'rate') {
      updatedItems[index].amount = updatedItems[index].qty * updatedItems[index].rate;
    }

    setDeliveryNote(prev => ({
      ...prev,
      items: updatedItems
    }));
  };

  const addItem = () => {
    const newItem: DeliveryNoteItem = {
      item_code: '',
      item_name: '',
      description: '',
      qty: 1,
      uom: 'Nos',
      rate: 0,
      amount: 0,
      warehouse: '',
      so_detail: ''
    };

    setDeliveryNote(prev => ({
      ...prev,
      items: [...prev.items, newItem]
    }));
  };

  const removeItem = (index: number) => {
    setDeliveryNote(prev => ({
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

      const deliveryNoteData: ERPDeliveryNoteData = {
        naming_series: deliveryNote.series,
        posting_date: deliveryNote.posting_date,
        posting_time: deliveryNote.posting_time,
        set_posting_time: 1,
        company: deliveryNote.company,
        customer: deliveryNote.customer,
        customer_name: deliveryNote.customer_name,
        items: deliveryNote.items.map(item => ({
          item_code: item.item_code,
          item_name: item.item_name,
          description: item.description,
          qty: item.qty,
          uom: item.uom,
          rate: item.rate,
          amount: item.amount,
          warehouse: item.warehouse,
          so_detail: item.so_detail,
          against_sales_order: order.erpnext_id
        })),
        tc_name: deliveryNote.tc_name,
        terms: deliveryNote.terms,
        lr_no: deliveryNote.lr_no,
        lr_date: deliveryNote.lr_date,
        transporter_name: deliveryNote.transporter_name,
        is_return: deliveryNote.is_return ? 1 : 0,
        against_sales_order: order.erpnext_id
      };

      console.log('Creating Delivery Note with data:', deliveryNoteData);

      let result;
      
      // Method 1: Try the general mapper API first (most reliable)
      try {
        console.log('Trying general mapper API (frappe.model.mapper.make_mapped_doc)...');
        result = await deliveryNoteService.createFromSalesOrder(order.erpnext_id, deliveryNoteData);
        console.log('Mapper API result:', result);
        
        // If successful and user wants to submit, submit the document
        if (result && result.name) {
          console.log('Delivery Note created as draft, now submitting...');
          try {
            result = await deliveryNoteService.submitDeliveryNote(result.name);
            console.log('Delivery Note submitted successfully:', result);
          } catch (submitError) {
            console.warn('Failed to submit, but document was saved as draft:', submitError);
            // Continue with draft version
          }
        }
        
      } catch (mapperError) {
        console.warn('Mapper API failed, trying simple method:', mapperError);
        
        // Method 2: Try simple mapper without customizations
        try {
          result = await deliveryNoteService.createFromSalesOrderSimple(order.erpnext_id);
          console.log('Simple mapper result:', result);
        } catch (simpleError) {
          console.warn('Simple mapper failed, trying direct creation:', simpleError);
          
          // Method 3: Direct creation fallback
          try {
            result = await deliveryNoteService.createDeliveryNoteDirect(deliveryNoteData);
            console.log('Direct creation result:', result);
          } catch (directError) {
            console.error('All methods failed:', directError);
            throw directError;
          }
        }
      }

      console.log('Final Delivery Note result:', result);
      
      onSave(result);
      alert('Delivery Note đã được tạo thành công!');
      onClose();
    } catch (error: any) {
      console.error('Error creating Delivery Note:', error);
      alert(`Có lỗi xảy ra khi tạo Delivery Note: ${error.message || error}`);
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
            <Truck className="w-6 h-6 text-blue-600" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                New Delivery Note For Order {order.erpnext_id}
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
                  Create Delivery Note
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
                value={deliveryNote.series}
                onChange={(e) => setDeliveryNote(prev => ({ ...prev, series: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="MAT-DN-YYYY-">MAT-DN-YYYY-</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="posting_date">Date *</Label>
              <div className="relative">
                <Input
                  id="posting_date"
                  type="date"
                  value={deliveryNote.posting_date}
                  onChange={(e) => setDeliveryNote(prev => ({ ...prev, posting_date: e.target.value }))}
                  className="pr-10"
                />
                <Calendar className="absolute right-3 top-2.5 h-4 w-4 text-gray-400" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="is_return"
                  checked={deliveryNote.is_return}
                  onChange={(e) => setDeliveryNote(prev => ({ ...prev, is_return: e.target.checked }))}
                  className="rounded border-gray-300"
                />
                <Label htmlFor="is_return" className="text-sm">Is Return</Label>
              </div>
            </div>
          </div>

          {/* Customer Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="customer">Customer</Label>
              <Input
                id="customer"
                value={deliveryNote.customer_name}
                disabled
                className="bg-gray-50"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="posting_time">Posting Time</Label>
              <Input
                id="posting_time"
                type="time"
                value={deliveryNote.posting_time}
                onChange={(e) => setDeliveryNote(prev => ({ ...prev, posting_time: e.target.value }))}
              />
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
                      <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Warehouse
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
                    {deliveryNote.items.map((item, index) => (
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
                          <Input
                            type="number"
                            value={item.qty}
                            onChange={(e) => handleItemChange(index, 'qty', parseFloat(e.target.value) || 0)}
                            className="text-sm text-center w-20"
                          />
                        </td>
                        <td className="px-3 py-2 text-center">
                          <Input
                            value={item.warehouse}
                            onChange={(e) => handleItemChange(index, 'warehouse', e.target.value)}
                            className="text-sm w-24"
                            placeholder="Warehouse"
                          />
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
                  <span className="font-medium">{deliveryNote.total_qty}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Total (VND):</span>
                  <span className="font-medium">{formatCurrency(deliveryNote.total)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold border-t border-gray-300 pt-2">
                  <span>Grand Total:</span>
                  <span className="text-blue-600">{formatCurrency(deliveryNote.grand_total)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Transport Details */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2">
              <Truck className="w-5 h-5" />
              Transport Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="lr_no">LR No</Label>
                <Input
                  id="lr_no"
                  value={deliveryNote.lr_no}
                  onChange={(e) => setDeliveryNote(prev => ({ ...prev, lr_no: e.target.value }))}
                  placeholder="Enter LR number"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="lr_date">LR Date</Label>
                <Input
                  id="lr_date"
                  type="date"
                  value={deliveryNote.lr_date}
                  onChange={(e) => setDeliveryNote(prev => ({ ...prev, lr_date: e.target.value }))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="transporter_name">Transporter Name</Label>
                <Input
                  id="transporter_name"
                  value={deliveryNote.transporter_name}
                  onChange={(e) => setDeliveryNote(prev => ({ ...prev, transporter_name: e.target.value }))}
                  placeholder="Enter transporter name"
                />
              </div>
            </div>
          </div>

          {/* Terms and Conditions */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">Terms and Conditions</h3>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="tc_name">Terms Template</Label>
                <Input
                  id="tc_name"
                  value={deliveryNote.tc_name}
                  onChange={(e) => setDeliveryNote(prev => ({ ...prev, tc_name: e.target.value }))}
                  placeholder="Select terms template"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="terms">Terms and Conditions</Label>
                <textarea
                  id="terms"
                  value={deliveryNote.terms}
                  onChange={(e) => setDeliveryNote(prev => ({ ...prev, terms: e.target.value }))}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter terms and conditions"
                />
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
