import { useState, useEffect, useRef } from 'react';
import { useFrappeGetDocList, useFrappeCreateDoc } from 'frappe-react-sdk';

interface UOMSelectProps {
  value: string;
  onChange: (uom: string) => void;
  placeholder?: string;
  className?: string;
}

interface UOM {
  name: string;
  uom_name?: string;
  must_be_whole_number?: number;
}

export function UOMSelect({ value, onChange, placeholder = "Chọn UOM", className = "" }: UOMSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newUOMData, setNewUOMData] = useState({
    uom_name: '',
    must_be_whole_number: 0
  });
  
  // Common UOMs as fallback
  const commonUOMs = [
    { name: 'Nos', uom_name: 'Nos' },
    { name: 'Kg', uom_name: 'Kg' },
    { name: 'Gram', uom_name: 'Gram' },
    { name: 'Meter', uom_name: 'Meter' },
    { name: 'Liter', uom_name: 'Liter' },
    { name: 'Piece', uom_name: 'Piece' },
    { name: 'Set', uom_name: 'Set' },
    { name: 'Box', uom_name: 'Box' }
  ];
  
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch UOMs from ERPNext
  const { data: uoms, isLoading, mutate: refetchUOMs } = useFrappeGetDocList(
    'UOM',
    {
      fields: ['name', 'uom_name', 'must_be_whole_number'],
      filters: searchTerm ? [['uom_name', 'like', `%${searchTerm}%`]] : undefined,
      limit: 20,
      orderBy: {
        field: 'uom_name',
        order: 'asc'
      }
    }
  );

  // Create new UOM
  const { createDoc: createUOM, loading: creating } = useFrappeCreateDoc();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setShowCreateForm(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectUOM = (uom: UOM) => {
    onChange(uom.uom_name || uom.name);
    setIsOpen(false);
    setSearchTerm('');
  };

  const handleCreateNewUOM = async () => {
    try {
      const result = await createUOM('UOM', {
        uom_name: newUOMData.uom_name,
        must_be_whole_number: newUOMData.must_be_whole_number
      });
      
      if (result) {
        onChange(result.uom_name || result.name);
        setShowCreateForm(false);
        setIsOpen(false);
        setNewUOMData({
          uom_name: '',
          must_be_whole_number: 0
        });
        refetchUOMs();
      }
    } catch (error) {
      console.error('Error creating UOM:', error);
      alert('Lỗi khi tạo UOM mới');
    }
  };

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <div
        className="w-full px-3 py-2 border border-gray-300 rounded-md cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
        onClick={() => setIsOpen(!isOpen)}
      >
        {value ? (
          <span>{value}</span>
        ) : (
          <span className="text-gray-500">{placeholder}</span>
        )}
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-64 overflow-y-auto">
          {/* Search input */}
          <div className="p-2 border-b">
            <input
              ref={inputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm kiếm UOM..."
              className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              autoFocus
            />
          </div>

          {/* UOMs list */}
          <div className="max-h-48 overflow-y-auto">
            {isLoading ? (
              <div className="p-2 text-center text-gray-500">Đang tải...</div>
            ) : uoms && uoms.length > 0 ? (
              uoms.map((uom: UOM) => (
                <div
                  key={uom.name}
                  className="p-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100"
                  onClick={() => handleSelectUOM(uom)}
                >
                  <div className="font-medium text-sm">{uom.uom_name || uom.name}</div>
                  {uom.must_be_whole_number ? (
                    <div className="text-xs text-gray-600">Số nguyên</div>
                  ) : null}
                </div>
              ))
            ) : commonUOMs.filter(uom => 
                searchTerm === '' || uom.uom_name.toLowerCase().includes(searchTerm.toLowerCase())
              ).length > 0 ? (
              commonUOMs
                .filter(uom => searchTerm === '' || uom.uom_name.toLowerCase().includes(searchTerm.toLowerCase()))
                .map((uom) => (
                <div
                  key={uom.name}
                  className="p-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100"
                  onClick={() => handleSelectUOM(uom)}
                >
                  <div className="font-medium text-sm">{uom.uom_name}</div>
                  <div className="text-xs text-blue-600">Common UOM</div>
                </div>
              ))
            ) : (
              <div className="p-2 text-center text-gray-500">Không tìm thấy UOM</div>
            )}
          </div>

          {/* Create new UOM option */}
          <div className="border-t">
            {!showCreateForm ? (
              <button
                className="w-full p-2 text-left text-blue-600 hover:bg-blue-50 flex items-center"
                onClick={() => setShowCreateForm(true)}
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Tạo UOM mới
              </button>
            ) : (
              <div className="p-3 bg-gray-50">
                <div className="space-y-2">
                  <input
                    type="text"
                    value={newUOMData.uom_name}
                    onChange={(e) => setNewUOMData(prev => ({...prev, uom_name: e.target.value}))}
                    placeholder="Tên UOM *"
                    className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <label className="flex items-center text-sm">
                    <input
                      type="checkbox"
                      checked={newUOMData.must_be_whole_number === 1}
                      onChange={(e) => setNewUOMData(prev => ({...prev, must_be_whole_number: e.target.checked ? 1 : 0}))}
                      className="mr-2"
                    />
                    Chỉ cho phép số nguyên
                  </label>
                  <div className="flex space-x-2 pt-2">
                    <button
                      onClick={handleCreateNewUOM}
                      disabled={creating || !newUOMData.uom_name}
                      className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {creating ? 'Đang tạo...' : 'Tạo'}
                    </button>
                    <button
                      onClick={() => setShowCreateForm(false)}
                      className="px-3 py-1 bg-gray-300 text-gray-700 text-sm rounded hover:bg-gray-400"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}