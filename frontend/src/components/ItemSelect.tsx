import { useState, useEffect, useRef } from 'react';
import { useFrappeGetDocList, useFrappeCreateDoc } from 'frappe-react-sdk';

interface ItemSelectProps {
  value: string;
  onChange: (itemCode: string, itemName: string) => void;
  placeholder?: string;
  className?: string;
}

interface Item {
  name: string;
  item_name: string;
  item_group?: string;
  description?: string;
}

export function ItemSelect({ value, onChange, placeholder = "Chọn Item", className = "" }: ItemSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newItemData, setNewItemData] = useState({
    item_code: '',
    item_name: '',
    item_group: 'Products',
    description: ''
  });
  
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch items from ERPNext
  const { data: items, isLoading, mutate: refetchItems } = useFrappeGetDocList(
    'Item',
    {
      fields: ['name', 'item_name', 'item_group', 'description'],
      filters: searchTerm ? [['name', 'like', `%${searchTerm}%`], ['item_name', 'like', `%${searchTerm}%`]] : undefined,
      limit: 10,
      orderBy: {
        field: 'modified',
        order: 'desc'
      }
    }
  );

  // Create new item
  const { createDoc: createItem, loading: creating } = useFrappeCreateDoc();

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

  const handleSelectItem = (item: Item) => {
    onChange(item.name, item.item_name);
    setIsOpen(false);
    setSearchTerm('');
  };

  const handleCreateNewItem = async () => {
    try {
      const result = await createItem('Item', {
        item_code: newItemData.item_code,
        item_name: newItemData.item_name,
        item_group: newItemData.item_group,
        description: newItemData.description,
        is_stock_item: 1,
        include_item_in_manufacturing: 1,
        allow_alternative_item: 1,
        maintain_stock: 1
      });
      
      if (result) {
        onChange(result.name, result.item_name);
        setShowCreateForm(false);
        setIsOpen(false);
        setNewItemData({
          item_code: '',
          item_name: '',
          item_group: 'Products',
          description: ''
        });
        refetchItems();
      }
    } catch (error) {
      console.error('Error creating item:', error);
      alert('Lỗi khi tạo item mới');
    }
  };

  const selectedItem = items?.find(item => item.name === value);

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <div
        className="w-full px-3 py-2 border border-gray-300 rounded-md cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
        onClick={() => setIsOpen(!isOpen)}
      >
        {selectedItem ? (
          <div>
            <div className="font-medium">{selectedItem.name}</div>
            <div className="text-sm text-gray-500">{selectedItem.item_name}</div>
          </div>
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
              placeholder="Tìm kiếm item..."
              className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              autoFocus
            />
          </div>

          {/* Items list */}
          <div className="max-h-48 overflow-y-auto">
            {isLoading ? (
              <div className="p-2 text-center text-gray-500">Đang tải...</div>
            ) : items && items.length > 0 ? (
              items.map((item: Item) => (
                <div
                  key={item.name}
                  className="p-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100"
                  onClick={() => handleSelectItem(item)}
                >
                  <div className="font-medium text-sm">{item.name}</div>
                  <div className="text-xs text-gray-600">{item.item_name}</div>
                  {item.item_group && (
                    <div className="text-xs text-blue-600">{item.item_group}</div>
                  )}
                </div>
              ))
            ) : (
              <div className="p-2 text-center text-gray-500">Không tìm thấy item</div>
            )}
          </div>

          {/* Create new item option */}
          <div className="border-t">
            {!showCreateForm ? (
              <button
                className="w-full p-2 text-left text-blue-600 hover:bg-blue-50 flex items-center"
                onClick={() => setShowCreateForm(true)}
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Tạo Item mới
              </button>
            ) : (
              <div className="p-3 bg-gray-50">
                <div className="space-y-2">
                  <input
                    type="text"
                    value={newItemData.item_code}
                    onChange={(e) => setNewItemData(prev => ({...prev, item_code: e.target.value}))}
                    placeholder="Mã Item *"
                    className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    value={newItemData.item_name}
                    onChange={(e) => setNewItemData(prev => ({...prev, item_name: e.target.value}))}
                    placeholder="Tên Item *"
                    className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    value={newItemData.item_group}
                    onChange={(e) => setNewItemData(prev => ({...prev, item_group: e.target.value}))}
                    placeholder="Nhóm Item"
                    className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <textarea
                    value={newItemData.description}
                    onChange={(e) => setNewItemData(prev => ({...prev, description: e.target.value}))}
                    placeholder="Mô tả"
                    className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                    rows={2}
                  />
                  <div className="flex space-x-2 pt-2">
                    <button
                      onClick={handleCreateNewItem}
                      disabled={creating || !newItemData.item_code || !newItemData.item_name}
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