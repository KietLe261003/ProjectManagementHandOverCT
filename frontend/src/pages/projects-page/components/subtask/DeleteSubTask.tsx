import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useFrappePostCall, useFrappeDeleteDoc } from 'frappe-react-sdk';
import { useTaskProgressCalculation } from '@/services/taskProgressService';
import { AlertTriangle } from 'lucide-react';

interface DeleteSubTaskProps {
  subtask: any;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const DeleteSubTask: React.FC<DeleteSubTaskProps> = ({ subtask, isOpen, onClose, onSuccess }) => {
  const { call: deleteSubTask, loading, error } = useFrappePostCall('frappe.client.delete');
  const { deleteDoc } = useFrappeDeleteDoc();
  const { calculateAndUpdateTaskProgress } = useTaskProgressCalculation();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!subtask) return;

    setIsDeleting(true);
    try {
      // Step 1: Fetch tất cả File attachments của SubTask này
      const filesResponse = await fetch('/api/method/frappe.client.get_list', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': (window as any).csrf_token || ''
        },
        credentials: 'include',
        body: JSON.stringify({
          doctype: 'File',
          fields: ['name'],
          filters: [
            ['attached_to_doctype', '=', 'SubTask'],
            ['attached_to_name', '=', subtask.name]
          ],
        })
      });

      if (filesResponse.ok) {
        const filesResult = await filesResponse.json();
        const files = filesResult.message || [];

        // Xóa dependencies của từng File trước khi xóa File
        if (files.length > 0) {
          for (const file of files) {
            try {
              // Fetch all status_File records
              const statusFileResponse = await fetch('/api/method/frappe.client.get_list', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Accept': 'application/json',
                  'X-Frappe-CSRF-Token': (window as any).csrf_token || ''
                },
                credentials: 'include',
                body: JSON.stringify({
                  doctype: 'status_File',
                  fields: ['name', 'file_name'],
                  filters: [],
                  limit: 0
                })
              });

              if (statusFileResponse.ok) {
                const statusFileResult = await statusFileResponse.json();
                const allStatusFiles = statusFileResult.message || [];
                
                // Filter to find matching status_File records
                const matchingStatusFiles = allStatusFiles.filter((sf: any) => sf.file_name === file.name);

                // Xóa tất cả matching status_File records
                for (const statusFile of matchingStatusFiles) {
                  try {
                    await deleteDoc('status_File', statusFile.name);
                  } catch (statusError) {
                    console.error('Error deleting status record:', statusFile.name, statusError);
                  }
                }
              }
            } catch (statusFileError) {
              console.warn('Could not delete status_File for file:', file.name, statusFileError);
            }

            // Sau khi xóa status_File, mới xóa File
            try {
              await deleteDoc('File', file.name);
            } catch (fileError) {
              console.error('Error deleting file:', file.name, fileError);
            }
          }
        }
      }

      // Step 2: Xóa SubTask
      await deleteSubTask({
        doctype: 'SubTask',
        name: subtask.name
      });
      
      // Cập nhật progress của parent task sau khi xóa subtask
      if (subtask.task) {
        try {
          await calculateAndUpdateTaskProgress(subtask.task);
        } catch (error) {
          console.error('Error updating task progress after subtask deletion:', error);
        }
      }
      
      if (onSuccess) {
        onSuccess();
      }
      
      onClose();
    } catch (err) {
      console.error('Error deleting subtask:', err);
      alert('Error deleting subtask. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCancel = () => {
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-600">
            <AlertTriangle className="h-5 w-5" />
            Delete SubTask
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="text-sm text-gray-600">
            Are you sure you want to delete this subtask? This action cannot be undone.
          </div>
          
          {subtask && (
            <div className="p-3 bg-gray-50 rounded-md border">
              <div className="font-medium text-gray-900">{subtask.subject}</div>
              <div className="text-sm text-gray-600">Status: {subtask.status || 'Open'}</div>
              <div className="text-sm text-gray-600">Progress: {subtask.progress || 0}%</div>
              <div className="text-sm text-gray-600">Task: {subtask.task}</div>
            </div>
          )}

          <div className="bg-red-50 border border-red-200 rounded-md p-3">
            <div className="text-sm text-red-800">
              <strong>Warning:</strong> Deleting this subtask will also remove:
            </div>
            <ul className="text-sm text-red-700 mt-1 ml-4 list-disc">
              <li><strong>Delete ALL status_File records</strong> (file status tracking linked to file attachments)</li>
              <li><strong>Delete ALL file attachments/documents</strong> (files attached to this subtask)</li>
              <li>All subtask progress data</li>
              <li>Subtask timeline and activities</li>
              <li>Related comments</li>
              <li>Any associated time logs</li>
            </ul>
          </div>

          {/* Error Display */}
          {error && (
            <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md">
              <p><strong>Error:</strong> {error.message || 'Failed to delete subtask'}</p>
            </div>
          )}
        </div>

        <DialogFooter className="flex gap-2">
          <Button type="button" variant="outline" onClick={handleCancel} disabled={isDeleting}>
            Cancel
          </Button>
          <Button 
            type="button" 
            variant="destructive" 
            onClick={handleDelete}
            disabled={isDeleting || loading}
          >
            {isDeleting ? 'Deleting...' : loading ? 'Deleting...' : 'Delete SubTask'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DeleteSubTask;
