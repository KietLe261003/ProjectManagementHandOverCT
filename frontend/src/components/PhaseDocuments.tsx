import React, { useState } from 'react';
import { Plus, Edit, Trash2, FileText, Upload, Download } from 'lucide-react';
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
import { useFrappeGetDoc, useFrappeUpdateDoc } from 'frappe-react-sdk';
import { toast } from '@/utils/toastUtils';
import type { PhaseDocument } from '@/types/Todo/PhaseDocument';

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
  const [formData, setFormData] = useState<DocumentFormData>({
    documentname: '',
    templatelink: '',
    fileupload: '',
    status: 'Trống'
  });

  // Fetch phase data to get documents child table
  const { data: phaseData, mutate: mutatePhase, isLoading } = useFrappeGetDoc('project_phase', phaseId);
  
  // Extract documents from phase data
  const phaseDocuments = phaseData?.documents || [];

  // Hooks for CRUD operations
  const { updateDoc } = useFrappeUpdateDoc();

  const handleCreate = async () => {
    try {
      // Create new document entry for child table
      const newDocument = {
        documentname: formData.documentname,
        templatelink: formData.templatelink || '',
        fileupload: formData.fileupload || '',
        status: formData.status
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
      toast.error('Failed to create document');
    }
  };

  const handleEdit = async () => {
    if (!selectedDocument) return;
    
    try {
      // Find and update the document in the array
      const updatedDocuments = phaseDocuments.map((doc: any) => {
        if (doc.name === selectedDocument.name || 
            (doc.documentname === selectedDocument.documentname && doc === selectedDocument)) {
          return {
            ...doc,
            documentname: formData.documentname,
            fileupload: formData.fileupload || doc.fileupload || '',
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
      toast.error('Failed to update document');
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
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Đã Duyệt':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'Chờ Duyệt':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'Nháp':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Trống':
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // In a real implementation, you would upload the file to your server
      // and get back a URL or file path
      setFormData({ ...formData, fileupload: file.name });
    }
  };

  return (
    <div className={`bg-white border border-gray-200 rounded-xl p-6 ${className}`}>
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-semibold text-gray-900">Phase Documents</h3>
        <Button
          onClick={openCreateModal}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add Document
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <div className="animate-pulse bg-gray-200 h-12 rounded"></div>
          <div className="animate-pulse bg-gray-200 h-12 rounded"></div>
          <div className="animate-pulse bg-gray-200 h-12 rounded"></div>
        </div>
      ) : (
        <div className="space-y-4">
          {phaseDocuments && phaseDocuments.length > 0 ? (
            phaseDocuments.map((document: PhaseDocument) => (
              <div 
                key={document.name} 
                className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors cursor-pointer"
                onClick={() => openEditModal(document)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="p-2 bg-blue-100 rounded-lg">
                      <FileText className="h-5 w-5 text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900">{document.documentname}</h4>
                      <div className="flex items-center gap-4 mt-1">
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border ${getStatusColor(document.status || 'Trống')}`}>
                          {document.status || 'Trống'}
                        </span>
                        {document.templatelink && (
                          <button 
                            className="text-xs text-blue-600 hover:text-blue-800 hover:underline"
                            onClick={(e) => {
                              e.stopPropagation();
                              // In a real implementation, open/download the template
                              window.open(document.templatelink, '_blank');
                            }}
                          >
                            Template: {document.templatelink}
                          </button>
                        )}
                        {document.fileupload && (
                          <button 
                            className="text-xs text-blue-600 hover:text-blue-800 hover:underline"
                            onClick={(e) => {
                              e.stopPropagation();
                              // In a real implementation, download the file
                              console.log('Download file:', document.fileupload);
                            }}
                          >
                            File: {document.fileupload}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {document.fileupload && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          // In a real implementation, download the file
                          console.log('Download file:', document.fileupload);
                        }}
                        className="text-blue-600 hover:text-blue-700"
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModal(document);
                      }}
                      className="text-gray-600 hover:text-gray-700"
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        openDeleteModal(document);
                      }}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-gray-500">
              <FileText className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p className="text-lg font-medium mb-1">No documents yet</p>
              <p className="text-sm">Click "Add Document" to create the first document for this phase</p>
            </div>
          )}
        </div>
      )}

      {/* Create Document Modal */}
      <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Add New Document</DialogTitle>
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
                <p className="text-sm text-gray-600 mt-1">Selected: {formData.fileupload}</p>
              )}
            </div>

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
                <option value="Đã Duyệt">Đã Duyệt</option>
              </select>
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
              {formData.fileupload && (
                <p className="text-sm text-gray-600 mt-1">Selected: {formData.fileupload}</p>
              )}
            </div>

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
                <option value="Đã Duyệt">Đã Duyệt</option>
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