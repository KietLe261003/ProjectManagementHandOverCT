import React, { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { PhaseDocument } from '@/types/Todo/PhaseDocument';

interface DocumentStatusDialogProps {
  isOpen: boolean;
  onClose: () => void;
  document: PhaseDocument | null;
  onStatusUpdate: (newStatus: string) => Promise<void>;
}

const DocumentStatusDialog: React.FC<DocumentStatusDialogProps> = ({
  isOpen,
  onClose,
  document,
  onStatusUpdate
}) => {
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [isUpdating, setIsUpdating] = useState(false);

  const handleStatusChange = (value: string) => {
    setSelectedStatus(value);
  };

  const handleUpdate = async () => {
    if (!selectedStatus || !document) return;
    
    setIsUpdating(true);
    try {
      await onStatusUpdate(selectedStatus);
      setSelectedStatus('');
      onClose();
    } catch (error) {
      console.error('Error updating status:', error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleClose = () => {
    setSelectedStatus('');
    onClose();
  };

  if (!document) return null;

  const statusOptions = [
    { value: 'Trống', label: 'Trống', color: 'bg-gray-100 text-gray-800' },
    { value: 'Nháp', label: 'Nháp', color: 'bg-blue-100 text-blue-800' },
    { value: 'Chờ Duyệt', label: 'Chờ Duyệt', color: 'bg-yellow-100 text-yellow-800' },
    { value: 'Đã Duyệt', label: 'Đã Duyệt', color: 'bg-green-100 text-green-800' }
  ];

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Cập nhật trạng thái tài liệu</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div>
            <p className="text-sm text-gray-600 mb-2">Tài liệu:</p>
            <p className="font-medium">{document.documentname}</p>
          </div>

          <div>
            <p className="text-sm text-gray-600 mb-2">Trạng thái hiện tại:</p>
            <Badge 
              variant="outline" 
              className={`${
                document.status === 'Đã Duyệt' ? 'bg-green-100 text-green-800' :
                document.status === 'Chờ Duyệt' ? 'bg-yellow-100 text-yellow-800' :
                document.status === 'Nháp' ? 'bg-blue-100 text-blue-800' :
                'bg-gray-100 text-gray-800'
              }`}
            >
              {document.status}
            </Badge>
          </div>


          <div>
            <p className="text-sm text-gray-600 mb-3">Chọn trạng thái mới:</p>
            <select 
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={selectedStatus}
              onChange={(e) => handleStatusChange(e.target.value)}
            >
              <option value="">Chọn trạng thái...</option>
              {statusOptions.map((option) => (
                <option 
                  key={option.value} 
                  value={option.value}
                  disabled={option.value === document.status}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={isUpdating}>
            Hủy
          </Button>
          <Button 
            onClick={handleUpdate} 
            disabled={!selectedStatus || selectedStatus === document.status || isUpdating}
          >
            {isUpdating ? 'Đang cập nhật...' : 'Cập nhật'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DocumentStatusDialog;