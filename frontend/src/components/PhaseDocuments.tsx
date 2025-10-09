import React, { useState } from 'react';
import { Plus, Edit, Trash2, FileText, Upload, Download, File, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useFrappeGetDoc, useFrappeUpdateDoc, useFrappeAuth, useFrappeGetDocList } from 'frappe-react-sdk';
import { toast } from '@/utils/toastUtils';
import type { PhaseDocument } from '@/types/Todo/PhaseDocument';
import type { Team } from '@/types/Todo/Team';

interface PhaseDocumentsProps {
  phaseId: string;
  className?: string;
}

interface DocumentFormData {
  documentname: string;
  templatelink?: string;
  fileupload?: string;
  status: "Trống" | "Nháp" | "Chờ Duyệt" | "Đã Duyệt";
}

export const PhaseDocuments: React.FC<PhaseDocumentsProps> = ({ phaseId, className }) => {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<PhaseDocument | null>(null);
  const [uploadType, setUploadType] = useState<'file' | 'link'>('file');
  const [formData, setFormData] = useState<DocumentFormData>({
    documentname: '',
    templatelink: '',
    fileupload: '',
    status: 'Trống'
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Get current user
  const { currentUser } = useFrappeAuth();

  // Fetch phase data to get documents child table
  const { data: phaseData, mutate: mutatePhase, isLoading } = useFrappeGetDoc('project_phase', phaseId);
  
  // Fetch users to get full names
  const { data: users } = useFrappeGetDocList('User', {
    fields: ['name', 'email', 'full_name', 'first_name', 'last_name'],
    filters: [],
    limit: 0
  });

  // Fetch teams to check leadership
  const { data: teams } = useFrappeGetDocList<Team>('Team', {
    fields: ['name', 'teamlead'],
    filters: [],
    limit: 0
  });
  
  // Extract documents from phase data
  const phaseDocuments = phaseData?.documents || [];

  // Hooks for CRUD operations
  const { updateDoc } = useFrappeUpdateDoc();

  // Get user full name from email
  const getUserFullName = (email: string) => {
    if (email === 'Administrator') return 'Administrator';
    
    const user = users?.find(u => u.email === email || u.name === email);
    if (user) {
      // Return full_name if available, otherwise construct from first_name and last_name
      if (user.full_name) return user.full_name;
      if (user.first_name && user.last_name) return `${user.first_name} ${user.last_name}`;
      if (user.first_name) return user.first_name;
    }
    
    // Fallback to email if no user found or no name available
    return email;
  };

  // Check if current user can approve files (Admin or Team Leader)
  const canApproveFiles = () => {
    if (currentUser === 'Administrator') return true;
    
    // Check if current user is a team leader of any team
    if (teams) {
      const isTeamLeader = teams.some(team => team.teamlead === currentUser);
      return isTeamLeader;
    }
    
    return false;
  };

  // Check if user can set status to "Đã Duyệt"
  const canSetApprovedStatus = (targetStatus: string) => {
    if (targetStatus === 'Đã Duyệt') {
      return canApproveFiles();
    }
    return true; // Anyone can set to other statuses
  };

  // Upload file to Frappe
  const uploadFile = async (file: File): Promise<string> => {
    const formDataUpload = new FormData();
    formDataUpload.append('file', file);
    formDataUpload.append('doctype', 'project_phase');
    formDataUpload.append('docname', phaseId);
    formDataUpload.append('is_private', '0');

    const response = await fetch('/api/method/upload_file', {
      method: 'POST',
      body: formDataUpload,
      credentials: 'include',
    });

    if (!response.ok) {
      const errorText = await response.text();
      if (errorText.includes('too large') || errorText.includes('size') || response.status === 413) {
        throw new Error(`File quá lớn: ${file.name}. Kích thước tối đa là 25MB.`);
      }
      throw new Error(`Upload failed: ${response.statusText}`);
    }

    let responseData;
    try {
      responseData = await response.json();
    } catch (jsonError) {
    }

    if (responseData?.message?.error) {
      throw new Error(`Upload failed: ${responseData.message.error}`);
    }

    // Get the file URL from response
    if (responseData?.message?.file_url) {
      return responseData.message.file_url;
    } else if (responseData?.message?.file_name) {
      return `/files/${responseData.message.file_name}`;
    } else {
      // Fallback: construct URL based on file name
      return `/files/${file.name}`;
    }
  };

  const handleCreate = async () => {
    // Check permission for "Đã Duyệt" status
    if (!canSetApprovedStatus(formData.status)) {
      toast.error('Bạn không có quyền tạo tài liệu với trạng thái "Đã Duyệt"');
      return;
    }

    try {
      let fileUrl = formData.fileupload;

      // Upload file if there's a selected file
      if (selectedFile && uploadType === 'file') {
        toast.info('Đang upload file...');
        fileUrl = await uploadFile(selectedFile);
        toast.success(`File "${selectedFile.name}" đã được upload thành công`);
      }

      // Create new document entry for child table
      const now = new Date();
      const mysqlDateTime = now.getFullYear() + '-' + 
        String(now.getMonth() + 1).padStart(2, '0') + '-' + 
        String(now.getDate()).padStart(2, '0') + ' ' + 
        String(now.getHours()).padStart(2, '0') + ':' + 
        String(now.getMinutes()).padStart(2, '0') + ':' + 
        String(now.getSeconds()).padStart(2, '0');

      const newDocument = {
        documentname: formData.documentname,
        templatelink: formData.templatelink || '',
        fileupload: fileUrl || '',
        status: formData.status,
        owner: currentUser || 'Unknown',
        creation: mysqlDateTime,
        modified: mysqlDateTime
      };

      // Update phase with new document added to documents array
      const updatedDocuments = [...phaseDocuments, newDocument];
      
      await updateDoc('project_phase', phaseId, {
        documents: updatedDocuments
      });
      
      toast.success('Document created successfully');
      setIsCreateModalOpen(false);
      resetForm();
      mutatePhase(); // Refresh phase data
    } catch (error) {
      console.error('Error creating document:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      if (errorMessage.includes('quá lớn') || errorMessage.includes('25MB')) {
        toast.error(errorMessage);
      } else {
        toast.error('Failed to create document');
      }
    }
  };

  const handleEdit = async () => {
    if (!selectedDocument) return;
    
    // Check permission for "Đã Duyệt" status
    if (!canSetApprovedStatus(formData.status)) {
      toast.error('Bạn không có quyền chuyển trạng thái thành "Đã Duyệt"');
      return;
    }
    
    try {
      let fileUrl = formData.fileupload;

      // Upload new file if there's a selected file
      if (selectedFile && uploadType === 'file') {
        toast.info('Đang upload file...');
        fileUrl = await uploadFile(selectedFile);
        toast.success(`File "${selectedFile.name}" đã được upload thành công`);
      }

      // Find and update the document in the array
      const updatedDocuments = phaseDocuments.map((doc: any) => {
        if (doc.name === selectedDocument.name || 
            (doc.documentname === selectedDocument.documentname && doc === selectedDocument)) {
          return {
            ...doc,
            documentname: formData.documentname,
            fileupload: fileUrl || doc.fileupload || '',
            status: formData.status
            // Note: templatelink is intentionally excluded to prevent editing
          };
        }
        return doc;
      });

      await updateDoc('project_phase', phaseId, {
        documents: updatedDocuments
      });
      
      toast.success('Document updated successfully');
      setIsEditModalOpen(false);
      setSelectedDocument(null);
      resetForm();
      mutatePhase(); // Refresh phase data
    } catch (error) {
      console.error('Error updating document:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      if (errorMessage.includes('quá lớn') || errorMessage.includes('25MB')) {
        toast.error(errorMessage);
      } else {
        toast.error('Failed to update document');
      }
    }
  };

  const handleDelete = async () => {
    if (!selectedDocument) return;
    
    try {
      // Remove the document from the array
      const updatedDocuments = phaseDocuments.filter((doc: any) => 
        !(doc.name === selectedDocument.name || 
          (doc.documentname === selectedDocument.documentname && doc === selectedDocument))
      );

      await updateDoc('project_phase', phaseId, {
        documents: updatedDocuments
      });
      
      toast.success('Document deleted successfully');
      setIsDeleteModalOpen(false);
      setSelectedDocument(null);
      mutatePhase(); // Refresh phase data
    } catch (error) {
      console.error('Error deleting document:', error);
      toast.error('Failed to delete document');
    }
  };

  const openCreateModal = () => {
    resetForm();
    setIsCreateModalOpen(true);
  };

  const openEditModal = (document: PhaseDocument) => {
    setSelectedDocument(document);
    setFormData({
      documentname: document.documentname,
      templatelink: document.templatelink || '',
      fileupload: document.fileupload || '',
      status: document.status || 'Trống'
    });
    // Determine upload type based on existing data
    if (document.fileupload && document.fileupload.startsWith('http')) {
      setUploadType('link');
    } else {
      setUploadType('file');
    }
    setSelectedFile(null); // Reset selected file for edit
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (document: PhaseDocument) => {
    setSelectedDocument(document);
    setIsDeleteModalOpen(true);
  };

  const resetForm = () => {
    setFormData({
      documentname: '',
      templatelink: '',
      fileupload: '',
      status: 'Trống'
    });
    setUploadType('file');
    setSelectedFile(null);
  };

  // Handle download/open for Frappe Attach fields
  const handleDownload = async (doc: PhaseDocument) => {
    const fileUrl = doc.fileupload;
    
    if (!fileUrl) {
      toast.error('Không có file để tải về');
      return;
    }

    try {
      // Check if it's a direct URL (external link)
      if (fileUrl.startsWith('http://') || fileUrl.startsWith('https://')) {
        // Open external link in new tab
        window.open(fileUrl, '_blank', 'noopener,noreferrer');
        toast.success('Đã mở link trong tab mới');
        return;
      }

      // Handle Frappe file attachment
      const baseUrl = window.location.origin;
      let downloadUrl = fileUrl;
      
      // Ensure proper URL construction for Frappe files
      if (!fileUrl.startsWith('/')) {
        downloadUrl = `/files/${fileUrl}`;
      }
      
      const fullUrl = `${baseUrl}${downloadUrl}`;
      
      try {
        // Try to fetch the file with proper authentication
        const response = await fetch(fullUrl, {
          method: 'GET',
          credentials: 'same-origin', // Include session cookies
          headers: {
            'Cache-Control': 'no-cache',
          }
        });
        
        if (response.ok) {
          // Check content type to determine if it's a file or HTML
          const contentType = response.headers.get('content-type') || '';
          
          if (contentType.includes('text/html')) {
            // If server returns HTML, it might be an authentication page
            // Fallback to opening in new tab
            window.open(fullUrl, '_blank');
            toast.info('Đã mở file trong tab mới');
          } else {
            // It's a real file, download it
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            
            const link = document.createElement('a');
            link.href = url;
            
            // Extract filename from URL or use document name
            let filename = 'document';
            const urlParts = fileUrl.split('/');
            const fileNameFromUrl = urlParts[urlParts.length - 1];
            
            if (fileNameFromUrl && fileNameFromUrl.includes('.')) {
              // Use actual filename from fileupload URL
              filename = fileNameFromUrl;
            } else {
              // If no extension in URL, try to get from content type
              const extension = getFileExtensionFromContentType(contentType);
              if (extension) {
                // Use the filename from URL but add proper extension
                filename = fileNameFromUrl ? `${fileNameFromUrl}.${extension}` : `document.${extension}`;
              } else {
                // Fallback to filename from URL or generic name
                filename = fileNameFromUrl || 'document';
              }
            }
            
            link.download = filename;
            link.style.display = 'none';
            
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            // Clean up
            window.URL.revokeObjectURL(url);
            
            toast.success(`Đã tải file "${filename}" thành công`);
          }
        } else {
          // If fetch fails, fallback to opening in new tab
          window.open(fullUrl, '_blank');
          toast.info('Đã mở file trong tab mới');
        }
      } catch (fetchError) {
        console.error('Fetch error:', fetchError);
        // Fallback to opening in new tab
        window.open(fullUrl, '_blank');
        toast.info('Đã mở file trong tab mới');
      }
    } catch (error) {
      console.error('Error handling download:', error);
      toast.error('Không thể tải file');
    }
  };

  // Handle download/open for template link
  const handleTemplateDownload = async (doc: PhaseDocument) => {
    const templateUrl = doc.templatelink;
    
    if (!templateUrl) {
      toast.error('Không có template link');
      return;
    }

    try {
      // Template links are usually external URLs or file paths
      if (templateUrl.startsWith('http://') || templateUrl.startsWith('https://')) {
        // External URL - open in new tab
        window.open(templateUrl, '_blank', 'noopener,noreferrer');
        toast.success('Đã mở template trong tab mới');
      } else {
        // Treat as file path - use same logic as handleDownload
        await handleDownload({ ...doc, fileupload: templateUrl } as PhaseDocument);
      }
    } catch (error) {
      console.error('Error handling template download:', error);
      toast.error('Không thể mở template');
    }
  };

  // Helper function to get file extension from content type
  const getFileExtensionFromContentType = (contentType: string): string => {
    const mimeToExt: Record<string, string> = {
      'application/pdf': 'pdf',
      'application/msword': 'doc',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
      'application/vnd.ms-excel': 'xls',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
      'application/vnd.ms-powerpoint': 'ppt',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/gif': 'gif',
      'image/bmp': 'bmp',
      'image/webp': 'webp',
      'text/plain': 'txt',
      'text/csv': 'csv',
      'application/zip': 'zip',
      'application/x-rar-compressed': 'rar',
      'application/json': 'json'
    };
    return mimeToExt[contentType.split(';')[0]] || '';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Đã Duyệt':
        return 'bg-green-100 text-green-800';
      case 'Chờ Duyệt':
        return 'bg-yellow-100 text-yellow-800';
      case 'Nháp':
        return 'bg-blue-100 text-blue-800';
      case 'Trống':
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Check file size (25MB limit)
    const MAX_FILE_SIZE = 25 * 1024 * 1024;
    if (file.size > MAX_FILE_SIZE) {
      toast.error(`File quá lớn: ${file.name}. Kích thước tối đa là 25MB.`);
      return;
    }

    // Store file temporarily, will upload when creating document
    setSelectedFile(file);
    setFormData({ ...formData, fileupload: file.name });
  };

  return (
    <div className={`bg-white border border-gray-200 rounded-xl p-6 ${className}`}>
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
          <File className="h-5 w-5" />
          Phase Documents
          {phaseDocuments && (
            <span className="inline-flex px-2 py-1 text-sm font-medium bg-blue-100 text-blue-800 rounded-full">
              {phaseDocuments.length}
            </span>
          )}
        </h3>

        <div className="flex gap-2">
          <Button
            onClick={openCreateModal}
            size="sm"
            className="bg-blue-600 hover:bg-blue-700"
          >
            <Upload className="h-4 w-4 mr-1" />
            Upload Document
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-3 text-gray-600">Loading documents...</span>
        </div>
      ) : (
        <>
          {phaseDocuments && phaseDocuments.length > 0 ? (
            <div className="space-y-3">
              {/* Header */}
              <div className="flex items-center gap-4 p-4 bg-gray-100 border border-gray-200 rounded-lg font-medium text-sm text-gray-700">
                <div className="flex-shrink-0 w-6">
                  {/* Icon column */}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="grid grid-cols-4 gap-4">
                    <div>Tên tài liệu</div>
                    <div>Người đăng tải</div>
                    <div>Ngày đăng tải</div>
                    <div>Trạng thái</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 w-24">
                  Thao tác
                </div>
              </div>
              
              {/* Documents List */}
              {phaseDocuments.map((document: PhaseDocument) => (
                <div
                  key={document.name}
                  className="flex items-center gap-4 p-4 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex-shrink-0 w-6">
                    <FileText className="h-6 w-6 text-blue-600" />
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="grid grid-cols-4 gap-4">
                      <div>
                        <p className="text-sm font-medium text-gray-900 truncate" title={document.documentname}>
                          {document.documentname}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-900">
                          {getUserFullName(document.owner || 'Unknown')}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-900">
                          {document.creation ? 
                            new Date(document.creation).toLocaleDateString('vi-VN') :
                            new Date().toLocaleDateString('vi-VN')
                          }
                        </p>
                        <p className="text-xs text-gray-500">
                          {document.creation ? 
                            new Date(document.creation).toLocaleTimeString('vi-VN', { 
                              hour: '2-digit', 
                              minute: '2-digit' 
                            }) :
                            new Date().toLocaleTimeString('vi-VN', { 
                              hour: '2-digit', 
                              minute: '2-digit' 
                            })
                          }
                        </p>
                      </div>
                      <div>
                        <span className={`inline-flex px-2 py-1 text-xs font-medium rounded ${getStatusColor(document.status || 'Trống')}`}>
                          {document.status || 'Trống'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-24 justify-end">
                    {/* Template Link Button */}
                    {document.templatelink && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTemplateDownload(document);
                        }}
                        className="text-xs p-2 border-blue-200 text-blue-600 hover:bg-blue-50"
                        title="Open Template"
                      >
                        <FileText className="h-3 w-3" />
                      </Button>
                    )}
                    
                    {/* File Download Button */}
                    {document.fileupload && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDownload(document);
                        }}
                        className="text-xs p-2"
                        title={document.fileupload.startsWith('http') ? "Open Link" : "Download File"}
                      >
                        {document.fileupload.startsWith('http') ? (
                          <ExternalLink className="h-3 w-3" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModal(document);
                      }}
                      className="text-xs p-2"
                      title="Edit"
                    >
                      <Edit className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        openDeleteModal(document);
                      }}
                      className="text-xs text-red-600 hover:text-red-700 p-2"
                      title="Delete"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 text-lg font-medium">No documents attached</p>
              <p className="text-gray-500 text-sm mt-2">
                Click "Add Document" to create the first document for this phase.
              </p>
            </div>
          )}
        </>
      )}

      {/* Create Document Modal */}
      <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Upload New Document</DialogTitle>
            <DialogDescription>
              Create a new document for this phase.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className='flex flex-col gap-3'>
              <Label htmlFor="documentname">Document Name *</Label>
              <Input
                id="documentname"
                value={formData.documentname}
                onChange={(e) => setFormData({ ...formData, documentname: e.target.value })}
                placeholder="Enter document name"
                required
              />
            </div>

            <div className='flex flex-col gap-3'>
              <Label htmlFor="templatelink">Template Link</Label>
              <Input
                id="templatelink"
                value={formData.templatelink}
                onChange={(e) => setFormData({ ...formData, templatelink: e.target.value })}
                placeholder="Enter template link (optional)"
              />
            </div>

            {/* Upload Type Selection */}
            <div className='flex flex-col gap-3'>
              <Label>Upload Type</Label>
              <div className="flex gap-4">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="radio"
                    name="uploadType"
                    value="file"
                    checked={uploadType === 'file'}
                    onChange={(e) => setUploadType(e.target.value as 'file' | 'link')}
                    className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700">Upload File</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="radio"
                    name="uploadType"
                    value="link"
                    checked={uploadType === 'link'}
                    onChange={(e) => setUploadType(e.target.value as 'file' | 'link')}
                    className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700">Attach Link</span>
                </label>
              </div>
            </div>

            {/* Conditional rendering based on upload type */}
            {uploadType === 'file' ? (
              <div className='flex flex-col gap-3'>
                <Label htmlFor="fileupload">File Upload</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="fileupload"
                    type="file"
                    onChange={handleFileUpload}
                    className="flex-1"
                  />
                  <Upload className="h-4 w-4 text-gray-400" />
                </div>
                {formData.fileupload && (
                  <p className="text-sm text-gray-600 mt-1">Selected: {formData.fileupload.split('/').pop()}</p>
                )}
              </div>
            ) : (
              <div className='flex flex-col gap-3'>
                <Label htmlFor="linkupload">Link URL</Label>
                <Input
                  id="linkupload"
                  type="url"
                  value={formData.fileupload}
                  onChange={(e) => setFormData({ ...formData, fileupload: e.target.value })}
                  placeholder="Enter link URL (e.g., https://example.com/document)"
                />
                {formData.fileupload && (
                  <p className="text-sm text-gray-600 mt-1 break-all overflow-hidden text-ellipsis line-clamp-2">
                    Link: {formData.fileupload}
                  </p>
                )}
              </div>
            )}

            <div className='flex flex-col gap-3'>
              <Label htmlFor="status">Status</Label>
              <select
                id="status"
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="Trống">Trống</option>
                <option value="Nháp">Nháp</option>
                <option value="Chờ Duyệt">Chờ Duyệt</option>
                <option 
                  value="Đã Duyệt" 
                  disabled={!canSetApprovedStatus('Đã Duyệt')}
                >
                  Đã Duyệt {!canApproveFiles() ? '(Chỉ Team Leader)' : ''}
                </option>
              </select>
              
              {!canApproveFiles() && (
                <p className="text-xs text-gray-500 mt-2">
                  * Chỉ Team Leader hoặc Administrator mới có thể tạo tài liệu với trạng thái "Đã Duyệt"
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleCreate}
              disabled={!formData.documentname.trim()}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Create Document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Document Modal */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Document</DialogTitle>
            <DialogDescription>
              Update document information. Template Link cannot be modified.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className='flex flex-col gap-3'>
              <Label htmlFor="edit-documentname">Document Name *</Label>
              <Input
                id="edit-documentname"
                value={formData.documentname}
                onChange={(e) => setFormData({ ...formData, documentname: e.target.value })}
                placeholder="Enter document name"
                required
              />
            </div>

            <div className='flex flex-col gap-3'>
              <Label htmlFor="edit-templatelink">Template Link (Read-only)</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="edit-templatelink"
                  value={formData.templatelink}
                  disabled
                  className="bg-gray-100 cursor-not-allowed flex-1"
                  placeholder="Template link cannot be modified"
                />
                {formData.templatelink && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => window.open(formData.templatelink, '_blank')}
                    className="text-blue-600 hover:text-blue-700"
                  >
                    View
                  </Button>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Template links are locked and cannot be edited. Click "View" to open the template.
              </p>
            </div>

            {/* Upload Type Selection for Edit */}
            <div className='flex flex-col gap-3'>
              <Label>Upload Type</Label>
              <div className="flex gap-4">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="radio"
                    name="editUploadType"
                    value="file"
                    checked={uploadType === 'file'}
                    onChange={(e) => setUploadType(e.target.value as 'file' | 'link')}
                    className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700">Upload File</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="radio"
                    name="editUploadType"
                    value="link"
                    checked={uploadType === 'link'}
                    onChange={(e) => setUploadType(e.target.value as 'file' | 'link')}
                    className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700">Attach Link</span>
                </label>
              </div>
            </div>

            {/* Conditional rendering based on upload type for Edit */}
            {uploadType === 'file' ? (
              <div className='flex flex-col gap-3'>
                <Label htmlFor="edit-fileupload">File Upload</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="edit-fileupload"
                    type="file"
                    onChange={handleFileUpload}
                    className="flex-1"
                  />
                  <Upload className="h-4 w-4 text-gray-400" />
                </div>
                {formData.fileupload && !formData.fileupload.startsWith('http') && (
                  <p className="text-sm text-gray-600 mt-1 break-all overflow-hidden text-ellipsis line-clamp-2">
                    Selected: {formData.fileupload.split('/').pop()}
                  </p>
                )}
              </div>
            ) : (
              <div className='flex flex-col gap-3'>
                <Label htmlFor="edit-linkupload">Link URL</Label>
                <Input
                  id="edit-linkupload"
                  type="url"
                  value={formData.fileupload}
                  onChange={(e) => setFormData({ ...formData, fileupload: e.target.value })}
                  placeholder="Enter link URL (e.g., https://example.com/document)"
                />
                {formData.fileupload && formData.fileupload.startsWith('http') && (
                  <p className="text-sm text-gray-600 mt-1 break-all overflow-hidden text-ellipsis line-clamp-2">
                    Link: {formData.fileupload}
                  </p>
                )}
              </div>
            )}

            <div className='flex flex-col gap-3'>
              <Label htmlFor="edit-status">Status</Label>
              <select
                id="edit-status"
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="Trống">Trống</option>
                <option value="Nháp">Nháp</option>
                <option value="Chờ Duyệt">Chờ Duyệt</option>
                <option 
                  value="Đã Duyệt" 
                  disabled={!canSetApprovedStatus('Đã Duyệt')}
                >
                  Đã Duyệt {!canApproveFiles() ? '(Chỉ Team Leader)' : ''}
                </option>
              </select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleEdit}
              disabled={!formData.documentname.trim()}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Update Document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Delete Document</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{selectedDocument?.documentname}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleDelete}
              variant="destructive"
            >
              Delete Document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};