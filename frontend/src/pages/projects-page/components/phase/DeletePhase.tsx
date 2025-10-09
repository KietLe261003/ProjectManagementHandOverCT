import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useFrappePostCall, useFrappeDeleteDoc } from 'frappe-react-sdk';
import { AlertTriangle } from 'lucide-react';

interface DeletePhaseProps {
  phase: any;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const DeletePhase: React.FC<DeletePhaseProps> = ({ phase, isOpen, onClose, onSuccess }) => {
  const { call: deletePhase, loading, error } = useFrappePostCall('frappe.client.delete');
  const { deleteDoc } = useFrappeDeleteDoc();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!phase) return;

    setIsDeleting(true);
    try {
      // Step 1: Fetch và xóa tất cả Tasks liên quan đến Phase này
      const tasksResponse = await fetch('/api/method/frappe.client.get_list', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Frappe-CSRF-Token': (window as any).csrf_token || ''
        },
        credentials: 'include',
        body: JSON.stringify({
          doctype: 'Task',
          fields: ['name'],
          filters: [
            ['custom_phase', '=', phase.name]
          ],
        })
      });

      if (tasksResponse.ok) {
        const tasksResult = await tasksResponse.json();
        const tasks = tasksResult.message || [];

        // Xóa từng Task (và tất cả dependencies của Task)
        if (tasks.length > 0) {
          for (const task of tasks) {
            try {
              // Xóa File attachments của Task
              const taskFilesResponse = await fetch('/api/method/frappe.client.get_list', {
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
                    ['attached_to_doctype', '=', 'Task'],
                    ['attached_to_name', '=', task.name]
                  ],
                })
              });

              if (taskFilesResponse.ok) {
                const taskFilesResult = await taskFilesResponse.json();
                const taskFiles = taskFilesResult.message || [];

                for (const file of taskFiles) {
                  try {
                    // Xóa status_File của file này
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
                      const matchingStatusFiles = allStatusFiles.filter((sf: any) => sf.file_name === file.name);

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

                  // Xóa File
                  try {
                    await deleteDoc('File', file.name);
                  } catch (fileError) {
                    console.error('Error deleting file:', file.name, fileError);
                  }
                }
              }

              // Xóa TaskTeam_Approver của Task
              const approverResponse = await fetch('/api/method/frappe.client.get_list', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Accept': 'application/json',
                  'X-Frappe-CSRF-Token': (window as any).csrf_token || ''
                },
                credentials: 'include',
                body: JSON.stringify({
                  doctype: 'TaskTeam_Approver',
                  fields: ['name'],
                  filters: [['task', '=', task.name]],
                })
              });

              if (approverResponse.ok) {
                const approverResult = await approverResponse.json();
                const approvers = approverResult.message || [];

                for (const approver of approvers) {
                  try {
                    await deleteDoc('TaskTeam_Approver', approver.name);
                  } catch (approverError) {
                    console.error('Error deleting approver:', approver.name, approverError);
                  }
                }
              }

              // Xóa SubTasks của Task
              const subtaskResponse = await fetch('/api/method/frappe.client.get_list', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Accept': 'application/json',
                  'X-Frappe-CSRF-Token': (window as any).csrf_token || ''
                },
                credentials: 'include',
                body: JSON.stringify({
                  doctype: 'SubTask',
                  fields: ['name'],
                  filters: [['task', '=', task.name]],
                })
              });

              if (subtaskResponse.ok) {
                const subtaskResult = await subtaskResponse.json();
                const subtasks = subtaskResult.message || [];

                for (const subtask of subtasks) {
                  try {
                    await deleteDoc('SubTask', subtask.name);
                  } catch (subtaskError) {
                    console.error('Error deleting subtask:', subtask.name, subtaskError);
                  }
                }
              }

              // Cuối cùng xóa Task
              await deleteDoc('Task', task.name);
            } catch (taskError) {
              console.error('Error deleting task:', task.name, taskError);
            }
          }
        }
      }

      // Step 2: Fetch tất cả File attachments của Phase này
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
            ['attached_to_doctype', '=', 'project_phase'],
            ['attached_to_name', '=', phase.name]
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

      // Step 3: Xóa Phase
      await deletePhase({
        doctype: 'project_phase',
        name: phase.name
      });
      
      if (onSuccess) {
        onSuccess();
      }
      
      onClose();
    } catch (err) {
      console.error('Error deleting phase:', err);
      alert('Error deleting phase. Please try again.');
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
            Delete Phase
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="text-sm text-gray-600">
            Are you sure you want to delete this phase? This action cannot be undone.
          </div>
          
          {phase && (
            <div className="p-3 bg-gray-50 rounded-md border">
              <div className="font-medium text-gray-900">{phase.subject}</div>
              <div className="text-sm text-gray-600">Status: {phase.status || 'Open'}</div>
              <div className="text-sm text-gray-600">Priority: {phase.priority || 'Medium'}</div>
            </div>
          )}

          <div className="bg-red-50 border border-red-200 rounded-md p-3">
            <div className="text-sm text-red-800">
              <strong>⚠️ Warning:</strong> Deleting this phase will automatically:
            </div>
            <ul className="text-sm text-red-700 mt-1 ml-4 list-disc">
              <li><strong>Delete ALL Tasks</strong> associated with this phase</li>
              <li><strong>Delete ALL SubTasks</strong> of those tasks</li>
              <li><strong>Delete ALL TaskTeam_Approver records</strong> for those tasks</li>
              <li><strong>Delete ALL status_File records</strong> for task file attachments</li>
              <li><strong>Delete ALL file attachments/documents</strong> from tasks</li>
              <li><strong>Delete ALL status_File records</strong> for phase file attachments</li>
              <li><strong>Delete ALL file attachments/documents</strong> from this phase</li>
              <li>All phase progress data</li>
              <li>Phase timeline and milestones</li>
              <li>Related comments</li>
            </ul>
            <div className="text-xs text-red-600 mt-2 font-medium">
              💡 The system will automatically handle ALL dependencies including tasks, subtasks, approvers, and files.
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md">
              <p><strong>Error:</strong> {error.message || 'Failed to delete phase'}</p>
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
            {isDeleting ? 'Deleting...' : loading ? 'Deleting...' : 'Delete Phase'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DeletePhase;
