import React, { useState, useRef } from 'react';
import { Upload, Download, Trash2, File, FileText, Image, Archive, Eye, Link, ExternalLink, Search, ChevronLeft, ChevronRight, Edit3 } from 'lucide-react';
import { useFrappePostCall, useFrappeGetDocList, useFrappeAuth, useFrappeUpdateDoc } from 'frappe-react-sdk';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import type { StatusFile } from '@/types';
import type { Team } from '@/types/Todo/Team';

interface FileAttachment {
  name: string;
  file_name: string;
  file_url: string;
  file_size: number;
  is_private: number;
  attached_to_doctype: string;
  attached_to_name: string;
  creation: string;
  owner: string;
  modified: string;
}

interface FileAttachmentsProps {
  doctype: string;
  docname: string;
  title?: string;
  allowUpload?: boolean;
  allowDelete?: boolean;
  className?: string;
}

export function 
FileAttachments({
  doctype,
  docname,
  title = "File Attachments",
  allowUpload = true,
  allowDelete = true,
  className = ""
}: FileAttachmentsProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewFile, setPreviewFile] = useState<FileAttachment | null>(null);
  const [showLinkDialog, setShowLinkDialog] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkStatus, setLinkStatus] = useState<'Nháp' | 'Chờ duyệt'>('Nháp');
  const [isAttachingLink, setIsAttachingLink] = useState(false);
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'Nháp' | 'Chờ duyệt'>('Nháp');
  const [selectedFiles, setSelectedFiles] = useState<FileList | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const filesPerPage = 5;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialogFileInputRef = useRef<HTMLInputElement>(null);
  
  // Edit status states
  const [showEditStatusDialog, setShowEditStatusDialog] = useState(false);
  const [editingFile, setEditingFile] = useState<FileAttachment | null>(null);
  const [newStatus, setNewStatus] = useState<'Nháp' | 'Chờ duyệt' | 'Đã duyệt'>('Nháp');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const { currentUser } = useFrappeAuth();
  
  // Fetch file attachments
  const { data: attachments, mutate: refreshAttachments, isLoading } = useFrappeGetDocList<FileAttachment>('File', {
    fields: ['name', 'file_name', 'file_url', 'file_size', 'is_private', 'attached_to_doctype', 'attached_to_name', 'creation', 'owner', 'modified'],
    filters: [
      ['attached_to_doctype', '=', doctype],
      ['attached_to_name', '=', docname]
    ],
    orderBy: { field: 'creation', order: 'desc' },
    limit: 0
  });

  // Fetch file status from status_File doctype
  const { data: fileStatuses, mutate: refreshFileStatuses } = useFrappeGetDocList<StatusFile>('status_File', {
    fields: ['name', 'file_name', 'status'],
    filters: [],
    limit: 0
  });

  // Fetch teams to check leadership
  const { data: teams } = useFrappeGetDocList<Team>('Team', {
    fields: ['name', 'teamlead'],
    filters: [],
    limit: 0
  });

  // Fetch users to get full names
  const { data: users } = useFrappeGetDocList('User', {
    fields: ['name', 'email', 'full_name', 'first_name', 'last_name'],
    filters: [],
    limit: 0
  });

  const { call: deleteFile } = useFrappePostCall('frappe.client.delete');
  const { updateDoc: updateStatusFile } = useFrappeUpdateDoc();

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

  // Get original file name without hash
  const getOriginalFileName = (file: FileAttachment) => {
    // ERPNext adds random characters to avoid duplicates
    // The original name is usually in the file_name field, but might have hash
    let fileName = file.file_name;
    
    // If file_name contains a hash (like "filename-abc123.ext"), try to clean it
    const lastDotIndex = fileName.lastIndexOf('.');
    const lastDashIndex = fileName.lastIndexOf('-');
    
    // Check if there's a dash followed by 6+ characters before the extension
    if (lastDashIndex > 0 && lastDotIndex > lastDashIndex) {
      const hashPart = fileName.substring(lastDashIndex + 1, lastDotIndex);
      // If the part after dash looks like a hash (6+ alphanumeric chars), remove it
      if (hashPart.length >= 6 && /^[a-zA-Z0-9]+$/.test(hashPart)) {
        const extension = fileName.substring(lastDotIndex);
        const originalName = fileName.substring(0, lastDashIndex);
        return originalName + extension;
      }
    }
    
    return fileName;
  };

  // Check if current user can approve files (Admin or Team Leader)
  const canApproveFiles = () => {
    if (currentUser === 'Administrator') return true;
    
    // Check if current user is a team leader of any team
    if (teams) {
      const isTeamLeader = teams.some(team => team.teamlead === currentUser);
      console.log('Team leadership check:', {
        currentUser,
        teams: teams.map(t => ({ name: t.name, teamlead: t.teamlead })),
        isTeamLeader
      });
      return isTeamLeader;
    }
    
    return false;
  };

  // Check if user can edit status to "Đã duyệt"
  const canSetApprovedStatus = (targetStatus: string) => {
    if (targetStatus === 'Đã duyệt') {
      return canApproveFiles();
    }
    return true; // Anyone can set to "Nháp" or "Chờ duyệt"
  };

  // Handle status update
  const handleStatusUpdate = async (file: FileAttachment, newStatusValue: 'Nháp' | 'Chờ duyệt' | 'Đã duyệt') => {
    if (!canSetApprovedStatus(newStatusValue)) {
      toast.error('Bạn không có quyền chuyển trạng thái thành "Đã duyệt"');
      return;
    }

    setIsUpdatingStatus(true);
    
    try {
      // Find existing status record
      const existingStatus = fileStatuses?.find(s => s.file_name === file.name);
      
      if (existingStatus) {
        // Update existing status record
        await updateStatusFile('status_File', existingStatus.name, {
          status: newStatusValue
        });
        console.log(`Updated status for file ${file.name} to ${newStatusValue}`);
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
              file_name: file.name,
              status: newStatusValue
            }
          }),
          credentials: 'include'
        });

        if (!response.ok) {
          throw new Error('Failed to create status record');
        }
        
        console.log(`Created status record for file ${file.name} with status ${newStatusValue}`);
      }
      
      // Refresh file statuses
      await refreshFileStatuses();
      toast.success(`Đã cập nhật trạng thái thành "${newStatusValue}"`);
      
      // Close dialog
      setShowEditStatusDialog(false);
      setEditingFile(null);
      
    } catch (error) {
      console.error('Error updating file status:', error);
      toast.error('Có lỗi xảy ra khi cập nhật trạng thái');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Handle edit status button click
  const handleEditStatusClick = (file: FileAttachment) => {
    const currentStatus = getFileStatus(file);
    setEditingFile(file);
    setNewStatus((currentStatus as 'Nháp' | 'Chờ duyệt' | 'Đã duyệt') || 'Nháp');
    setShowEditStatusDialog(true);
  };

  // Get file icon based on file extension or type
  const getFileIcon = (file: FileAttachment) => {
    // Check if it's a link attachment
    if (isLinkAttachment(file)) {
      return <Link className="h-6 w-6 text-blue-500" />;
    }
    
    const extension = file.file_name.split('.').pop()?.toLowerCase();
    
    switch (extension) {
      case 'pdf':
        return <FileText className="h-6 w-6 text-red-500" />;
      case 'doc':
      case 'docx':
        return <FileText className="h-6 w-6 text-blue-500" />;
      case 'xls':
      case 'xlsx':
        return <FileText className="h-6 w-6 text-green-500" />;
      case 'ppt':
      case 'pptx':
        return <FileText className="h-6 w-6 text-orange-500" />;
      case 'jpg':
      case 'jpeg':
      case 'png':
      case 'gif':
      case 'webp':
        return <Image className="h-6 w-6 text-purple-500" />;
      case 'zip':
      case 'rar':
      case '7z':
        return <Archive className="h-6 w-6 text-gray-500" />;
      default:
        return <File className="h-6 w-6 text-gray-500" />;
    }
  };

  // Format file size
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Handle file upload
  const handleFileUpload = async (files: FileList) => {
    if (!files || files.length === 0) return;

    // Check file sizes before upload
    const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB in bytes
    const oversizedFiles = Array.from(files).filter(file => file.size > MAX_FILE_SIZE);
    
    if (oversizedFiles.length > 0) {
      const fileNames = oversizedFiles.map(f => f.name).join(', ');
      // Use setTimeout to avoid immediate conflict with any system notifications
      setTimeout(() => {
        toast.error(`File(s) too large: ${fileNames}. Maximum size is 25MB per file.`);
      }, 100);
      return;
    }

    setIsUploading(true);
    let successCount = 0;
    let errorCount = 0;
    
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const formData = new FormData();
        
        formData.append('file', file);
        formData.append('doctype', doctype);
        formData.append('docname', docname);
        formData.append('is_private', '0');

        try {
          // Use fetch directly for file upload as frappe-react-sdk might not handle FormData correctly
          const response = await fetch('/api/method/upload_file', {
            method: 'POST',
            body: formData,
            credentials: 'include', // Important for session authentication
          });

          if (!response.ok) {
            const errorText = await response.text();
            // Check if it's a size limit error
            if (errorText.includes('too large') || errorText.includes('size') || response.status === 413) {
              throw new Error(`File "${file.name}" is too large. Maximum size is 25MB.`);
            }
            throw new Error(`Upload failed for "${file.name}": ${response.statusText}`);
          }
          
          // Try to parse response JSON, but don't fail if it's not JSON
          let responseData;
          try {
            responseData = await response.json();
          } catch (jsonError) {
            // Response might not be JSON, that's okay for file upload
            console.log('Response is not JSON, assuming success');
          }
          
          // Check for errors in response if we have JSON data
          if (responseData?.message?.error) {
            throw new Error(`Upload failed for "${file.name}": ${responseData.message.error}`);
          }
          
          successCount++;
        } catch (fileError) {
          console.error(`Error uploading file ${file.name}:`, fileError);
          const errorMessage = fileError instanceof Error ? fileError.message : String(fileError);
          
          // Only show specific error messages for client-side validation
          // Don't show server errors to avoid duplicates with ERPNext notifications
          if (errorMessage.includes('too large') || errorMessage.includes('25MB')) {
            // Only show if it's a client-side size check, not server response
            if (file.size > MAX_FILE_SIZE) {
              setTimeout(() => {
                toast.error(errorMessage);
              }, 100);
            }
          }
          errorCount++;
        }
      }
      
      // Refresh attachments list only once with a small delay
      setTimeout(async () => {
        await refreshAttachments();
      }, 500); // Reduced delay
      
    } catch (error) {
       toast.error('Failed to upload file(s)');
    } finally {
      setIsUploading(false);
    }
  };

  // Handle file delete
  const handleFileDelete = async (file: FileAttachment) => {
    if (!confirm(`Are you sure you want to delete "${getOriginalFileName(file)}"?`)) {
      return;
    }

    try {
      // First, find and delete any status_File records linked to this file
      if (fileStatuses) {
        const statusRecord = fileStatuses.find(s => s.file_name === file.name);
        if (statusRecord) {
          try {
            await deleteFile({
              doctype: 'status_File',
              name: statusRecord.name
            });
            console.log(`Deleted status record: ${statusRecord.name}`);
          } catch (statusError) {
            console.error('Error deleting status record:', statusError);
            // Continue with file deletion even if status deletion fails
          }
        }
      }
      
      // Then delete the main file record
      await deleteFile({
        doctype: 'File',
        name: file.name
      });
      
      console.log(`Deleted file: ${file.name}`);
      
      // Refresh the attachments list and file statuses after deletion
      await refreshAttachments();
      await refreshFileStatuses();
      
      // Don't show toast notification to avoid duplicate with ERPNext notification
      // ERPNext automatically shows a success notification when file is deleted
      
    } catch (error) {
      console.error('Error deleting file:', error);
      // Only show error toast if deletion fails
      toast.error('Failed to delete file');
    }
  };

  // Handle link attachment
  const handleAttachLink = async () => {
    if (!linkUrl.trim()) {
      toast.error('Please enter a URL');
      return;
    }

    // Basic URL validation
    try {
      new URL(linkUrl);
    } catch {
      toast.error('Please enter a valid URL');
      return;
    }

    setIsAttachingLink(true);
    
    try {
      // Create a File record for the link
      const response = await fetch('/api/method/frappe.client.insert', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          doc: {
            doctype: 'File',
            file_name: linkTitle.trim() || linkUrl,
            file_url: linkUrl,
            attached_to_doctype: doctype,
            attached_to_name: docname,
            is_private: 0
          }
        }),
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error('Failed to attach link');
      }

      const responseData = await response.json();
      let attachedFileName = null;
      
      // Get the file name from response
      if (responseData?.message?.name) {
        attachedFileName = responseData.message.name;
      } else if (responseData?.message?.file_name) {
        attachedFileName = responseData.message.file_name;
      }
      
      // Create status record for the attached link
      if (attachedFileName) {
        try {
          const statusResponse = await fetch('/api/method/frappe.client.insert', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              doc: {
                doctype: 'status_File',
                file_name: attachedFileName,
                status: linkStatus
              }
            }),
            credentials: 'include'
          });
          
          if (statusResponse.ok) {
            console.log(`Status record created for link: ${attachedFileName} with status: ${linkStatus}`);
          } else {
            console.error(`Failed to create status for link: ${attachedFileName}`, await statusResponse.text());
          }
        } catch (statusError) {
          console.error(`Error creating status record for link ${attachedFileName}:`, statusError);
        }
      }

      // Reset form and close dialog
      setLinkUrl('');
      setLinkTitle('');
      setLinkStatus('Nháp');
      setShowLinkDialog(false);
      
      // Refresh attachments and file statuses
      await refreshAttachments();
      await refreshFileStatuses();
      toast.success('Link attached successfully');
      
    } catch (error) {
      console.error('Error attaching link:', error);
      toast.error('Failed to attach link');
    } finally {
      setIsAttachingLink(false);
    }
  };

  // Handle file upload with status
  const handleFileUploadWithStatus = async (files: FileList, status: 'Nháp' | 'Chờ duyệt') => {
    if (!files || files.length === 0) return;

    // Check file sizes before upload
    const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB in bytes
    const oversizedFiles = Array.from(files).filter(file => file.size > MAX_FILE_SIZE);
    
    if (oversizedFiles.length > 0) {
      const fileNames = oversizedFiles.map(f => f.name).join(', ');
      setTimeout(() => {
        toast.error(`File(s) too large: ${fileNames}. Maximum size is 25MB per file.`);
      }, 100);
      return;
    }

    setIsUploading(true);
    let successCount = 0;
    let errorCount = 0;
    const uploadedFileNames: string[] = [];
    
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const formData = new FormData();
        
        formData.append('file', file);
        formData.append('doctype', doctype);
        formData.append('docname', docname);
        formData.append('is_private', '0');

        try {
          const response = await fetch('/api/method/upload_file', {
            method: 'POST',
            body: formData,
            credentials: 'include',
          });

          if (!response.ok) {
            const errorText = await response.text();
            if (errorText.includes('too large') || errorText.includes('size') || response.status === 413) {
              throw new Error(`File "${file.name}" is too large. Maximum size is 25MB.`);
            }
            throw new Error(`Upload failed for "${file.name}": ${response.statusText}`);
          }
          
          let responseData;
          try {
            responseData = await response.json();
          } catch (jsonError) {
            console.log('Response is not JSON, assuming success');
          }
          
          if (responseData?.message?.error) {
            throw new Error(`Upload failed for "${file.name}": ${responseData.message.error}`);
          }
          
          // If upload successful, store the file name for status creation
          let uploadedFileName = null;
          if (responseData?.message?.name) {
            uploadedFileName = responseData.message.name;
          } else if (responseData?.message?.file_name) {
            uploadedFileName = responseData.message.file_name;
          } else {
            // Fallback: construct file name based on file info
            uploadedFileName = file.name;
          }
          
          if (uploadedFileName) {
            uploadedFileNames.push(uploadedFileName);
          }
          
          successCount++;
        } catch (fileError) {
          console.error(`Error uploading file ${file.name}:`, fileError);
          const errorMessage = fileError instanceof Error ? fileError.message : String(fileError);
          
          if (errorMessage.includes('too large') || errorMessage.includes('25MB')) {
            if (file.size > MAX_FILE_SIZE) {
              setTimeout(() => {
                toast.error(errorMessage);
              }, 100);
            }
          }
          errorCount++;
        }
      }
      
      // Create status records for uploaded files
      if (uploadedFileNames.length > 0) {
        console.log('Creating status records for files:', uploadedFileNames);
        let statusCreateCount = 0;
        
        for (const fileName of uploadedFileNames) {
          try {
            const statusResponse = await fetch('/api/method/frappe.client.insert', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                doc: {
                  doctype: 'status_File',
                  file_name: fileName,
                  status: status
                }
              }),
              credentials: 'include'
            });
            
            if (statusResponse.ok) {
              statusCreateCount++;
              console.log(`Status record created for file: ${fileName} with status: ${status}`);
            } else {
              console.error(`Failed to create status for file: ${fileName}`, await statusResponse.text());
            }
          } catch (statusError) {
            console.error(`Error creating status record for file ${fileName}:`, statusError);
          }
        }
        
        console.log(`Created ${statusCreateCount} status records out of ${uploadedFileNames.length} files`);
      }
      
      // Refresh attachments list and file statuses
      setTimeout(async () => {
        await refreshAttachments();
        await refreshFileStatuses();
      }, 500);
      
    } catch (error) {
      console.error('Error uploading files:', error);
    } finally {
      setIsUploading(false);
      setShowUploadDialog(false);
      setSelectedFiles(null);
      setUploadStatus('Nháp');
      if (dialogFileInputRef.current) {
        dialogFileInputRef.current.value = '';
      }
    }
  };

  // Handle file input change
  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await handleFileUpload(files);
    }
    // Clear the input after handling to allow re-selecting the same file
    e.target.value = '';
  };

  // Handle file preview
  const handlePreview = (file: FileAttachment) => {
    setPreviewFile(file);
    setShowPreview(true);
  };

  // Check if file is image
  const isImageFile = (fileName: string) => {
    const extension = fileName.split('.').pop()?.toLowerCase();
    return ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(extension || '');
  };

  // Check if attachment is a link
  const isLinkAttachment = (file: FileAttachment) => {  
    // Check if file_url is an external URL and one of these conditions:
    // 1. file_size is 0 (typical for link attachments)
    // 2. file_name is also a URL
    // 3. file doesn't have a file extension (indicating it's likely a link with custom title)
    const isExternalUrl = file.file_url.startsWith('http://') || file.file_url.startsWith('https://');
    const hasNoSize = file.file_size === 0;
    const fileNameIsUrl = file.file_name.startsWith('http://') || file.file_name.startsWith('https://');
    const hasNoExtension = !file.file_name.includes('.') || file.file_name.split('.').length < 2;
    
    const result = isExternalUrl && (hasNoSize || fileNameIsUrl || hasNoExtension);  
    return result;
  };

  // Check if user can delete file
  const canDeleteFile = (file: FileAttachment) => {
    if (!allowDelete) return false;
    
    // Administrator can delete all files
    if (currentUser === 'Administrator') return true;
    
    // Team Leaders can delete all files
    if (teams) {
      const isTeamLeader = teams.some(team => team.teamlead === currentUser);
      console.log('Delete permission check:', {
        currentUser,
        fileName: file.file_name,
        fileOwner: file.owner,
        isTeamLeader,
        allowDelete,
        canDelete: isTeamLeader || file.owner === currentUser
      });
      if (isTeamLeader) return true;
    }
    
    // File owner can delete their own files
    return file.owner === currentUser;
  };

  // Filter and paginate files
  const getFilteredAndPaginatedFiles = () => {
    if (!attachments) return { paginatedFiles: [], totalFiles: 0, totalPages: 0 };

    // Filter files based on search term
    const filteredFiles = attachments.filter(file => {
      const fileName = getOriginalFileName(file).toLowerCase();
      const owner = file.owner.toLowerCase();
      const ownerFullName = getUserFullName(file.owner).toLowerCase();
      const search = searchTerm.toLowerCase();
      
      return fileName.includes(search) || owner.includes(search) || ownerFullName.includes(search);
    });

    // Calculate pagination
    const totalFiles = filteredFiles.length;
    const totalPages = Math.ceil(totalFiles / filesPerPage);
    const startIndex = (currentPage - 1) * filesPerPage;
    const endIndex = startIndex + filesPerPage;
    const paginatedFiles = filteredFiles.slice(startIndex, endIndex);

    return { paginatedFiles, totalFiles, totalPages };
  };

  // Handle search
  const handleSearch = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1); // Reset to first page when searching
  };

  // Handle page change
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const { paginatedFiles, totalFiles, totalPages } = getFilteredAndPaginatedFiles();

  // Get file status from status_File doctype
  const getFileStatus = (file: FileAttachment) => {
    if (!fileStatuses) return null;
    
    const status = fileStatuses.find(s => s.file_name === file.name);
    return status?.status || null;
  };

  // Get status badge color and text
  const getStatusBadge = (file: FileAttachment) => {
    const customStatus = getFileStatus(file);
    
    if (customStatus) {
      // Custom status from status_File doctype
      const statusColors: { [key: string]: { bg: string; text: string } } = {
        'Nháp': { bg: 'bg-gray-100', text: 'text-gray-800' },
        'Chờ duyệt': { bg: 'bg-yellow-100', text: 'text-yellow-800' },
        'Đã duyệt': { bg: 'bg-green-100', text: 'text-green-800' }
      };
      
      const colors = statusColors[customStatus] || { bg: 'bg-gray-100', text: 'text-gray-800' };
      
      return (
        <span className={`inline-flex px-2 py-1 text-xs font-medium ${colors.bg} ${colors.text} rounded`}>
          {customStatus}
        </span>
      );
    }
    
    // Fallback to privacy status
    if (file.is_private === 1) {
      return (
        <span className="inline-flex px-2 py-1 text-xs font-medium bg-red-100 text-red-800 rounded">
          Private
        </span>
      );
    } else {
      return (
        <span className="inline-flex px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded">
          Public
        </span>
      );
    }
  };

  return (
    <div className={`bg-white border border-gray-200 rounded-xl p-6 ${className}`}>
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
          <File className="h-5 w-5" />
          {title}
          {attachments && (
            <span className="inline-flex px-2 py-1 text-sm font-medium bg-blue-100 text-blue-800 rounded-full">
              {attachments.length}
            </span>
          )}
        </h3>

        {allowUpload && (
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => setShowUploadDialog(true)}
              disabled={isUploading}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Upload className="h-4 w-4 mr-1" />
              {isUploading ? 'Uploading...' : 'Upload Files'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowLinkDialog(true)}
              disabled={isUploading || isAttachingLink}
              className="border-blue-600 text-blue-600 hover:bg-blue-50"
            >
              <Link className="h-4 w-4 mr-1" />
              Attach Link
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="*/*"
              onChange={(e) => {
                const files = e.target.files;
                if (files && files.length > 0) {
                  setSelectedFiles(files);
                  setShowUploadDialog(true);
                }
                e.target.value = '';
              }}
              className="hidden"
              style={{ display: 'none' }}
            />
          </div>
        )}
      </div>

      {/* Search Bar */}
      {attachments && attachments.length > 0 && (
        <div className="mb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              type="text"
              placeholder="Tìm kiếm tài liệu theo tên hoặc chủ sở hữu..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          {searchTerm && (
            <p className="text-sm text-gray-600 mt-2">
              Found {totalFiles} file(s) matching "{searchTerm}"
            </p>
          )}
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-3 text-gray-600">Loading attachments...</span>
        </div>
      )}

      {/* File List */}
      {!isLoading && (
        <>
          {attachments && attachments.length > 0 ? (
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
              
              {/* Files List */}
              {paginatedFiles.length > 0 ? (
                <>
                  {paginatedFiles.map((file) => (
                <div
                  key={file.name}
                  className="flex items-center gap-4 p-4 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex-shrink-0 w-6">
                    {getFileIcon(file)}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="grid grid-cols-4 gap-4">
                      <div>
                        <p className="text-sm font-medium text-gray-900 truncate" title={file.file_name}>
                          {getOriginalFileName(file)}
                        </p>
                        <p className="text-xs text-gray-500">
                          {formatFileSize(file.file_size)}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-900">
                          {getUserFullName(file.owner)}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-900">
                          {new Date(file.creation).toLocaleDateString('vi-VN')}
                        </p>
                        <p className="text-xs text-gray-500">
                          {new Date(file.creation).toLocaleTimeString('vi-VN', { 
                            hour: '2-digit', 
                            minute: '2-digit' 
                          })}
                        </p>
                      </div>
                      <div>
                        {getStatusBadge(file)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-24 justify-end">
                    {isImageFile(file.file_name) && !isLinkAttachment(file) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handlePreview(file)}
                        className="text-xs p-2"
                        title="Preview"
                      >
                        <Eye className="h-3 w-3" />
                      </Button>
                    )}
                    
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => window.open(file.file_url, '_blank')}
                      className="text-xs p-2"
                      title={isLinkAttachment(file) ? "Open Link" : "Download"}
                    >
                      {isLinkAttachment(file) ? (
                        <ExternalLink className="h-3 w-3" />
                      ) : (
                        <Download className="h-3 w-3" />
                      )}
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEditStatusClick(file)}
                      className="text-xs text-blue-600 hover:text-blue-700 p-2"
                      title="Edit Status"
                    >
                      <Edit3 className="h-3 w-3" />
                    </Button>

                    {canDeleteFile(file) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleFileDelete(file)}
                        className="text-xs text-red-600 hover:text-red-700 p-2"
                        title="Delete"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
                  
                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between border-t pt-4">
                      <div className="text-sm text-gray-600">
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handlePageChange(currentPage - 1)}
                          disabled={currentPage === 1}
                          className="p-2"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                          <Button
                            key={page}
                            size="sm"
                            variant={currentPage === page ? "default" : "outline"}
                            onClick={() => handlePageChange(page)}
                            className="px-3 py-1"
                          >
                            {page}
                          </Button>
                        ))}
                        
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handlePageChange(currentPage + 1)}
                          disabled={currentPage === totalPages}
                          className="p-2"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-8">
                  <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 text-lg font-medium">No files found</p>
                  <p className="text-gray-500 text-sm mt-2">
                    Try adjusting your search terms or clear the search to see all files.
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => handleSearch('')}
                    className="mt-4"
                  >
                    Clear Search
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8">
              <File className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 text-lg font-medium">No files attached</p>
              <p className="text-gray-500 text-sm mt-2">
                {allowUpload 
                  ? "Upload files to attach them to this project" 
                  : "No files have been attached to this project"
                }
              </p>
            </div>
          )}
        </>
      )}

      {/* Upload Files Dialog */}
      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Upload Files
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 pt-4">
            <div>
              <Label className="text-sm font-medium">
                Select Files
              </Label>
              <div className="mt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => dialogFileInputRef.current?.click()}
                  className="w-full justify-start text-left"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  {selectedFiles && selectedFiles.length > 0 
                    ? `${selectedFiles.length} file(s) selected`
                    : 'Choose files...'
                  }
                </Button>
                <input
                  ref={dialogFileInputRef}
                  type="file"
                  multiple
                  accept="*/*"
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      setSelectedFiles(files);
                    }
                  }}
                  className="hidden"
                  style={{ display: 'none' }}
                />
                {selectedFiles && selectedFiles.length > 0 && (
                  <div className="mt-2 text-xs text-gray-600">
                    {Array.from(selectedFiles).map(file => file.name).join(', ')}
                  </div>
                )}
              </div>
            </div>
            
            <div>
              <Label htmlFor="upload-status" className="text-sm font-medium">
                Status *
              </Label>
              <select
                id="upload-status"
                value={uploadStatus}
                onChange={(e) => setUploadStatus(e.target.value as 'Nháp' | 'Chờ duyệt')}
                className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="Nháp">Nháp</option>
                <option value="Chờ duyệt">Chờ duyệt</option>
              </select>
            </div>
            
            <div className="flex gap-2 pt-4">
              <Button
                onClick={() => {
                  if (selectedFiles) {
                    handleFileUploadWithStatus(selectedFiles, uploadStatus);
                  }
                }}
                disabled={!selectedFiles || selectedFiles.length === 0 || isUploading}
                className="flex-1"
              >
                {isUploading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    Upload Files
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setShowUploadDialog(false);
                  setSelectedFiles(null);
                  setUploadStatus('Nháp');
                  if (dialogFileInputRef.current) {
                    dialogFileInputRef.current.value = '';
                  }
                }}
                disabled={isUploading}
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Attach Link Dialog */}
      <Dialog open={showLinkDialog} onOpenChange={setShowLinkDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link className="h-5 w-5" />
              Attach Link
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 pt-4">
            <div>
              <Label htmlFor="link-url" className="text-sm font-medium">
                URL *
              </Label>
              <Input
                id="link-url"
                type="url"
                placeholder="https://example.com"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                className="mt-1"
              />
            </div>
            
            <div>
              <Label htmlFor="link-title" className="text-sm font-medium">
                Title (optional)
              </Label>
              <Input
                id="link-title"
                type="text"
                placeholder="Enter a descriptive title"
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                className="mt-1"
              />
            </div>
            
            <div>
              <Label htmlFor="link-status" className="text-sm font-medium">
                Status *
              </Label>
              <select
                id="link-status"
                value={linkStatus}
                onChange={(e) => setLinkStatus(e.target.value as 'Nháp' | 'Chờ duyệt')}
                className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="Nháp">Nháp</option>
                <option value="Chờ duyệt">Chờ duyệt</option>
              </select>
            </div>
            
            <div className="flex gap-2 pt-4">
              <Button
                onClick={handleAttachLink}
                disabled={!linkUrl.trim() || isAttachingLink}
                className="flex-1"
              >
                {isAttachingLink ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Attaching...
                  </>
                ) : (
                  <>
                    <Link className="h-4 w-4 mr-2" />
                    Attach Link
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setShowLinkDialog(false);
                  setLinkUrl('');
                  setLinkTitle('');
                  setLinkStatus('Nháp');
                }}
                disabled={isAttachingLink}
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* File Preview Modal */}
      {showPreview && previewFile && (
        <Dialog open={showPreview} onOpenChange={setShowPreview}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                <span title={previewFile.file_name}>{getOriginalFileName(previewFile)}</span>
              </DialogTitle>
            </DialogHeader>
            
            <div className="flex items-center justify-center p-4">
              {isImageFile(previewFile.file_name) ? (
                <img
                  src={previewFile.file_url}
                  alt={getOriginalFileName(previewFile)}
                  className="max-w-full max-h-[60vh] object-contain"
                />
              ) : (
                <div className="text-center">
                  <File className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">Preview not available for this file type</p>
                  <Button
                    className="mt-4"
                    onClick={() => window.open(previewFile.file_url, '_blank')}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download File
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Edit Status Dialog */}
      <Dialog open={showEditStatusDialog} onOpenChange={setShowEditStatusDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit3 className="h-5 w-5" />
              Chỉnh sửa trạng thái
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 pt-4">
            <div>
              <Label className="text-sm font-medium">File:</Label>
              <p className="text-sm text-gray-600 mt-1">
                {editingFile ? getOriginalFileName(editingFile) : ''}
              </p>
            </div>
            
            <div>
              <Label htmlFor="status-select" className="text-sm font-medium">
                Trạng thái:
              </Label>
              <select
                id="status-select"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as 'Nháp' | 'Chờ duyệt' | 'Đã duyệt')}
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="Nháp">Nháp</option>
                <option value="Chờ duyệt">Chờ duyệt</option>
                <option 
                  value="Đã duyệt" 
                  disabled={!canSetApprovedStatus('Đã duyệt')}
                >
                  Đã duyệt {!canSetApprovedStatus('Đã duyệt') ? '(Chỉ Team Leader)' : ''}
                </option>
              </select>
              
              {!canApproveFiles() && (
                <p className="text-xs text-gray-500 mt-2">
                  * Chỉ Team Leader hoặc Administrator mới có thể chuyển trạng thái thành "Đã duyệt"
                </p>
              )}
              
              <p className="text-xs text-blue-600 mt-2">
                💡 Quy trình: Upload với status "Nháp" hoặc "Chờ duyệt" → Team Leader duyệt thành "Đã duyệt"
              </p>
            </div>
            
            <div className="flex gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowEditStatusDialog(false)}
                disabled={isUpdatingStatus}
                className="flex-1"
              >
                Hủy
              </Button>
              <Button
                type="button"
                onClick={() => editingFile && handleStatusUpdate(editingFile, newStatus)}
                disabled={isUpdatingStatus}
                className="flex-1 bg-blue-600 hover:bg-blue-700"
              >
                {isUpdatingStatus ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Đang cập nhật...
                  </>
                ) : (
                  'Cập nhật'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}
