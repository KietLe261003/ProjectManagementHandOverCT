import { useState, useEffect } from 'react';
import { MaterialRequestService } from '@/services/purchase/materialRequestService';
import { useMaterialRequest } from '@/services/purchase/materialRequestService';
import type { MaterialRequestFormData, MaterialRequestItemFormData } from '@/types/Purchase/MaterialRequest';

interface MaterialRequestFormProps {
  materialRequestId?: string;
  onSave?: (materialRequest: any) => void;
  onCancel?: () => void;
}

export default function MaterialRequestForm({ 
  materialRequestId, 
  onSave, 
  onCancel 
}: MaterialRequestFormProps) {
  const isEditing = !!materialRequestId;
  
  // Get existing material request if editing
  const { data: existingMaterialRequest, error } = useMaterialRequest(materialRequestId || '');

  const [formData, setFormData] = useState<MaterialRequestFormData>({
    naming_series: 'MAT-MR-YYYY.-',
    material_request_type: 'Purchase',
    transaction_date: new Date().toISOString().split('T')[0],
    schedule_date: '',
    required_by: '',
    company: '',
    items: [],
    requested_by: '',
    department: '',
    cost_center: '',
    project: ''
  });

  const [items, setItems] = useState<MaterialRequestItemFormData[]>([
    {
      item_code: '',
      item_name: '',
      description: '',
      qty: 0,
      uom: '',
      warehouse: '',
      required_by: new Date().toISOString().split('T')[0]
    }
  ]);

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load existing data when editing
  useEffect(() => {
    if (isEditing && existingMaterialRequest) {
      setFormData({
        naming_series: existingMaterialRequest.naming_series || 'MAT-MR-YYYY.-',
        material_request_type: existingMaterialRequest.material_request_type,
        transaction_date: existingMaterialRequest.transaction_date,
        schedule_date: existingMaterialRequest.schedule_date || '',
        required_by: existingMaterialRequest.required_by || '',
        company: existingMaterialRequest.company,
        items: existingMaterialRequest.items,
        requested_by: existingMaterialRequest.requested_by || '',
        department: existingMaterialRequest.department || '',
        cost_center: existingMaterialRequest.cost_center || '',
        project: existingMaterialRequest.project || ''
      });
      setItems(existingMaterialRequest.items || []);
    }
  }, [isEditing, existingMaterialRequest]);

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    const updatedItems = [...items];
    updatedItems[index] = {
      ...updatedItems[index],
      [field]: value
    };
    setItems(updatedItems);
  };

  const addItem = () => {
    setItems([...items, {
      item_code: '',
      item_name: '',
      description: '',
      qty: 0,
      uom: '',
      warehouse: '',
      required_by: new Date().toISOString().split('T')[0]
    }]);
  };

  const removeItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index));
    }
  };

  const handleSave = async (shouldSubmit = false) => {
    try {
      setIsSubmitting(true);

      // Validate form
      const validation = MaterialRequestService.validateMaterialRequest({
        ...formData,
        items
      });

      if (!validation.isValid) {
        console.error(`Validation failed: ${validation.errors.join(', ')}`);
        alert(`Validation failed: ${validation.errors.join(', ')}`);
        return;
      }

      const requestData: MaterialRequestFormData = {
        ...formData,
        items,
        status: shouldSubmit ? 'Submitted' : 'Draft'
      };

      let result;
      if (isEditing) {
        result = await MaterialRequestService.updateMaterialRequest(materialRequestId!, requestData);
        console.log('Material Request updated successfully');
      } else {
        result = await MaterialRequestService.createMaterialRequest(requestData);
        console.log('Material Request created successfully');
      }

      if (shouldSubmit && result.name) {
        await MaterialRequestService.submitMaterialRequest(result.name);
        console.log('Material Request submitted successfully');
      }

      if (onSave) {
        onSave(result);
      }

    } catch (error) {
      console.error('Error saving material request:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (error && isEditing) {
    return <div style={{color: 'red'}}>Error loading Material Request: {error.message}</div>;
  }

  return (
    <div style={{padding: '20px', maxWidth: '1200px', margin: '0 auto'}}>
      {/* Header */}
      <div style={{marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
        <div>
          <h1 style={{fontSize: '24px', fontWeight: 'bold', margin: '0 0 8px 0'}}>
            {isEditing ? 'Edit Material Request' : 'New Material Request'}
          </h1>
          <p style={{color: '#666', margin: 0}}>
            {isEditing ? 'Update existing material request' : 'Create a new material request'}
          </p>
        </div>
        <div style={{display: 'flex', gap: '10px'}}>
          <button 
            onClick={onCancel}
            style={{padding: '8px 16px', border: '1px solid #ccc', background: 'white', cursor: 'pointer'}}
          >
            Cancel
          </button>
          <button 
            onClick={() => handleSave(false)} 
            disabled={isSubmitting}
            style={{padding: '8px 16px', border: '1px solid #007bff', background: '#007bff', color: 'white', cursor: 'pointer'}}
          >
            Save
          </button>
          <button 
            onClick={() => handleSave(true)} 
            disabled={isSubmitting}
            style={{padding: '8px 16px', border: '1px solid #28a745', background: '#28a745', color: 'white', cursor: 'pointer'}}
          >
            Submit
          </button>
        </div>
      </div>

      {/* Details Section */}
      <div style={{border: '1px solid #ddd', borderRadius: '8px', marginBottom: '20px'}}>
        <div style={{padding: '16px', borderBottom: '1px solid #ddd', background: '#f8f9fa'}}>
          <h3 style={{margin: 0, fontSize: '18px'}}>Details</h3>
        </div>
        <div style={{padding: '16px'}}>
          <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px'}}>
            <div>
              <label style={{display: 'block', marginBottom: '4px', fontWeight: 'bold'}}>Series *</label>
              <select 
                value={formData.naming_series} 
                onChange={(e) => handleInputChange('naming_series', e.target.value)}
                style={{width: '100%', padding: '8px', border: '1px solid #ccc', borderRadius: '4px'}}
              >
                <option value="MAT-MR-YYYY.-">MAT-MR-YYYY.-</option>
                <option value="MAT-REQ-YYYY.-">MAT-REQ-YYYY.-</option>
              </select>
            </div>

            <div>
              <label style={{display: 'block', marginBottom: '4px', fontWeight: 'bold'}}>Transaction Date *</label>
              <input
                id="transaction_date"
                type="date"
                value={formData.transaction_date}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleInputChange('transaction_date', e.target.value)}
                required
                style={{width: '100%', padding: '8px', border: '1px solid #ccc', borderRadius: '4px'}}
              />
            </div>

            <div>
              <label style={{display: 'block', marginBottom: '4px', fontWeight: 'bold'}}>Required By</label>
              <input
                id="required_by"
                value={formData.required_by || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleInputChange('required_by', e.target.value)}
                placeholder="Person who requested"
                style={{width: '100%', padding: '8px', border: '1px solid #ccc', borderRadius: '4px'}}
              />
            </div>

            <div>
              <label style={{display: 'block', marginBottom: '4px', fontWeight: 'bold'}}>Purpose *</label>
              <select 
                value={formData.material_request_type} 
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => handleInputChange('material_request_type', e.target.value)}
                style={{width: '100%', padding: '8px', border: '1px solid #ccc', borderRadius: '4px'}}
              >
                <option value="">Select purpose</option>
                <option value="Purchase">Purchase</option>
                <option value="Material Transfer">Material Transfer</option>
                <option value="Material Issue">Material Issue</option>
                <option value="Manufacture">Manufacture</option>
                <option value="Customer Provided">Customer Provided</option>
              </select>
            </div>

            <div>
              <label style={{display: 'block', marginBottom: '4px', fontWeight: 'bold'}}>Schedule Date</label>
              <input
                id="schedule_date"
                type="date"
                value={formData.schedule_date || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleInputChange('schedule_date', e.target.value)}
                style={{width: '100%', padding: '8px', border: '1px solid #ccc', borderRadius: '4px'}}
              />
            </div>

            <div>
              <label style={{display: 'block', marginBottom: '4px', fontWeight: 'bold'}}>Company *</label>
              <input
                id="company"
                value={formData.company}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleInputChange('company', e.target.value)}
                placeholder="Select or enter company"
                required
                style={{width: '100%', padding: '8px', border: '1px solid #ccc', borderRadius: '4px'}}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Items Section */}
      <div style={{border: '1px solid #ddd', borderRadius: '8px', marginBottom: '20px'}}>
        <div style={{padding: '16px', borderBottom: '1px solid #ddd', background: '#f8f9fa', display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
          <h3 style={{margin: 0, fontSize: '18px'}}>Items</h3>
          <button onClick={addItem} style={{padding: '8px 16px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer'}}>
            + Add Row
          </button>
        </div>
        <div style={{padding: '16px'}}>
          <div style={{overflowX: 'auto'}}>
            <table style={{width: '100%', borderCollapse: 'collapse', border: '1px solid #ddd'}}>
              <thead>
                <tr style={{backgroundColor: '#f8f9fa'}}>
                  <th style={{padding: '12px', border: '1px solid #ddd', textAlign: 'left'}}>No.</th>
                  <th style={{padding: '12px', border: '1px solid #ddd', textAlign: 'left'}}>Item Code *</th>
                  <th style={{padding: '12px', border: '1px solid #ddd', textAlign: 'left'}}>Required By *</th>
                  <th style={{padding: '12px', border: '1px solid #ddd', textAlign: 'left'}}>Quantity *</th>
                  <th style={{padding: '12px', border: '1px solid #ddd', textAlign: 'left'}}>Target Warehouse</th>
                  <th style={{padding: '12px', border: '1px solid #ddd', textAlign: 'left'}}>UOM *</th>
                  <th style={{padding: '12px', border: '1px solid #ddd', textAlign: 'left'}}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={index}>
                    <td style={{padding: '8px', border: '1px solid #ddd'}}>{index + 1}</td>
                    <td style={{padding: '8px', border: '1px solid #ddd'}}>
                      <input
                        value={item.item_code}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleItemChange(index, 'item_code', e.target.value)}
                        placeholder="Select item"
                        style={{width: '100%', padding: '4px', border: '1px solid #ccc', borderRadius: '4px'}}
                      />
                    </td>
                    <td style={{padding: '8px', border: '1px solid #ddd'}}>
                      <input
                        type="date"
                        value={item.required_by}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleItemChange(index, 'required_by', e.target.value)}
                        style={{width: '100%', padding: '4px', border: '1px solid #ccc', borderRadius: '4px'}}
                      />
                    </td>
                    <td style={{padding: '8px', border: '1px solid #ddd'}}>
                      <input
                        type="number"
                        value={item.qty}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleItemChange(index, 'qty', parseFloat(e.target.value) || 0)}
                        min="0"
                        step="0.01"
                        style={{width: '100%', padding: '4px', border: '1px solid #ccc', borderRadius: '4px'}}
                      />
                    </td>
                    <td style={{padding: '8px', border: '1px solid #ddd'}}>
                      <input
                        value={item.warehouse || ''}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleItemChange(index, 'warehouse', e.target.value)}
                        placeholder="Select warehouse"
                        style={{width: '100%', padding: '4px', border: '1px solid #ccc', borderRadius: '4px'}}
                      />
                    </td>
                    <td style={{padding: '8px', border: '1px solid #ddd'}}>
                      <input
                        value={item.uom}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleItemChange(index, 'uom', e.target.value)}
                        placeholder="Unit"
                        style={{width: '100%', padding: '4px', border: '1px solid #ccc', borderRadius: '4px'}}
                      />
                    </td>
                    <td style={{padding: '8px', border: '1px solid #ddd'}}>
                      <button
                        onClick={() => removeItem(index)}
                        disabled={items.length === 1}
                        style={{padding: '4px 8px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer'}}
                      >
                        Delete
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
  );
}