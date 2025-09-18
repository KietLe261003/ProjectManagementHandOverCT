import React, { useState, useMemo } from 'react';
import { useFrappeGetDocList, useFrappeUpdateDoc } from 'frappe-react-sdk';
import useSWR from 'swr';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { 
  Download, 
  Calendar,
  User,
  Folder,
  FolderOpen,
  CheckSquare,
  Square,
  Edit3
} from 'lucide-react';
import { formatDistance } from 'date-fns';
import { toast } from 'sonner';
import type { Task } from '@/types/Projects/Task';
import type { SubTask } from '@/types/Todo/SubTask';
import type { StatusFile, FileStatus } from '@/types';

interface TaskDocumentsProps {
  projectName: string;
  searchTerm?: string;
}

interface TaskDocument {
  name: string;
  file_name: string;
  file_url: string;
  file_size: number;
  attached_to_doctype: string;
  attached_to_name: string;
  attached_to_field?: string;
  creation: string;
  owner: string;
  modified: string;
  modified_by: string;
  is_private: number;
}

const TaskDocuments: React.FC<TaskDocumentsProps> = ({ projectName, searchTerm = '' }) => {
  const [expandedTasks, setExpandedTasks] = useState<{ [key: string]: boolean }>({});
  const [expandedSubTasks, setExpandedSubTasks] = useState<{ [key: string]: boolean }>({});
  
  // Status update modal state
  const [showStatusDialog, setShowStatusDialog] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<TaskDocument | null>(null);
  const [newStatus, setNewStatus] = useState<FileStatus>('Nháp');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Helper function to highlight search terms
  const highlightSearchTerm = (text: string, searchTerm: string) => {
    if (!searchTerm || !text) return text;
    
    const regex = new RegExp(`(${searchTerm})`, 'gi');
    const parts = text.split(regex);
    
    return (
      <>
        {parts.map((part, index) => 
          regex.test(part) ? (
            <mark key={index} className="bg-yellow-200 px-1 rounded">
              {part}
            </mark>
          ) : (
            part
          )
        )}
      </>
    );
  };

  // Fetch project tasks
  const { data: tasks } = useFrappeGetDocList<Task>('Task', {
    fields: ['name', 'subject', 'project', 'status'],
    filters: [['project', '=', projectName]],
    limit: 0
  });

  // Fetch file status from status_File doctype
  const { data: fileStatuses, mutate: refreshFileStatuses } = useFrappeGetDocList<StatusFile>('status_File', {
    fields: ['name', 'file_name', 'status'],
    filters: [],
    limit: 0
  });

  const { updateDoc: updateStatusFile } = useFrappeUpdateDoc();

  // SWR fetcher function
  const fetcher = async (url: string) => {
    const response = await fetch(url, { credentials: 'include' });
    if (!response.ok) throw new Error('Failed to fetch');
    return response.json();
  };

  // Status colors
  const statusColors = {
    'Nháp': { bg: 'bg-gray-100', text: 'text-gray-800' },
    'Chờ duyệt': { bg: 'bg-yellow-100', text: 'text-yellow-800' },
    'Đã duyệt': { bg: 'bg-green-100', text: 'text-green-800' }
  };

  // Helper function to get document status
  const getDocumentStatus = (fileName: string): FileStatus => {
    const status = fileStatuses?.find(s => s.file_name === fileName);
    return (status?.status as FileStatus) || 'Nháp';
  };

  // Handle status update
  const handleStatusUpdate = async (document: TaskDocument) => {
    setSelectedDocument(document);
    setNewStatus(getDocumentStatus(document.name));
    setShowStatusDialog(true);
  };

  // Save status update
  const saveStatusUpdate = async () => {
    if (!selectedDocument) return;

    setIsUpdatingStatus(true);
    
    try {
      const existingStatus = fileStatuses?.find(s => s.file_name === selectedDocument.name);
      
      if (existingStatus) {
        // Update existing status record
        await updateStatusFile('status_File', existingStatus.name, {
          status: newStatus
        });
      } else {
        // Create new status record
        const response = await fetch('/api/method/frappe.client.insert', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            doc: {
              doctype: 'status_File',
              file_name: selectedDocument.name,
              status: newStatus
            }
          }),
          credentials: 'include'
        });

        if (!response.ok) {
          throw new Error('Failed to create status record');
        }
      }
      
      // Refresh file statuses
      await refreshFileStatuses();
      toast.success(`Đã cập nhật trạng thái thành "${newStatus}"`);
      
      // Close dialog
      setShowStatusDialog(false);
      setSelectedDocument(null);
    } catch (error) {
      console.error('Error updating status:', error);
      toast.error('Lỗi khi cập nhật trạng thái');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Optimized data fetching with SWR
  const taskNames = useMemo(() => tasks?.map(t => t.name) || [], [tasks]);
  
  // Create SWR keys for batch fetching
  const taskDocumentsKey = useMemo(() => {
    if (taskNames.length === 0) return null;
    return `/api/method/frappe.client.get_list?doctype=File&filters=[["attached_to_doctype","=","Task"],["attached_to_name","in",${JSON.stringify(taskNames)}]]&fields=["name","file_name","file_url","file_size","attached_to_doctype","attached_to_name","creation","owner","modified"]&limit_page_length=0`;
  }, [taskNames]);

  const subTasksKey = useMemo(() => {
    if (taskNames.length === 0) return null;
    return `/api/method/frappe.client.get_list?doctype=SubTask&filters=[["task","in",${JSON.stringify(taskNames)}]]&fields=["name","subject","task","status"]&limit_page_length=0`;
  }, [taskNames]);

  // Fetch task documents using single SWR call
  const { data: taskDocsData, error: taskDocsError } = useSWR(
    taskDocumentsKey,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 30000 }
  );

  // Fetch subtasks using single SWR call
  const { data: subTasksData, error: subTasksError } = useSWR(
    subTasksKey,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 30000 }
  );

  // Memoize task documents grouped by task
  const taskDocuments = useMemo(() => {
    const docs: { [taskName: string]: TaskDocument[] } = {};
    const taskDocs = taskDocsData?.message || [];
    
    taskDocs.forEach((doc: TaskDocument) => {
      if (!docs[doc.attached_to_name]) {
        docs[doc.attached_to_name] = [];
      }
      docs[doc.attached_to_name].push(doc);
    });
    
    return docs;
  }, [taskDocsData]);

  // Memoize subtasks grouped by task
  const subTasksByTask = useMemo(() => {
    const subTasks: { [taskName: string]: SubTask[] } = {};
    const allSubTasks = subTasksData?.message || [];
    
    allSubTasks.forEach((subTask: SubTask) => {
      const taskName = subTask.task;
      if (taskName) {
        if (!subTasks[taskName]) {
          subTasks[taskName] = [];
        }
        subTasks[taskName].push(subTask);
      }
    });
    
    return subTasks;
  }, [subTasksData]);

  // Get all subtask names for document fetching
  const allSubTaskNames = useMemo(() => 
    Object.values(subTasksByTask).flat().map(st => st.name), 
    [subTasksByTask]
  );

  const subTaskDocumentsKey = useMemo(() => {
    if (allSubTaskNames.length === 0) return null;
    return `/api/method/frappe.client.get_list?doctype=File&filters=[["attached_to_doctype","=","SubTask"],["attached_to_name","in",${JSON.stringify(allSubTaskNames)}]]&fields=["name","file_name","file_url","file_size","attached_to_doctype","attached_to_name","creation","owner","modified"]&limit_page_length=0`;
  }, [allSubTaskNames]);

  // Fetch subtask documents using single SWR call
  const { data: subTaskDocsData, error: subTaskDocsError } = useSWR(
    subTaskDocumentsKey,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 30000 }
  );

  // Memoize subtask documents grouped by subtask
  const subTaskDocuments = useMemo(() => {
    const docs: { [subTaskName: string]: TaskDocument[] } = {};
    const subTaskDocs = subTaskDocsData?.message || [];
    
    subTaskDocs.forEach((doc: TaskDocument) => {
      if (!docs[doc.attached_to_name]) {
        docs[doc.attached_to_name] = [];
      }
      docs[doc.attached_to_name].push(doc);
    });
    
    return docs;
  }, [subTaskDocsData]);

  // Loading state
  const loadingDocs = useMemo(() => {
    return (!taskDocsData && !taskDocsError) || 
           (!subTasksData && !subTasksError) || 
           (!subTaskDocsData && !subTaskDocsError && allSubTaskNames.length > 0);
  }, [taskDocsData, taskDocsError, subTasksData, subTasksError, subTaskDocsData, subTaskDocsError, allSubTaskNames.length]);

  const filteredTaskDocs = useMemo(() => {
    if (!tasks) return {};
    
    const filteredDocs: { [taskName: string]: TaskDocument[] } = {};
    
    tasks.forEach(task => {
      const docs = taskDocuments[task.name] || [];
      const filtered = docs.filter((doc) => {
        return doc.file_name?.toLowerCase().includes(searchTerm.toLowerCase());
      });
      
      if (filtered.length > 0) {
        filteredDocs[task.name] = filtered;
      }
    });
    
    return filteredDocs;
  }, [tasks, taskDocuments, searchTerm]);

  const filteredSubTaskDocs = useMemo(() => {
    if (!tasks) return {};
    
    const filteredDocs: { [subTaskName: string]: TaskDocument[] } = {};
    
    tasks.forEach(task => {
      const subTasks = subTasksByTask[task.name] || [];
      subTasks.forEach(subTask => {
        const docs = subTaskDocuments[subTask.name] || [];
        const filtered = docs.filter((doc) => {
          return doc.file_name?.toLowerCase().includes(searchTerm.toLowerCase());
        });
        
        if (filtered.length > 0) {
          filteredDocs[subTask.name] = filtered;
        }
      });
    });
    
    return filteredDocs;
  }, [tasks, subTasksByTask, subTaskDocuments, searchTerm]);

  // Enhanced search: include tasks that match search term or have matching documents/subtasks
  const searchMatchesTasks = useMemo(() => {
    if (!tasks || !searchTerm) return tasks || [];
    
    return tasks.filter(task => {
      // Check if task name matches
      const taskNameMatch = task.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           task.name?.toLowerCase().includes(searchTerm.toLowerCase());
      
      // Check if task has matching documents
      const hasMatchingDocs = filteredTaskDocs[task.name]?.length > 0;
      
      // Check if any subtask matches
      const subTasks = subTasksByTask[task.name] || [];
      const hasMatchingSubTask = subTasks.some(subTask => 
        subTask.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        subTask.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        filteredSubTaskDocs[subTask.name]?.length > 0
      );
      
      return taskNameMatch || hasMatchingDocs || hasMatchingSubTask;
    });
  }, [tasks, searchTerm, filteredTaskDocs, subTasksByTask, filteredSubTaskDocs]);

  const toggleTaskExpansion = (taskId: string) => {
    setExpandedTasks(prev => ({
      ...prev,
      [taskId]: !prev[taskId]
    }));
  };

  const toggleSubTaskExpansion = (subTaskId: string) => {
    setExpandedSubTasks(prev => ({
      ...prev,
      [subTaskId]: !prev[subTaskId]
    }));
  };

  const handleDownload = (fileUrl: string, fileName: string) => {
    const link = document.createElement('a');
    link.href = fileUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loadingDocs) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600 mx-auto"></div>
        <p className="text-gray-600 mt-2">Loading task documents...</p>
      </div>
    );
  }

  // Get tasks that match search criteria (names, documents, or subtasks)
  const tasksToShow = searchTerm ? searchMatchesTasks : (tasks?.filter(task => {
    const hasTaskDocs = (taskDocuments[task.name] || []).length > 0;
    const subTasks = subTasksByTask[task.name] || [];
    const hasSubTaskDocs = subTasks.some(subTask => (subTaskDocuments[subTask.name] || []).length > 0);
    return hasTaskDocs || hasSubTaskDocs || subTasks.length > 0;
  }) || []);

  if (tasksToShow.length === 0) {
    return (
      <div className="text-center py-8">
        <CheckSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-500">
          {searchTerm ? "No matching tasks or documents found" : "No task documents found"}
        </p>
        {searchTerm && (
          <p className="text-sm text-gray-400">
            Search includes task names, subtask names, and document file names
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4">
        {tasksToShow.map((task) => {
        const taskDocs = searchTerm ? (filteredTaskDocs[task.name] || []) : (taskDocuments[task.name] || []);
        const subTasks = subTasksByTask[task.name] || [];
        const isExpanded = expandedTasks[task.name];
        const totalDocs = taskDocs.length + subTasks.reduce((acc, subTask) => 
          acc + ((searchTerm ? filteredSubTaskDocs[subTask.name] : subTaskDocuments[subTask.name])?.length || 0), 0
        );
        
        return (
          <Card key={task.name} className='py-1'>
            <CardHeader 
              className="cursor-pointer hover:bg-gray-50"
              onClick={() => toggleTaskExpansion(task.name)}
            >
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {isExpanded ? (
                    <FolderOpen className="h-5 w-5 text-green-600" />
                  ) : (
                    <Folder className="h-5 w-5 text-green-600" />
                  )}
                  <div className="flex flex-col items-start">
                    <span>Task: {highlightSearchTerm(task.subject || task.name, searchTerm)}</span>
                    {task.status && (
                      <span className="text-sm text-gray-500 font-normal">
                        Status: {task.status}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col gap-1">
                    <Badge variant="outline" className="text-xs">
                      {totalDocs} document{totalDocs !== 1 ? 's' : ''}
                    </Badge>
                    {subTasks.length > 0 && (
                      <Badge variant="secondary" className="text-xs bg-purple-100 text-purple-800">
                        {subTasks.length} subtask{subTasks.length !== 1 ? 's' : ''}
                      </Badge>
                    )}
                  </div>
                </div>
                <Button variant="ghost" size="sm">
                  {isExpanded ? 'Collapse' : 'Expand'}
                </Button>
              </CardTitle>
            </CardHeader>
            
            {isExpanded && (
              <CardContent>
                <div className="space-y-4">
                  {/* Task Documents */}
                  {taskDocs.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-700 mb-2">Task Documents</h4>
                      <div className="space-y-2">
                        {taskDocs.map((doc) => (
                          <div
                            key={doc.name}
                            className="border rounded-lg p-3 hover:shadow-md transition-shadow bg-white"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3 flex-1 min-w-0">
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-sm truncate" title={doc.file_name}>
                                    {highlightSearchTerm(doc.file_name, searchTerm)}
                                  </p>
                                  <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                                    <User className="h-3 w-3" />
                                    <span>{doc.owner}</span>
                                    <span>•</span>
                                    <Calendar className="h-3 w-3" />
                                    <span>{formatDistance(new Date(doc.creation), new Date(), { addSuffix: true })}</span>
                                    {doc.modified_by && doc.modified_by !== doc.owner && (
                                      <>
                                        <span>•</span>
                                        <span>Modified by: {doc.modified_by}</span>
                                        <span>({formatDistance(new Date(doc.modified), new Date(), { addSuffix: true })})</span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-3">
                                {doc.file_url && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="text-xs h-7 bg-green-100 hover:bg-green-200 text-green-700 border-green-300"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDownload(doc.file_url, doc.file_name);
                                    }}
                                  >
                                    <Download className="h-3 w-3 mr-1" />
                                    Download
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-xs h-7 bg-blue-100 hover:bg-blue-200 text-blue-700 border-blue-300"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleStatusUpdate(doc);
                                  }}
                                >
                                  <Edit3 className="h-3 w-3 mr-1" />
                                  Status
                                </Button>
                              </div>

                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="bg-green-100 text-green-800">
                                  Task
                                </Badge>
                                <Badge 
                                  variant="outline" 
                                  className={`text-xs ${statusColors[getDocumentStatus(doc.name)]?.bg} ${statusColors[getDocumentStatus(doc.name)]?.text}`}
                                >
                                  {getDocumentStatus(doc.name)}
                                </Badge>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Show message when task name matches but no documents found */}
                  {searchTerm && taskDocs.length === 0 && subTasks.every(st => (searchTerm ? filteredSubTaskDocs[st.name] : subTaskDocuments[st.name])?.length === 0) && (
                    <div className="text-center py-4 text-gray-500 text-sm border rounded-lg bg-gray-50">
                      <p>This task matches your search but has no documents.</p>
                      <p className="text-xs text-gray-400 mt-1">Task name: "{task.subject || task.name}"</p>
                    </div>
                  )}

                  {/* SubTasks */}
                  {subTasks.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-700 mb-2">SubTasks</h4>
                      <div className="space-y-3">
                        {subTasks.map((subTask) => {
                          const subTaskDocs = searchTerm ? (filteredSubTaskDocs[subTask.name] || []) : (subTaskDocuments[subTask.name] || []);
                          const isSubTaskExpanded = expandedSubTasks[subTask.name];
                          
                          return (
                            <div key={subTask.name} className="border rounded-lg">
                              <div 
                                className="cursor-pointer hover:bg-gray-50 p-3"
                                onClick={() => toggleSubTaskExpansion(subTask.name)}
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Square className="h-4 w-4 text-purple-600" />
                                    <span className="text-sm font-medium">
                                      {highlightSearchTerm(subTask.subject || subTask.name, searchTerm)}
                                    </span>
                                    {subTask.status && (
                                      <Badge variant="outline" className="text-xs">
                                        {subTask.status}
                                      </Badge>
                                    )}
                                    {subTaskDocs.length > 0 && (
                                      <Badge variant="secondary" className="text-xs bg-purple-100 text-purple-800">
                                        {subTaskDocs.length} doc{subTaskDocs.length !== 1 ? 's' : ''}
                                      </Badge>
                                    )}
                                  </div>
                                  <Button variant="ghost" size="sm" className="h-6 text-xs">
                                    {isSubTaskExpanded ? 'Hide' : 'Show'} Files
                                  </Button>
                                </div>
                              </div>
                              
                              {isSubTaskExpanded && subTaskDocs.length > 0 && (
                                <div className="px-3 pb-3">
                                  <div className="space-y-2">
                                    {subTaskDocs.map((doc) => (
                                      <div
                                        key={doc.name}
                                        className="border rounded-lg p-2 hover:shadow-sm transition-shadow bg-gray-50"
                                      >
                                        <div className="flex items-center justify-between">
                                          <div className="flex items-center gap-2 flex-1 min-w-0">
                                            <div className="flex-1 min-w-0">
                                              <p className="font-medium text-xs truncate" title={doc.file_name}>
                                                {highlightSearchTerm(doc.file_name, searchTerm)}
                                              </p>
                                              <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                                                <User className="h-3 w-3" />
                                                <span>{doc.owner}</span>
                                                <span>•</span>
                                                <Calendar className="h-3 w-3" />
                                                <span>{formatDistance(new Date(doc.creation), new Date(), { addSuffix: true })}</span>
                                              </div>
                                            </div>
                                          </div>

                                          <div className="flex items-center gap-2">
                                            {doc.file_url && (
                                              <Button
                                                size="sm"
                                                variant="outline"
                                                className="text-xs h-6 bg-purple-100 hover:bg-purple-200 text-purple-700 border-purple-300"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleDownload(doc.file_url, doc.file_name);
                                                }}
                                              >
                                                <Download className="h-3 w-3 mr-1" />
                                                Download
                                              </Button>
                                            )}
                                            <Button
                                              size="sm"
                                              variant="outline"
                                              className="text-xs h-6 bg-blue-100 hover:bg-blue-200 text-blue-700 border-blue-300"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleStatusUpdate(doc);
                                              }}
                                            >
                                              <Edit3 className="h-3 w-3 mr-1" />
                                              Status
                                            </Button>
                                            <Badge variant="outline" className="bg-purple-100 text-purple-800 text-xs">
                                              SubTask
                                            </Badge>
                                            <Badge 
                                              variant="outline" 
                                              className={`text-xs ${statusColors[getDocumentStatus(doc.name)]?.bg} ${statusColors[getDocumentStatus(doc.name)]?.text}`}
                                            >
                                              {getDocumentStatus(doc.name)}
                                            </Badge>
                                          </div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            )}
          </Card>
        );
      })}
      </div>

      {/* Status Update Modal */}
      <Dialog open={showStatusDialog} onOpenChange={setShowStatusDialog}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Cập nhật trạng thái tài liệu</DialogTitle>
        </DialogHeader>
        
        {selectedDocument && (
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="file-name">Tên file:</Label>
              <div className="text-sm text-gray-600 p-2 bg-gray-50 rounded">
                {selectedDocument.file_name}
              </div>
            </div>
            
            <div className="grid gap-2">
              <Label htmlFor="status">Trạng thái:</Label>
              <select 
                id="status"
                value={newStatus} 
                onChange={(e) => setNewStatus(e.target.value as FileStatus)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="Nháp">Nháp</option>
                <option value="Chờ duyệt">Chờ duyệt</option>
                <option value="Đã duyệt">Đã duyệt</option>
              </select>
            </div>
          </div>
        )}
        
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setShowStatusDialog(false)}
            disabled={isUpdatingStatus}
          >
            Hủy
          </Button>
          <Button
            onClick={saveStatusUpdate}
            disabled={isUpdatingStatus}
          >
            {isUpdatingStatus ? 'Đang cập nhật...' : 'Cập nhật'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
};

export default TaskDocuments;