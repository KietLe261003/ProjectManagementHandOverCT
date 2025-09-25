import { useState, useEffect, useMemo } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { Plus, Trash2, Save, X } from 'lucide-react';
import { useCustomers, useItems, useCompanies, useWarehouses, useTaxTemplates, useTaxTemplate, useCreateOrder, useUpdateOrder, useTaxCalculation } from '../../../hooks/useOrderManagement';
import { Button } from '@/components/ui/button';
import { useCompanyDefaults } from '@/hooks/useCompanyDefaults';
import type { LocalOrder, LocalOrderItem } from '@/types/erpnext';

interface OrderFormProps {
  order?: LocalOrder;
  onSave: (order: LocalOrder) => void;
  onCancel: () => void;
}

type OrderFormData = {
  customer: string;
  customer_name: string;
  company: string;
  transaction_date: string;
  delivery_date: string;
  currency: string;
  notes?: string;
  items: LocalOrderItem[];
  tax_template?: string;
  common_warehouse?: string;
};

export function OrderForm({ order, onSave, onCancel }: OrderFormProps) {
  const [selectedTaxTemplate, setSelectedTaxTemplate] = useState<string>('');
  const [commonWarehouse, setCommonWarehouse] = useState<string>('');

  // Hooks
  const { customers } = useCustomers();
  const { items } = useItems();
  const { companies } = useCompanies();
  const { defaultCompany } = useCompanyDefaults();
  const { taxTemplates } = useTaxTemplates();
  const { taxTemplate: selectedTaxTemplateData } = useTaxTemplate(selectedTaxTemplate);
  const { createOrder, loading: createLoading } = useCreateOrder();
  const { updateOrder, loading: updateLoading } = useUpdateOrder();
  const { calculateTaxes } = useTaxCalculation();

  // Form setup
  const { control, register, handleSubmit, watch, setValue, formState: { errors } } = useForm<OrderFormData>({
    defaultValues: {
      customer: order?.customer || '',
      customer_name: order?.customer_name || '',
      company: order?.company || defaultCompany || '',
      transaction_date: order?.transaction_date || new Date().toISOString().split('T')[0],
      delivery_date: order?.delivery_date || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      currency: order?.currency || 'VND',
      notes: order?.notes || '',
      items: order?.items || [{ 
        item_code: '', 
        item_name: '', 
        qty: 1, 
        uom: 'Nos', 
        rate: 0, 
        amount: 0,
        warehouse: ''
      }],
      tax_template: selectedTaxTemplate,
      common_warehouse: order?.items?.[0]?.warehouse || ''
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items'
  });

  const watchedItems = watch('items');
  const watchedCustomer = watch('customer');
  const watchedCompany = watch('company');
  
  // Fetch warehouses based on selected company
  const { warehouses } = useWarehouses(watchedCompany);

  // Calculate totals
  const totals = useMemo(() => {
    const subtotal = watchedItems.reduce((sum, item) => sum + (item.amount || 0), 0);
    const totalQty = watchedItems.reduce((sum, item) => sum + (item.qty || 0), 0);
    
    // Use the fetched tax template data
    const taxCalculation = calculateTaxes(subtotal, selectedTaxTemplateData);
    
    return {
      subtotal,
      totalQty,
      taxes: taxCalculation.total_taxes,
      grandTotal: taxCalculation.grand_total
    };
  }, [watchedItems, selectedTaxTemplateData, calculateTaxes]);

  // Update customer name when customer changes
  useEffect(() => {
    const selectedCustomer = customers.find(c => c.name === watchedCustomer);
    if (selectedCustomer) {
      setValue('customer_name', selectedCustomer.customer_name);
    }
  }, [watchedCustomer, customers, setValue]);

  // Initialize common warehouse from existing order
  useEffect(() => {
    if (order?.items?.[0]?.warehouse) {
      setCommonWarehouse(order.items[0].warehouse);
      setValue('common_warehouse', order.items[0].warehouse);
    }
  }, [order, setValue]);

  // Handle item selection
  const handleItemSelect = (index: number, item: any) => {
    setValue(`items.${index}.item_code`, item.item_code);
    setValue(`items.${index}.item_name`, item.item_name);
    setValue(`items.${index}.uom`, item.stock_uom);
    setValue(`items.${index}.rate`, item.standard_rate);
    setValue(`items.${index}.amount`, item.standard_rate * watchedItems[index].qty);
  };

  // Handle quantity change
  const handleQtyChange = (index: number, qty: number) => {
    const rate = watchedItems[index].rate || 0;
    setValue(`items.${index}.amount`, qty * rate);
  };

  // Handle rate change
  const handleRateChange = (index: number, rate: number) => {
    const qty = watchedItems[index].qty || 0;
    setValue(`items.${index}.amount`, qty * rate);
  };

  // Add new item row
  const addItem = () => {
    append({ 
      item_code: '', 
      item_name: '', 
      qty: 1, 
      uom: 'Nos', 
      rate: 0, 
      amount: 0,
      warehouse: commonWarehouse
    });
  };

  // Remove item row
  const removeItem = (index: number) => {
    if (fields.length > 1) {
      remove(index);
    }
  };

  // Submit form
  const onSubmit = async (data: OrderFormData) => {
    try {
      // Ensure all items use the common warehouse
      const itemsWithCommonWarehouse = data.items.map(item => ({
        ...item,
        warehouse: data.common_warehouse || commonWarehouse
      }));

      const orderData: LocalOrder = {
        id: order?.id,
        erpnext_id: order?.erpnext_id,
        customer: data.customer,
        customer_name: data.customer_name,
        company: data.company,
        transaction_date: data.transaction_date,
        delivery_date: data.delivery_date,
        status: order?.status || 'draft',
        currency: data.currency,
        notes: data.notes,
        items: itemsWithCommonWarehouse,
        total_qty: totals.totalQty,
        total: totals.subtotal,
        taxes_total: totals.taxes,
        grand_total: totals.grandTotal
      };

      let savedOrder: LocalOrder;
      
      if (order?.erpnext_id) {
        // Update existing order
        savedOrder = await updateOrder(order.erpnext_id, orderData);
      } else {
        // Create new order
        savedOrder = await createOrder(orderData);
      }
      
      onSave(savedOrder);
    } catch (error) {
      console.error('Error saving order:', error);
      alert('Có lỗi xảy ra khi lưu đơn hàng');
    }
  };

  const isLoading = createLoading || updateLoading;

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="bg-white rounded-lg border border-gray-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">
              {order ? 'Chỉnh sửa đơn hàng' : 'Tạo đơn hàng mới'}
            </h2>
            <Button
              variant="outline"
              onClick={onCancel}
              disabled={isLoading}
            >
              <X className="w-4 h-4 mr-2" />
              Hủy
            </Button>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-6">
          {/* Customer & Date Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Công ty *
              </label>
              <select
                {...register('company', { required: 'Vui lòng chọn công ty' })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Chọn công ty...</option>
                {Array.isArray(companies) && companies.map(company => (
                  <option key={company.name} value={company.name}>
                    {company.company_name || company.name}
                  </option>
                ))}
              </select>
              {errors.company && (
                <p className="mt-1 text-sm text-red-600">{errors.company.message}</p>
              )}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Khách hàng *
              </label>
              <select
                {...register('customer', { required: 'Vui lòng chọn khách hàng' })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Chọn khách hàng...</option>
                {Array.isArray(customers) && customers.map(customer => (
                  <option key={customer.name} value={customer.name}>
                    {customer.customer_name}
                  </option>
                ))}
              </select>
              {errors.customer && (
                <p className="mt-1 text-sm text-red-600">Vui lòng chọn khách hàng</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Ngày đặt hàng *
              </label>
              <input
                type="date"
                {...register('transaction_date', { required: 'Vui lòng chọn ngày đặt hàng' })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              {errors.transaction_date && (
                <p className="mt-1 text-sm text-red-600">{errors.transaction_date.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Ngày giao hàng *
              </label>
              <input
                type="date"
                {...register('delivery_date', { required: 'Vui lòng chọn ngày giao hàng' })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              {errors.delivery_date && (
                <p className="mt-1 text-sm text-red-600">{errors.delivery_date.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tiền tệ
              </label>
              <select
                {...register('currency')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="VND">VND</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
          </div>

          {/* Order Items */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-gray-900">Sản phẩm</h3>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium text-gray-700">
                    Kho chung:
                  </label>
                  <select
                    {...register('common_warehouse')}
                    value={commonWarehouse}
                    onChange={(e) => {
                      const warehouse = e.target.value;
                      setCommonWarehouse(warehouse);
                      setValue('common_warehouse', warehouse);
                      // Cập nhật kho cho tất cả items hiện tại
                      watchedItems.forEach((_, index) => {
                        setValue(`items.${index}.warehouse`, warehouse);
                      });
                    }}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Chọn kho...</option>
                    {Array.isArray(warehouses) && warehouses.map(warehouse => (
                      <option key={warehouse.name} value={warehouse.name}>
                        {warehouse.warehouse_name}
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={addItem}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Thêm sản phẩm
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-gray-200 rounded-lg">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700">
                      Sản phẩm
                    </th>
                    <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700">
                      Số lượng
                    </th>
                    <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700">
                      ĐVT
                    </th>
                    <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700">
                      Đơn giá
                    </th>
                    <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700">
                      Thành tiền
                    </th>
                    <th className="border border-gray-200 px-4 py-3 text-center text-sm font-medium text-gray-700">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {fields.map((field, index) => (
                    <tr key={field.id}>
                      <td className="border border-gray-200 px-4 py-3">
                        <select
                          value={watchedItems[index]?.item_code || ''}
                          onChange={(e) => {
                            const selectedItem = items.find(item => item.item_code === e.target.value);
                            if (selectedItem) {
                              handleItemSelect(index, selectedItem);
                            }
                          }}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                          <option value="">Chọn sản phẩm...</option>
                          {Array.isArray(items) && items.map(item => (
                            <option key={item.item_code} value={item.item_code}>
                              {item.item_name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="border border-gray-200 px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          {...register(`items.${index}.qty` as const, {
                            required: true,
                            min: 0.01,
                            valueAsNumber: true,
                            onChange: (e) => handleQtyChange(index, parseFloat(e.target.value) || 0)
                          })}
                          className="w-20 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      </td>
                      <td className="border border-gray-200 px-4 py-3">
                        <input
                          type="text"
                          {...register(`items.${index}.uom` as const)}
                          className="w-16 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          readOnly
                        />
                      </td>
                      <td className="border border-gray-200 px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          {...register(`items.${index}.rate` as const, {
                            required: true,
                            min: 0,
                            valueAsNumber: true,
                            onChange: (e) => handleRateChange(index, parseFloat(e.target.value) || 0)
                          })}
                          className="w-24 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      </td>
                      <td className="border border-gray-200 px-4 py-3">
                        <input
                          type="number"
                          {...register(`items.${index}.amount` as const)}
                          className="w-24 px-2 py-1 border border-gray-300 rounded bg-gray-50"
                          readOnly
                        />
                      </td>
                      <td className="border border-gray-200 px-4 py-3 text-center">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => removeItem(index)}
                          disabled={fields.length <= 1}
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

          {/* Tax Template */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Mẫu thuế
              </label>
              <select
                value={selectedTaxTemplate}
                onChange={(e) => setSelectedTaxTemplate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Không áp dụng thuế</option>
                {Array.isArray(taxTemplates) && taxTemplates.map(template => (
                  <option key={template.name} value={template.name}>
                    {template.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Ghi chú
              </label>
              <textarea
                {...register('notes')}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Ghi chú thêm cho đơn hàng..."
              />
            </div>
          </div>

          {/* Order Summary */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="text-lg font-medium text-gray-900 mb-3">Tổng kết đơn hàng</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-gray-600">Tổng số lượng:</p>
                <p className="font-semibold">{totals.totalQty}</p>
              </div>
              <div>
                <p className="text-gray-600">Tạm tính:</p>
                <p className="font-semibold">{totals.subtotal.toLocaleString()} VND</p>
              </div>
              <div>
                <p className="text-gray-600">Thuế:</p>
                <p className="font-semibold">{totals.taxes.toLocaleString()} VND</p>
              </div>
              <div>
                <p className="text-gray-600">Tổng cộng:</p>
                <p className="text-lg font-bold text-blue-600">{totals.grandTotal.toLocaleString()} VND</p>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isLoading}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                  Đang lưu...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  {order ? 'Cập nhật' : 'Tạo đơn hàng'}
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}