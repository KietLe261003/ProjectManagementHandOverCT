import { useState, useEffect, useCallback } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { X, Save, Package, AlertCircle, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { pickListService, type PickListLocation, type PickListResponse } from '@/services/pickListService';
import type { LocalOrder } from '@/types/erpnext';

interface PickListItem extends PickListLocation {
  available: boolean;
}

interface PickListFormData {
  series: string;
  company: string;
  purpose: string;
  customer: string;
  customer_name: string;
  warehouse: string;
  consider_rejected_warehouses: boolean;
  pick_manually: boolean;
  ignore_pricing_rule: boolean;
  scan_mode: boolean;
  prompt_qty: boolean;
  items: PickListItem[];
}

interface PickListFormProps {
  order: LocalOrder;
  onClose: () => void;
  onSave: (pickList: any) => void;
}

export function PickListForm({ order, onClose, onSave }: PickListFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [pickListData, setPickListData] = useState<PickListResponse | null>(null);
  const [savedPickList, setSavedPickList] = useState<any>(null); // Store saved draft pick list
  const [isDraft, setIsDraft] = useState(false); // Track if pick list is in draft state
  
  const { control, register, handleSubmit, watch, setValue } = useForm<PickListFormData>({
    defaultValues: {
      series: 'STO-PICK-YYYY.-',
      company: order.company,
      purpose: 'Delivery',
      customer: order.customer,
      customer_name: order.customer_name,
      warehouse: '',
      consider_rejected_warehouses: false,
      pick_manually: false,
      ignore_pricing_rule: false,
      scan_mode: false,
      prompt_qty: false,
      items: []
    }
  });

  const { fields, replace } = useFieldArray({
    control,
    name: 'items'
  });

  const watchedItems = watch('items');

  // Get items from Sales Order using ERPNext API
  const handleGetItems = useCallback(async () => {
    if (!order.erpnext_id) {
      alert('Không tìm thấy Sales Order ID');
      return;
    }

    setIsLoading(true);
    try {
      // Call ERPNext API to create Pick List from Sales Order using direct method
      const response = await pickListService.createFromSalesOrderDirect(order.erpnext_id);
      setPickListData(response);

      // Convert API response to form format
      const pickListItems: PickListItem[] = response.locations.map(location => ({
        ...location,
        available: location.stock_qty >= location.qty
      }));
      console.log('Pick List Items:', response);

      // Update form values from API response
      setValue('series', response.naming_series);
      setValue('company', response.company);
      setValue('purpose', response.purpose);
      setValue('customer', response.customer);
      setValue('customer_name', response.customer_name);
      setValue('consider_rejected_warehouses', Boolean(response.consider_rejected_warehouses));
      setValue('pick_manually', Boolean(response.pick_manually));
      setValue('ignore_pricing_rule', Boolean(response.ignore_pricing_rule));
      setValue('scan_mode', Boolean(response.scan_mode));
      setValue('prompt_qty', Boolean(response.prompt_qty));

      replace(pickListItems);
    } catch (error: any) {
      console.error('Error getting items:', error);
      alert(error.message || 'Có lỗi xảy ra khi lấy thông tin sản phẩm');
    } finally {
      setIsLoading(false);
    }
  }, [order.erpnext_id, setValue, replace, setIsLoading, setPickListData]);

  // Auto-load items when component mounts
  useEffect(() => {
    if (order.erpnext_id) {
      handleGetItems();
    }
  }, [handleGetItems]); // Include handleGetItems in dependency array

  // Handle picked quantity change
  const handlePickedQtyChange = (index: number, pickedQty: number) => {
    const item = watchedItems[index];
    if (pickedQty > item.stock_qty) {
      alert(`Số lượng lấy không thể vượt quá tồn kho (${item.stock_qty})`);
      return;
    }
    setValue(`items.${index}.picked_qty`, pickedQty);
  };

  // Save as Draft
  const onSaveDraft = async (data: PickListFormData) => {
    if (!pickListData) {
      alert('Vui lòng nhấn "Refresh Items" trước khi lưu');
      return;
    }

    const unavailableItems = data.items.filter(item => !item.available);
    
    if (unavailableItems.length > 0) {
      const confirm = window.confirm(
        `Có ${unavailableItems.length} sản phẩm không đủ tồn kho. Bạn có muốn tiếp tục tạo Pick List không?`
      );
      if (!confirm) return;
    }

    setIsLoading(true);
    try {
      // Prepare data for ERPNext API (Draft status)
      const draftData = {
        ...pickListData,
        docstatus: 0, // 0 = Draft
        locations: data.items.map(item => ({
          ...item,
          picked_qty: item.picked_qty || 0
        })),
        consider_rejected_warehouses: data.consider_rejected_warehouses ? 1 : 0,
        pick_manually: data.pick_manually ? 1 : 0,
        ignore_pricing_rule: data.ignore_pricing_rule ? 1 : 0,
        scan_mode: data.scan_mode ? 1 : 0,
        prompt_qty: data.prompt_qty ? 1 : 0
      };

      // Save draft to ERPNext
      const result = await pickListService.submitPickList(draftData);
      
      setSavedPickList(result);
      setIsDraft(true);
      alert('Lưu Pick List thành công! Trạng thái: Draft');
    } catch (error: any) {
      console.error('Error saving pick list draft:', error);
      alert(error.message || 'Có lỗi xảy ra khi lưu Pick List');
    } finally {
      setIsLoading(false);
    }
  };

  // Submit Draft (Convert to Submitted)
  const onSubmitDraft = async () => {
    if (!savedPickList) {
      alert('Không tìm thấy Pick List đã lưu');
      return;
    }

    setIsLoading(true);
    try {
      let result;
      
      try {
        // Try method 3 first: savedocs API (matches exact curl command)
        result = await pickListService.submitPickListMethod3(savedPickList.name);
      } catch (method3Error) {
        console.warn('Method 3 failed, trying method 4:', method3Error);
        
        try {
          // Try method 4: model.document.submit
          result = await pickListService.submitPickListMethod4(savedPickList.name);
        } catch (method4Error) {
          console.warn('Method 4 failed, trying method 1:', method4Error);
          
          try {
            // Try method 1: standard ERPNext submit API
            result = await pickListService.submitPickListDocument(savedPickList.name);
          } catch (method1Error) {
            console.warn('Method 1 failed, trying method 2:', method1Error);
            // Try method 2: Direct docstatus update (last resort)
            result = await pickListService.submitPickListAlternative(savedPickList.name);
          }
        }
      }
      
      onSave(result);
      alert('Submit Pick List thành công! Trạng thái: Submitted');
      onClose();
    } catch (error: any) {
      console.error('Error submitting pick list:', error);
      alert(error.message || 'Có lỗi xảy ra khi submit Pick List');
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
            <Package className="w-6 h-6 text-blue-600" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                {isDraft ? `Pick List ${savedPickList?.name}` : `New Pick List For Order ${order.erpnext_id}`}
              </h2>
              <p className={`text-sm ${isDraft ? 'text-blue-600' : 'text-orange-600'}`}>
                {isDraft ? 'Draft' : 'Not Saved'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              onClick={handleGetItems}
              disabled={isLoading || isDraft}
              variant="outline"
            >
              {isLoading ? 'Loading...' : 'Refresh Items'}
            </Button>
            <Button
              onClick={onClose}
              variant="outline"
            >
              <X className="w-4 h-4 mr-2" />
              Close
            </Button>
            {isDraft ? (
              <Button
                onClick={onSubmitDraft}
                disabled={isLoading}
                className="bg-green-600 hover:bg-green-700"
              >
                <Save className="w-4 h-4 mr-2" />
                Submit
              </Button>
            ) : (
              <Button
                onClick={handleSubmit(onSaveDraft)}
                disabled={isLoading || fields.length === 0}
              >
                <Save className="w-4 h-4 mr-2" />
                Save
              </Button>
            )}
          </div>
        </div>

        <form className="p-6 space-y-6">
          {/* Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Column */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Series *
                </label>
                <select
                  {...register('series', { required: true })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="STO-PICK-YYYY.-">STO-PICK-YYYY.-</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Company *
                </label>
                <input
                  {...register('company')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                  readOnly
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Purpose
                </label>
                <select
                  {...register('purpose')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="Delivery">Delivery</option>
                  <option value="Material Transfer">Material Transfer</option>
                  <option value="Material Issue">Material Issue</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Customer
                </label>
                <input
                  {...register('customer')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                  readOnly
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Customer Name
                </label>
                <input
                  {...register('customer_name')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                  readOnly
                />
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Warehouse
                </label>
                <select
                  {...register('warehouse')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  disabled
                >
                  <option value="">Tự động phân phối theo tồn kho</option>
                </select>
                <p className="mt-1 text-xs text-gray-500">
                  ERPNext sẽ tự động phân phối items theo các kho có sẵn tồn
                </p>
              </div>

              {/* Options */}
              <div className="space-y-3">
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    {...register('consider_rejected_warehouses')}
                    className="mr-2"
                  />
                  <label className="text-sm text-gray-700">Consider Rejected Warehouses</label>
                </div>
                <p className="text-xs text-gray-500 ml-6">
                  Enable it if users want to consider rejected materials to dispatch.
                </p>

                <div className="bg-blue-50 p-3 rounded-lg">
                  <button
                    type="button"
                    className="text-blue-600 text-sm font-medium"
                  >
                    Get Item Locations
                  </button>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    {...register('pick_manually')}
                    className="mr-2"
                  />
                  <label className="text-sm text-gray-700">Pick Manually</label>
                </div>
                <p className="text-xs text-gray-500 ml-6">
                  If enabled then system won't override the picked qty / batches / serial numbers / warehouse.
                </p>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    {...register('ignore_pricing_rule')}
                    className="mr-2"
                  />
                  <label className="text-sm text-gray-700">Ignore Pricing Rule</label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    {...register('scan_mode')}
                    className="mr-2"
                  />
                  <label className="text-sm text-gray-700">Scan Mode</label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    {...register('prompt_qty')}
                    className="mr-2"
                  />
                  <label className="text-sm text-gray-700">Prompt Qty</label>
                </div>
              </div>
            </div>
          </div>

          {/* Item Locations */}
          <div>
            <h3 className="text-lg font-medium text-gray-900 mb-4">Item Locations</h3>
            
            {fields.length === 0 ? (
              <div className="text-center py-12 bg-gray-50 rounded-lg">
                <Package className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                {isLoading ? (
                  <>
                    <p className="text-blue-500">Đang tải dữ liệu...</p>
                    <p className="text-sm text-gray-400 mt-2">
                      Đang lấy thông tin Pick List từ Sales Order
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-gray-500">No Data</p>
                    <p className="text-sm text-gray-400 mt-2">
                      Nhấn "Refresh Items" để tải lại dữ liệu từ đơn hàng
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-gray-200 rounded-lg">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700">
                        No.
                      </th>
                      <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700">
                        Item *
                      </th>
                      <th className="border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-700">
                        Warehouse
                      </th>
                      <th className="border border-gray-200 px-4 py-3 text-right text-sm font-medium text-gray-700">
                        Qty *
                      </th>
                      <th className="border border-gray-200 px-4 py-3 text-right text-sm font-medium text-gray-700">
                        Stock Qty
                      </th>
                      <th className="border border-gray-200 px-4 py-3 text-right text-sm font-medium text-gray-700">
                        Picked Qty (in Stock UOM)
                      </th>
                      <th className="border border-gray-200 px-4 py-3 text-center text-sm font-medium text-gray-700">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {fields.map((field, index) => {
                      const item = watchedItems[index];
                      return (
                        <tr key={field.id} className={!item?.available ? 'bg-red-50' : 'bg-white'}>
                          <td className="border border-gray-200 px-4 py-3 text-center">
                            {index + 1}
                          </td>
                          <td className="border border-gray-200 px-4 py-3">
                            <div>
                              <p className="font-medium">{item?.item_name}</p>
                              <p className="text-sm text-gray-500">{item?.item_code}</p>
                            </div>
                          </td>
                          <td className="border border-gray-200 px-4 py-3">
                            {item?.warehouse}
                          </td>
                          <td className="border border-gray-200 px-4 py-3 text-right">
                            {item?.qty} {item?.stock_uom}
                          </td>
                          <td className="border border-gray-200 px-4 py-3 text-right">
                            <span className={item?.stock_qty === 0 ? 'text-red-600 font-medium' : 'text-green-600 font-medium'}>
                              {item?.stock_qty}
                            </span>
                          </td>
                          <td className="border border-gray-200 px-4 py-3">
                            <input
                              type="number"
                              min="0"
                              max={item?.stock_qty || 0}
                              value={item?.picked_qty || 0}
                              onChange={(e) => handlePickedQtyChange(index, parseFloat(e.target.value) || 0)}
                              className={`w-20 px-2 py-1 border border-gray-300 rounded text-right ${isDraft ? 'bg-gray-100' : ''}`}
                              disabled={isDraft}
                            />
                          </td>
                          <td className="border border-gray-200 px-4 py-3 text-center">
                            {item?.available ? (
                              <CheckCircle className="w-5 h-5 text-green-600 mx-auto" />
                            ) : (
                              <div className="flex flex-col items-center">
                                <AlertCircle className="w-5 h-5 text-red-600 mb-1" />
                                <p className="text-xs text-red-600 text-center leading-tight">
                                  Không đủ tồn kho.<br />
                                  Vui lòng tạo order<br />
                                  hoặc yêu cầu sản xuất
                                </p>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Summary */}
          {fields.length > 0 && (
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-gray-600">Tổng sản phẩm:</p>
                  <p className="font-semibold">
                    {watchedItems.reduce((total, item) => total + (item?.qty || 0), 0)}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600">Có sẵn:</p>
                  <p className="font-semibold text-green-600">
                    {watchedItems.reduce((total, item) => {
                      const availableQty = Math.min(item?.qty || 0, item?.stock_qty || 0);
                      return total + availableQty;
                    }, 0)}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600">Không đủ tồn:</p>
                  <p className="font-semibold text-red-600">
                    {watchedItems.reduce((total, item) => {
                      const shortageQty = Math.max(0, (item?.qty || 0) - (item?.stock_qty || 0));
                      return total + shortageQty;
                    }, 0)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}