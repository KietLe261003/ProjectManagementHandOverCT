import { useState, useCallback, useEffect } from 'react';
import { X, Package, Calendar, User, Building, Truck, Save, Send, AlertCircle, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useForm, useFieldArray } from 'react-hook-form';
import type { LocalOrder } from '@/types/erpnext';

interface DeliveryNoteItem {
  item_code: string;
  item_name: string;
  description?: string;
  qty: number;
  uom: string;
  rate: number;
  amount: number;
  warehouse: string;
  so_detail?: string; // Sales Order Item reference
}

interface DeliveryNoteData {
  company: string;
  customer: string;
  customer_name: string;
  posting_date: string;
  posting_time: string;
  set_posting_time: number;
  against_sales_order: string;
  items: DeliveryNoteItem[];
  tc_name?: string;
  terms?: string;
  lr_no?: string;
  lr_date?: string;
  transporter_name?: string;
}

interface DeliveryNoteFormProps {
  order: LocalOrder;
  onClose: () => void;
  onSave: (deliveryNote: any) => void;
}

export function DeliveryNoteForm({ order, onClose, onSave }: DeliveryNoteFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isDraft, setIsDraft] = useState(true);
  const [isAutoLoading, setIsAutoLoading] = useState(false);

  const { register, control, handleSubmit, watch, formState: { errors } } = useForm<DeliveryNoteData>({
    defaultValues: {
      company: order.company,
      customer: order.customer,
      customer_name: order.customer_name,
      posting_date: new Date().toISOString().split('T')[0],
      posting_time: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      set_posting_time: 1,
      against_sales_order: order.erpnext_id,
      items: [],
      tc_name: '',
      terms: '',
      lr_no: '',
      lr_date: '',
      transporter_name: ''
    }
  });

  const { fields, replace } = useFieldArray({
    control,
    name: 'items'
  });

  // Auto-load items from Sales Order
  const handleGetItems = useCallback(async () => {
    if (!order.erpnext_id) return;
    
    setIsAutoLoading(true);
    setError(null);

    try {
      console.log('Auto-loading items from Sales Order:', order.erpnext_id);
      
      // Map order items to delivery note items
      const deliveryNoteItems: DeliveryNoteItem[] = order.items.map(item => ({
        item_code: item.item_code,
        item_name: item.item_name,
        description: item.description || '',
        qty: item.qty,
        uom: item.uom,
        rate: item.rate,
        amount: item.amount,
        warehouse: item.warehouse || '',
        so_detail: item.item_code // Sales Order Item reference
      }));

      replace(deliveryNoteItems);
      console.log('Items loaded successfully:', deliveryNoteItems.length);
      
    } catch (err) {
      console.error('Error loading items:', err);
      setError(err instanceof Error ? err.message : 'Failed to load items');
    } finally {
      setIsAutoLoading(false);
    }
  }, [order, replace]);

  // Auto-load items when component mounts
  useEffect(() => {
    handleGetItems();
  }, [handleGetItems]);

  const createDeliveryNote = async (data: DeliveryNoteData, submitAfterCreate = false) => {
    try {
      console.log('Creating Delivery Note with data:', data);

      // Method 1: Try using make_mapped_doc
      const mappedDocUrl = '/api/method/frappe.model.mapper.make_mapped_doc';
      const mappedDocResponse = await fetch(mappedDocUrl, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          method: 'erpnext.selling.doctype.sales_order.sales_order.make_delivery_note',
          source_name: order.erpnext_id,
          target_doc: {
            doctype: 'Delivery Note',
            ...data,
            docstatus: 0
          }
        })
      });

      if (mappedDocResponse.ok) {
        const mappedResult = await mappedDocResponse.json();
        console.log('Mapped doc result:', mappedResult);
        
        if (mappedResult.message) {
          const deliveryNote = mappedResult.message;
          
          if (submitAfterCreate && deliveryNote.name) {
            return await submitDeliveryNote(deliveryNote.name);
          }
          
          return deliveryNote;
        }
      }

      // Method 2: Direct creation fallback
      const createUrl = '/api/resource/Delivery Note';
      const createResponse = await fetch(createUrl, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          doctype: 'Delivery Note',
          ...data,
          docstatus: 0
        })
      });

      if (!createResponse.ok) {
        const errorData = await createResponse.json();
        throw new Error(errorData.message || `HTTP ${createResponse.status}`);
      }

      const createResult = await createResponse.json();
      console.log('Direct create result:', createResult);
      
      if (submitAfterCreate && createResult.data?.name) {
        return await submitDeliveryNote(createResult.data.name);
      }
      
      return createResult.data;

    } catch (error) {
      console.error('Error creating Delivery Note:', error);
      throw error;
    }
  };

  const submitDeliveryNote = async (deliveryNoteName: string) => {
    try {
      console.log('Submitting Delivery Note:', deliveryNoteName);

      const submitUrl = `/api/resource/Delivery Note/${deliveryNoteName}`;
      const submitResponse = await fetch(submitUrl, {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          docstatus: 1
        })
      });

      if (!submitResponse.ok) {
        const errorData = await submitResponse.json();
        throw new Error(errorData.message || `HTTP ${submitResponse.status}`);
      }

      const result = await submitResponse.json();
      console.log('Submit result:', result);
      return result.data;

    } catch (error) {
      console.error('Error submitting Delivery Note:', error);
      throw error;
    }
  };

  const onSaveDraft = async (data: DeliveryNoteData) => {
    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await createDeliveryNote(data, false);
      console.log('Delivery Note saved as draft:', result);
      
      setSuccess(`Delivery Note ${result.name} đã được lưu thành công!`);
      setIsDraft(false);
      onSave(result);

    } catch (err) {
      console.error('Error saving draft:', err);
      setError(err instanceof Error ? err.message : 'Failed to save Delivery Note');
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmitDraft = async (data: DeliveryNoteData) => {
    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await createDeliveryNote(data, true);
      console.log('Delivery Note created and submitted:', result);
      
      setSuccess(`Delivery Note ${result.name} đã được tạo và submit thành công!`);
      setIsDraft(false);
      onSave(result);

    } catch (err) {
      console.error('Error submitting:', err);
      setError(err instanceof Error ? err.message : 'Failed to submit Delivery Note');
    } finally {
      setIsLoading(false);
    }
  };

  const currentPostingDate = watch('posting_date');
  const currentPostingTime = watch('posting_time');

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <Truck className="w-6 h-6 text-blue-600" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                New Delivery Note
              </h2>
              <p className="text-sm text-gray-600">
                Tạo phiếu giao hàng từ Sales Order {order.erpnext_id}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="overflow-y-auto max-h-[calc(90vh-140px)]">
          <form className="p-6 space-y-6">
            {/* Error/Success Messages */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-medium text-red-800">Lỗi</h4>
                  <p className="text-red-700 text-sm mt-1">{error}</p>
                </div>
              </div>
            )}

            {success && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-medium text-green-800">Thành công</h4>
                  <p className="text-green-700 text-sm mt-1">{success}</p>
                </div>
              </div>
            )}

            {/* Basic Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Building className="w-4 h-4 inline mr-1" />
                  Company *
                </label>
                <input
                  {...register('company', { required: 'Company is required' })}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  readOnly
                />
                {errors.company && (
                  <p className="text-red-500 text-sm mt-1">{errors.company.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <User className="w-4 h-4 inline mr-1" />
                  Customer *
                </label>
                <input
                  {...register('customer_name', { required: 'Customer is required' })}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  readOnly
                />
                {errors.customer_name && (
                  <p className="text-red-500 text-sm mt-1">{errors.customer_name.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Calendar className="w-4 h-4 inline mr-1" />
                  Posting Date *
                </label>
                <input
                  type="date"
                  {...register('posting_date', { required: 'Posting date is required' })}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                {errors.posting_date && (
                  <p className="text-red-500 text-sm mt-1">{errors.posting_date.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Posting Time *
                </label>
                <input
                  type="time"
                  {...register('posting_time', { required: 'Posting time is required' })}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                {errors.posting_time && (
                  <p className="text-red-500 text-sm mt-1">{errors.posting_time.message}</p>
                )}
              </div>
            </div>

            {/* Transport Details */}
            <div className="border-t border-gray-200 pt-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
                <Truck className="w-5 h-5" />
                Transport Details
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    LR No
                  </label>
                  <input
                    {...register('lr_no')}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter LR number"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    LR Date
                  </label>
                  <input
                    type="date"
                    {...register('lr_date')}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Transporter Name
                  </label>
                  <input
                    {...register('transporter_name')}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter transporter name"
                  />
                </div>
              </div>
            </div>

            {/* Items Section */}
            <div className="border-t border-gray-200 pt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2">
                  <Package className="w-5 h-5" />
                  Items ({fields.length})
                </h3>
                <Button
                  type="button"
                  onClick={handleGetItems}
                  disabled={isAutoLoading}
                  variant="outline"
                  size="sm"
                >
                  {isAutoLoading ? (
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
                  ) : (
                    <Package className="w-4 h-4 mr-2" />
                  )}
                  Get Items from Sales Order
                </Button>
              </div>

              {fields.length === 0 ? (
                <div className="text-center py-8 bg-gray-50 rounded-lg">
                  <Package className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">No items loaded yet</p>
                  <p className="text-sm text-gray-400 mt-1">Click "Get Items from Sales Order" to load items</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border border-gray-200 rounded-lg">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Item</th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-gray-700">Qty</th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">UOM</th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Warehouse</th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-gray-700">Rate</th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-gray-700">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {fields.map((field) => (
                        <tr key={field.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3">
                            <div>
                              <p className="font-medium text-gray-900">{field.item_name}</p>
                              <p className="text-sm text-gray-500">Code: {field.item_code}</p>
                              {field.description && (
                                <p className="text-xs text-gray-400 mt-1">{field.description}</p>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-medium">{field.qty}</td>
                          <td className="px-4 py-3">{field.uom}</td>
                          <td className="px-4 py-3">{field.warehouse || 'Not set'}</td>
                          <td className="px-4 py-3 text-right font-medium">
                            {field.rate.toLocaleString('vi-VN')} VND
                          </td>
                          <td className="px-4 py-3 text-right font-medium">
                            {field.amount.toLocaleString('vi-VN')} VND
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Terms and Conditions */}
            <div className="border-t border-gray-200 pt-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Terms and Conditions</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Terms Template
                  </label>
                  <input
                    {...register('tc_name')}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Select terms template"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Terms and Conditions
                  </label>
                  <textarea
                    {...register('terms')}
                    rows={4}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter terms and conditions"
                  />
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200 bg-gray-50">
          <div className="text-sm text-gray-600">
            Posting: {currentPostingDate} {currentPostingTime}
          </div>
          
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
            >
              Cancel
            </Button>
            
            {isDraft ? (
              <>
                <Button
                  onClick={handleSubmit(onSaveDraft)}
                  disabled={isLoading || fields.length === 0}
                  variant="outline"
                >
                  {isLoading ? (
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  Save as Draft
                </Button>
                
                <Button
                  onClick={handleSubmit(onSubmitDraft)}
                  disabled={isLoading || fields.length === 0}
                >
                  {isLoading ? (
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
                  ) : (
                    <Send className="w-4 h-4 mr-2" />
                  )}
                  Save and Submit
                </Button>
              </>
            ) : (
              <Button
                onClick={onClose}
                className="bg-green-600 hover:bg-green-700"
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                Done
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}