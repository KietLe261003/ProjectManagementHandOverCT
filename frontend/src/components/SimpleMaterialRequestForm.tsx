// Simple Material Request Form Component
// This is a basic HTML form for creating Material Requests

import { useState, useEffect } from 'react';
import { MaterialRequestService } from '@/services/purchase/materialRequestService';
import { useMaterialRequest } from '@/services/purchase/materialRequestService';
import type { MaterialRequestFormData, MaterialRequestItemFormData } from '@/types/Purchase/MaterialRequest';

interface MaterialRequestFormProps {
  materialRequestId?: string;
  onSave?: (materialRequest: any) => void;
  onCancel?: () => void;
}

export default function SimpleMaterialRequestForm({ 
  materialRequestId, 
  onSave, 
  onCancel 
}: MaterialRequestFormProps) {
  const isEditing = !!materialRequestId;
  const { data: existingMaterialRequest, error } = useMaterialRequest(materialRequestId || '');

  const [formData, setFormData] = useState<MaterialRequestFormData>({
    naming_series: 'MAT-MR-YYYY.-',
    material_request_type: 'Purchase',
    transaction_date: new Date().toISOString().split('T')[0],
    company: '',
    items: []
  });

  const [items, setItems] = useState<MaterialRequestItemFormData[]>([
    {
      item_code: '',
      item_name: '',
      qty: 0,
      uom: '',
      required_by: new Date().toISOString().split('T')[0]
    }
  ]);

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isEditing && existingMaterialRequest) {
      setFormData({
        naming_series: existingMaterialRequest.naming_series || 'MAT-MR-YYYY.-',
        material_request_type: existingMaterialRequest.material_request_type,
        transaction_date: existingMaterialRequest.transaction_date,
        company: existingMaterialRequest.company,
        items: existingMaterialRequest.items
      });
      setItems(existingMaterialRequest.items || []);
    }
  }, [isEditing, existingMaterialRequest]);

  const handleSave = async (shouldSubmit = false) => {
    try {
      setIsSubmitting(true);
      
      const requestData: MaterialRequestFormData = {
        ...formData,
        items,
        status: shouldSubmit ? 'Submitted' : 'Draft'
      };

      let result;
      if (isEditing) {
        result = await MaterialRequestService.updateMaterialRequest(materialRequestId!, requestData);
      } else {
        result = await MaterialRequestService.createMaterialRequest(requestData);
      }

      if (shouldSubmit && result.name) {
        await MaterialRequestService.submitMaterialRequest(result.name);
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
    return <div>Error loading Material Request: {error.message}</div>;
  }

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <h1>{isEditing ? 'Edit' : 'New'} Material Request</h1>
      
      <form onSubmit={(e) => { e.preventDefault(); handleSave(false); }}>
        <div style={{ marginBottom: '20px' }}>
          <label>Series:</label>
          <select 
            value={formData.naming_series || ''} 
            onChange={(e) => setFormData({...formData, naming_series: e.target.value})}
          >
            <option value="MAT-MR-YYYY.-">MAT-MR-YYYY.-</option>
            <option value="MAT-REQ-YYYY.-">MAT-REQ-YYYY.-</option>
          </select>
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label>Purpose:</label>
          <select 
            value={formData.material_request_type} 
            onChange={(e) => setFormData({...formData, material_request_type: e.target.value as any})}
          >
            <option value="Purchase">Purchase</option>
            <option value="Material Transfer">Material Transfer</option>
            <option value="Material Issue">Material Issue</option>
          </select>
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label>Transaction Date:</label>
          <input
            type="date"
            value={formData.transaction_date}
            onChange={(e) => setFormData({...formData, transaction_date: e.target.value})}
            required
          />
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label>Company:</label>
          <input
            value={formData.company}
            onChange={(e) => setFormData({...formData, company: e.target.value})}
            placeholder="Enter company name"
            required
          />
        </div>

        <h3>Items</h3>
        {items.map((item, index) => (
          <div key={index} style={{ border: '1px solid #ccc', padding: '10px', margin: '10px 0' }}>
            <div>
              <label>Item Code:</label>
              <input
                value={item.item_code}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = {...newItems[index], item_code: e.target.value};
                  setItems(newItems);
                }}
                placeholder="Enter item code"
              />
            </div>
            <div>
              <label>Quantity:</label>
              <input
                type="number"
                value={item.qty}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = {...newItems[index], qty: parseFloat(e.target.value) || 0};
                  setItems(newItems);
                }}
                min="0"
              />
            </div>
            <div>
              <label>UOM:</label>
              <input
                value={item.uom}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = {...newItems[index], uom: e.target.value};
                  setItems(newItems);
                }}
                placeholder="Unit of measure"
              />
            </div>
            <div>
              <label>Required By:</label>
              <input
                type="date"
                value={item.required_by}
                onChange={(e) => {
                  const newItems = [...items];
                  newItems[index] = {...newItems[index], required_by: e.target.value};
                  setItems(newItems);
                }}
              />
            </div>
            {items.length > 1 && (
              <button 
                type="button"
                onClick={() => setItems(items.filter((_, i) => i !== index))}
                style={{ background: 'red', color: 'white', padding: '5px 10px' }}
              >
                Remove
              </button>
            )}
          </div>
        ))}

        <button 
          type="button"
          onClick={() => setItems([...items, {
            item_code: '',
            item_name: '',
            qty: 0,
            uom: '',
            required_by: new Date().toISOString().split('T')[0]
          }])}
          style={{ background: 'blue', color: 'white', padding: '5px 10px', margin: '10px 0' }}
        >
          Add Item
        </button>

        <div style={{ marginTop: '20px' }}>
          <button 
            type="submit" 
            disabled={isSubmitting}
            style={{ background: 'green', color: 'white', padding: '10px 20px', marginRight: '10px' }}
          >
            {isSubmitting ? 'Saving...' : 'Save'}
          </button>
          <button 
            type="button"
            onClick={() => handleSave(true)} 
            disabled={isSubmitting}
            style={{ background: 'orange', color: 'white', padding: '10px 20px', marginRight: '10px' }}
          >
            {isSubmitting ? 'Submitting...' : 'Submit'}
          </button>
          <button 
            type="button"
            onClick={onCancel}
            style={{ background: 'gray', color: 'white', padding: '10px 20px' }}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}