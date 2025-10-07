import { useState, useEffect } from 'react';
import type { Project } from '@/types/Projects/Project';
import { ItemSelect } from './ItemSelect';
import { UOMSelect } from './UOMSelect';

// Define types locally since Purchase types may not exist yet
interface MaterialRequestItem {
  item_code: string;
  item_name: string;
  qty: number;
  uom: string;
  required_by: string;
  warehouse: string;
}

interface MaterialRequestFormData {
  naming_series: string;
  material_request_type: string;
  transaction_date: string;
  schedule_date: string;
  required_by: string;
  company: string;
  cost_center: string;
  project: string;
  items: MaterialRequestItem[];
}

interface ProjectMaterialRequestFormProps {
  project: Project;
  isOpen: boolean;
  onClose: () => void;
  onSubmit?: (data: MaterialRequestFormData) => void;
}

export function ProjectMaterialRequestForm({
  project,
  isOpen,
  onClose,
  onSubmit
}: ProjectMaterialRequestFormProps) {
  const [formData, setFormData] = useState<MaterialRequestFormData>({
    naming_series: 'MAT-MR-YYYY.-',
    material_request_type: 'Purchase',
    transaction_date: new Date().toISOString().split('T')[0],
    schedule_date: '',
    required_by: '',
    company: '',
    cost_center: '',
    project: '',
    items: [
      {
        item_code: '',
        item_name: '',
        qty: 1,
        uom: 'Nos',
        required_by: new Date().toISOString().split('T')[0],
        warehouse: ''
      }
    ]
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (project) {
      setFormData(prev => ({
        ...prev,
        company: project.company || '',
        cost_center: project.cost_center || '',
        project: project.name,
      }));
    }
  }, [project]);

  const handleInputChange = (field: keyof MaterialRequestFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      items: prev.items.map((item, i) => 
        i === index ? { ...item, [field]: value } : item
      )
    }));
  };

  const addItem = () => {
    setFormData(prev => ({
      ...prev,
      items: [...prev.items, {
        item_code: '',
        item_name: '',
        qty: 1,
        uom: 'Nos',
        required_by: new Date().toISOString().split('T')[0],
        warehouse: ''
      }]
    }));
  };

  const removeItem = (index: number) => {
    if (formData.items.length > 1) {
      setFormData(prev => ({
        ...prev,
        items: prev.items.filter((_, i) => i !== index)
      }));
    }
  };

  const handleSubmit = async () => {
    try {
      setIsSubmitting(true);
      
      if (onSubmit) {
        await onSubmit(formData);
      }
      
      onClose();
    } catch (error) {
      console.error('Error submitting material request:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-5">
      <div className="bg-white rounded-lg max-w-6xl w-full max-h-[90vh] overflow-auto relative">
        {/* Header */}
        <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              Tạo Đơn Yêu Cầu Mua Hàng
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              Dự án: {project.project_name}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full p-2 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Form Content */}
        <div className="p-6">
          {/* Form Actions */}
          <div className="flex justify-end space-x-3 mb-6">
            <button 
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 transition-colors"
            >
              Hủy
            </button>
            <button 
              onClick={() => handleSubmit()} 
              disabled={isSubmitting}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {isSubmitting ? 'Đang lưu...' : 'Lưu Đơn'}
            </button>
          </div>

          {/* Details Section */}
          <div className="bg-white border border-gray-200 rounded-lg mb-6">
            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
              <h3 className="text-lg font-medium text-gray-900">Thông Tin Chi Tiết</h3>
            </div>
            <div className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Series *</label>
                  <select 
                    value={formData.naming_series} 
                    onChange={(e) => handleInputChange('naming_series', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="MAT-MR-YYYY.-">MAT-MR-YYYY.-</option>
                    <option value="MAT-REQ-YYYY.-">MAT-REQ-YYYY.-</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Ngày Giao Dịch *</label>
                  <input
                    type="date"
                    value={formData.transaction_date}
                    onChange={(e) => handleInputChange('transaction_date', e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Người Yêu Cầu</label>
                  <input
                    value={formData.required_by || ''}
                    onChange={(e) => handleInputChange('required_by', e.target.value)}
                    placeholder="Người yêu cầu"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mục Đích *</label>
                  <select 
                    value={formData.material_request_type} 
                    onChange={(e) => handleInputChange('material_request_type', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Chọn mục đích</option>
                    <option value="Purchase">Mua hàng</option>
                    <option value="Material Transfer">Chuyển kho</option>
                    <option value="Material Issue">Xuất kho</option>
                    <option value="Manufacture">Sản xuất</option>
                    <option value="Customer Provided">Khách hàng cung cấp</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Ngày Cần</label>
                  <input
                    type="date"
                    value={formData.schedule_date || ''}
                    onChange={(e) => handleInputChange('schedule_date', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Công Ty *</label>
                  <input
                    value={formData.company}
                    onChange={(e) => handleInputChange('company', e.target.value)}
                    placeholder="Chọn hoặc nhập công ty"
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Items Section */}
          <div className="bg-white border border-gray-200 rounded-lg">
            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900">Danh Sách Vật Tư</h3>
              <button 
                onClick={addItem} 
                className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition-colors"
              >
                + Thêm Dòng
              </button>
            </div>
            <div className="p-4">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-gray-300">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="border border-gray-300 px-3 py-2 text-left text-sm font-medium text-gray-700">STT</th>
                      <th className="border border-gray-300 px-3 py-2 text-left text-sm font-medium text-gray-700">Mã Vật Tư *</th>
                      <th className="border border-gray-300 px-3 py-2 text-left text-sm font-medium text-gray-700">Ngày Cần *</th>
                      <th className="border border-gray-300 px-3 py-2 text-left text-sm font-medium text-gray-700">Số Lượng *</th>
                      <th className="border border-gray-300 px-3 py-2 text-left text-sm font-medium text-gray-700">Kho Đích</th>
                      <th className="border border-gray-300 px-3 py-2 text-left text-sm font-medium text-gray-700">Đơn Vị *</th>
                      <th className="border border-gray-300 px-3 py-2 text-left text-sm font-medium text-gray-700">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {formData.items.map((item, index) => (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className="border border-gray-300 px-3 py-2 text-sm">{index + 1}</td>
                        <td className="border border-gray-300 px-3 py-2">
                          <ItemSelect
                            value={item.item_code}
                            onChange={(itemCode, itemName) => {
                              handleItemChange(index, 'item_code', itemCode);
                              handleItemChange(index, 'item_name', itemName);
                            }}
                            placeholder="Chọn vật tư"
                            className="text-sm"
                          />
                        </td>
                        <td className="border border-gray-300 px-3 py-2">
                          <input
                            type="date"
                            value={item.required_by}
                            onChange={(e) => handleItemChange(index, 'required_by', e.target.value)}
                            className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </td>
                        <td className="border border-gray-300 px-3 py-2">
                          <input
                            type="number"
                            value={item.qty}
                            onChange={(e) => handleItemChange(index, 'qty', parseFloat(e.target.value) || 0)}
                            min="0"
                            step="0.01"
                            className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </td>
                        <td className="border border-gray-300 px-3 py-2">
                          <input
                            value={item.warehouse || ''}
                            onChange={(e) => handleItemChange(index, 'warehouse', e.target.value)}
                            placeholder="Chọn kho"
                            className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </td>
                        <td className="border border-gray-300 px-3 py-2">
                          <UOMSelect
                            value={item.uom}
                            onChange={(uom) => handleItemChange(index, 'uom', uom)}
                            placeholder="Chọn đơn vị"
                            className="text-sm"
                          />
                        </td>
                        <td className="border border-gray-300 px-3 py-2">
                          <button
                            onClick={() => removeItem(index)}
                            disabled={formData.items.length === 1}
                            className="px-2 py-1 bg-red-600 text-white text-sm rounded hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          >
                            Xóa
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}