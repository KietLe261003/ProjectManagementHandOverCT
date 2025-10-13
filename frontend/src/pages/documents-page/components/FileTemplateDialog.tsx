import React, { useState } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import {  ClipboardList,
  FolderOpen,
  FileText,
  Download,
  Eye,
  ChevronRight,
  ChevronDown,
  FolderPlus,
  Link,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFrappeCreateDoc, useFrappeGetDocList, useFrappeDeleteDoc } from 'frappe-react-sdk';
import { useUserRoles } from '@/hooks/useUserRoles';interface FormItem {
  name: string;
  file_name: string;
  file_url?: string;
  file_size?: number;
  folder: string;
  is_folder: number;
  is_private?: number;
  type?: 'folder' | 'file';
  children?: FormItem[];
}

interface FormsDialogProps {
  className?: string;
}

// Utility function to format file size
const formatFileSize = (bytes?: number): string => {
  if (!bytes) return 'N/A';
  const kb = bytes / 1024;
  const mb = kb / 1024;

  if (mb >= 1) {
    return `${mb.toFixed(1)} MB`;
  } else if (kb >= 1) {
    return `${kb.toFixed(1)} KB`;
  } else {
    return `${bytes} B`;
  }
};

export const FormsDialog: React.FC<FormsDialogProps> = ({ className }) => {
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isCreateFolderDialogOpen, setIsCreateFolderDialogOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [showLinkDialog, setShowLinkDialog] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkStatus, setLinkStatus] = useState<'Nháp' | 'Chờ duyệt'>('Nháp');
  const [selectedFolder, setSelectedFolder] = useState<FormItem | null>(null);
  const [isAttachingLink, setIsAttachingLink] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedFile, setSelectedFile] = useState<FormItem | null>(null);
  const [isDeletingFile, setIsDeletingFile] = useState(false);

  // Frappe hooks
  const { createDoc, loading: creatingFolder } = useFrappeCreateDoc();
  const { deleteDoc } = useFrappeDeleteDoc();

  // User roles for permissions
  const { roles } = useUserRoles();

  // Fetch folders chỉ từ Home folder
  const { data: folders, isLoading: loadingFolders } = useFrappeGetDocList(
    'File',
    {
      fields: ['name', 'file_name', 'folder', 'is_folder'],
      filters: [
        ['is_folder', '=', 1],
        ['folder', '=', 'Home'], // Luôn lấy từ Home
        ['file_name', '!=', 'Attachments'],
      ],
      orderBy: { field: 'file_name', order: 'asc' },
      limit: 0,
    }
  );

  // Fetch tất cả files để có thể hiển thị files của các folders
  const { data: allFiles, isLoading: loadingFiles } = useFrappeGetDocList('File', {
    fields: ['name', 'file_name', 'file_url', 'file_size', 'folder', 'is_private'],
    filters: [
      ['is_folder', '=', 0],
    ],
    orderBy: { field: 'file_name', order: 'asc' },
    limit: 0,
  });
 
  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;

    try {
      await createDoc("File", {
        file_name: newFolderName.trim(),
        is_folder: 1,
        folder: "Home"  
      });
      setIsCreateFolderDialogOpen(false);
      setNewFolderName('');
      alert("Tạo Folder thành công!");
    } catch (error) {
      console.error(error);
      alert("Không thể tạo Folder: " + error);
    }
  };

  const handleOpenCreateFolderDialog = () => {
    setNewFolderName('');
    setIsCreateFolderDialogOpen(true);
  };

  const handleAttachLink = async () => {
    if (!linkUrl.trim() || !selectedFolder) return;

    setIsAttachingLink(true);
    try {
      // Create a file record with the link information
      await createDoc("File", {
        file_name: linkTitle.trim() || linkUrl,
        file_url: linkUrl.trim(),
        folder: selectedFolder.name,
        is_folder: 0,
        is_private: 0,
        file_size: 0
      });

      // Reset form and close dialog
      setShowLinkDialog(false);
      setLinkUrl('');
      setLinkTitle('');
      setLinkStatus('Nháp');
      setSelectedFolder(null);
      
      alert("Link đã được attach thành công!");
    } catch (error) {
      console.error(error);
      alert("Không thể attach link: " + error);
    } finally {
      setIsAttachingLink(false);
    }
  };

  const handleOpenLinkDialog = (folder: FormItem) => {
    setSelectedFolder(folder);
    setLinkUrl('');
    setLinkTitle('');
    setLinkStatus('Nháp');
    setShowLinkDialog(true);
  };

  // Check if user has permission for admin actions
  const hasAdminPermission = () => {
    return roles?.includes('Administrator') || roles?.includes('Projects Manager');
  };

  // Handle delete file/link
  const handleDeleteFile = async () => {
    if (!selectedFile) return;

    setIsDeletingFile(true);
    try {
      await deleteDoc('File', selectedFile.name);
      setShowDeleteDialog(false);
      setSelectedFile(null);
      alert("File đã được xóa thành công!");
    } catch (error) {
      console.error(error);
      alert("Không thể xóa file: " + error);
    } finally {
      setIsDeletingFile(false);
    }
  };

  const handleOpenDeleteDialog = (file: FormItem) => {
    setSelectedFile(file);
    setShowDeleteDialog(true);
  };

  // Check if item is a link (external URL)
  const isLinkFile = (item: FormItem) => {
    return item.file_url && (
      item.file_url.startsWith('http://') || 
      item.file_url.startsWith('https://') ||
      item.file_url.startsWith('www.')
    ) && item.file_size === 0;
  };
  const handleFolderClick = (folder: FormItem) => {
    const newExpanded = new Set(expandedFolders);
    if (newExpanded.has(folder.name)) {
      newExpanded.delete(folder.name);
    } else {
      newExpanded.add(folder.name);
    }
    setExpandedFolders(newExpanded);
  };

  const handleFileAction = (action: 'view' | 'download', file: FormItem) => {
    if (action === 'download' && file.file_url) {
      const link = document.createElement('a');
      link.href = file.file_url;
      link.download = file.file_name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else if (action === 'view' && file.file_url) {
      window.open(file.file_url, '_blank');
    } else {
      alert(`${action === 'download' ? 'Tải xuống' : 'Xem'}: ${file.file_name}`);
    }
  };

  const renderFileItem = (item: FormItem, level: number = 0) => {
    const isFolder = item.is_folder === 1;
    const isExpanded = expandedFolders.has(item.name);
    const paddingLeft = level * 16; // Indentation for nested items

    // Get files for this folder if it's expanded
    const folderFiles = isFolder && isExpanded 
      ? (allFiles || []).filter((file: any) => file.folder === item.name)
      : [];

    // Filter files based on search term
    const filteredFolderFiles = searchTerm
      ? folderFiles.filter((file: any) => 
          file.file_name.toLowerCase().includes(searchTerm.toLowerCase())
        )
      : folderFiles;

    // For folders: show if no search term OR if it contains matching files
    const shouldShowFolder = isFolder && (
      !searchTerm || 
      folderFiles.some((file: any) => 
        file.file_name.toLowerCase().includes(searchTerm.toLowerCase())
      )
    );

    // For files: show if it matches search term (only when not inside folder structure)
    const shouldShowFile = !isFolder && (
      !searchTerm || 
      item.file_name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (!shouldShowFolder && !shouldShowFile) {
      return null;
    }

    return (
      <div key={item.name}>
        {/* Folder/File Row */}
        <div className="border-b border-gray-100 last:border-b-0">
          <div
            className={`flex items-center justify-between p-2 sm:p-3 hover:bg-gray-50 transition-colors ${
              isFolder ? 'cursor-pointer' : ''
            }`}
            style={{ paddingLeft: `${paddingLeft + 12}px` }}
            onClick={() => (isFolder ? handleFolderClick(item) : undefined)}
          >
            <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
              {isFolder ? (
                <>
                  {isExpanded ? (
                    <ChevronDown className="h-3 w-3 sm:h-4 sm:w-4 text-gray-400 flex-shrink-0" />
                  ) : (
                    <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4 text-gray-400 flex-shrink-0" />
                  )}
                  <FolderOpen className="h-4 w-4 sm:h-5 sm:w-5 text-yellow-600 flex-shrink-0" />
                </>
              ) : (
                <>
                  <div className="w-3 sm:w-4 flex-shrink-0" />
                  <FileText className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600 flex-shrink-0" />
                </>
              )}
              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-gray-900 text-sm sm:text-base truncate">
                  {item.file_name}
                </h4>
              </div>
            </div>

            {/* Action buttons */}
            {isFolder ? (
              hasAdminPermission() && (
                <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenLinkDialog(item);
                    }}
                    className="flex items-center gap-2 px-3 py-1 h-auto"
                    title="Attach link"
                  >
                    <Link className="h-4 w-4 text-blue-600" />
                    <span className="text-sm font-medium text-blue-600">Attach Link</span>
                  </Button>
                </div>
              )
            ) : (
              <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                {isLinkFile(item) ? (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        window.open(item.file_url, '_blank');
                      }}
                      className="h-6 w-6 sm:h-8 sm:w-8 p-0"
                      title="Open Link"
                    >
                      <ExternalLink className="h-3 w-3 sm:h-4 sm:w-4" />
                    </Button>
                    {hasAdminPermission() && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenDeleteDialog(item);
                        }}
                        className="h-6 w-6 sm:h-8 sm:w-8 p-0 text-red-600 hover:text-red-700"
                        title="Delete Link"
                      >
                        <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleFileAction('view', item);
                      }}
                      className="h-6 w-6 sm:h-8 sm:w-8 p-0"
                      title="Xem"
                    >
                      <Eye className="h-3 w-3 sm:h-4 sm:w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleFileAction('download', item);
                      }}
                      className="h-6 w-6 sm:h-8 sm:w-8 p-0"
                      title="Tải xuống"
                    >
                      <Download className="h-3 w-3 sm:h-4 sm:w-4" />
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Nested Files (if folder is expanded) */}
        {isFolder && isExpanded && filteredFolderFiles.length > 0 && (
          <div className="bg-gray-50/50">
            {filteredFolderFiles.map((file: any) => 
              renderFileItem({
                ...file,
                type: 'file'
              }, level + 1)
            )}
          </div>
        )}

        {/* Empty folder message or no matching files */}
        {isFolder && isExpanded && filteredFolderFiles.length === 0 && (
          <div className="bg-gray-50/50 p-4 text-center text-gray-500 text-sm">
            <span style={{ paddingLeft: `${(level + 1) * 16 + 12}px` }}>
              {searchTerm ? 'Không có file nào khớp với tìm kiếm' : 'Thư mục trống'}
            </span>
          </div>
        )}
      </div>
    );
  };

  // Luôn hiển thị tất cả folders, filter sẽ được áp dụng trong renderFileItem
  const allItems = [
    ...(folders || []).map((folder: any) => ({ ...folder, type: 'folder' as const })),
  ];

  // Không filter ở đây nữa, để renderFileItem tự quyết định
  const filteredItems = allItems;

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          className={`bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-md hover:from-blue-600 hover:to-indigo-700 transition-all duration-300 rounded-lg px-4 py-2 flex items-center gap-2 ${
            className || ''
          }`}
        >
          <ClipboardList className="w-5 h-5" />
          Biểu mẫu
        </Button>
      </SheetTrigger>

      <SheetContent
        side="right"
        className="w-full sm:max-w-[75vw] md:max-w-[90vw] lg:max-w-[45vw] p-0"
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <SheetHeader className="px-4 sm:px-6 py-4 border-b bg-gray-50/50">
            <SheetTitle className="flex items-center gap-2 text-lg font-semibold">
              <ClipboardList className="w-5 h-5 text-blue-600" />
              Danh sách Biểu mẫu
            </SheetTitle>
          </SheetHeader>

          {/* Body */}
          <div className="flex-1 overflow-y-auto space-y-4 p-4 sm:p-6">
            {/* Search */}
            <div className="relative">
              <input
                type="text"
                placeholder="Tìm kiếm file..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 py-2 sm:px-4 sm:py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {(loadingFolders || loadingFiles) && (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                <span className="ml-2 text-gray-600">Đang tải...</span>
              </div>
            )}

            {!loadingFolders && !loadingFiles && (
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="bg-gray-50 px-3 py-2 sm:px-4 sm:py-3 border-b border-gray-200 flex justify-between items-center">
                  <h3 className="font-medium text-gray-900 text-sm sm:text-base">Tên biểu mẫu</h3>
                  {hasAdminPermission() && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs sm:text-sm"
                      onClick={handleOpenCreateFolderDialog}
                      disabled={creatingFolder}
                    >
                      <FolderPlus className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                      Tạo Folder
                    </Button>
                  )}
                </div>

                <div className="divide-y divide-gray-100 max-h-[60vh] overflow-y-auto">
                  {filteredItems.length > 0 ? (
                    filteredItems.map((item: FormItem) => renderFileItem(item))
                  ) : (
                    <div className="p-8 text-center text-gray-500">
                      <FileText className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                      <p className="text-lg font-medium mb-2">Không có file nào</p>
                      <p>
                        {searchTerm
                          ? `Không tìm thấy file nào với từ khóa "${searchTerm}"`
                          : `Không có folder nào hiện tại`}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          {!loadingFolders && !loadingFiles && filteredItems.length > 0 && (
            <div className="px-6 py-4 border-t text-sm text-gray-500 flex justify-between items-center">
              <span>Tổng cộng: {filteredItems.length} mục</span>
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1">
                  <FolderOpen className="h-4 w-4 text-yellow-600" />
                  Thư mục ({(folders || []).length})
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Create Folder Dialog */}
        <Dialog open={isCreateFolderDialogOpen} onOpenChange={setIsCreateFolderDialogOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FolderPlus className="h-5 w-5 text-blue-600" />
                Tạo Folder Mới
              </DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="folder-name" className="text-right">
                  Tên folder
                </Label>
                <Input
                  id="folder-name"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Nhập tên folder..."
                  className="col-span-3"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newFolderName.trim()) {
                      handleCreateFolder();
                    }
                  }}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setIsCreateFolderDialogOpen(false);
                  setNewFolderName('');
                }}
              >
                Hủy
              </Button>
              <Button
                onClick={handleCreateFolder}
                disabled={!newFolderName.trim() || creatingFolder}
              >
                {creatingFolder ? "Đang tạo..." : "Tạo Folder"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Attach Link Dialog */}
        <Dialog open={showLinkDialog} onOpenChange={setShowLinkDialog}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Link className="h-5 w-5 text-blue-600" />
                Attach Link to {selectedFolder?.file_name}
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
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setShowLinkDialog(false);
                  setLinkUrl('');
                  setLinkTitle('');
                  setLinkStatus('Nháp');
                  setSelectedFolder(null);
                }}
                disabled={isAttachingLink}
              >
                Cancel
              </Button>
              <Button
                onClick={handleAttachLink}
                disabled={!linkUrl.trim() || isAttachingLink}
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
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Trash2 className="h-5 w-5 text-red-600" />
                Delete {isLinkFile(selectedFile || {} as FormItem) ? 'Link' : 'File'}
              </DialogTitle>
            </DialogHeader>
            <div className="py-4">
              <p className="text-sm text-gray-600">
                Are you sure you want to delete "{selectedFile?.file_name}"? This action cannot be undone.
              </p>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setShowDeleteDialog(false);
                  setSelectedFile(null);
                }}
                disabled={isDeletingFile}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDeleteFile}
                disabled={isDeletingFile}
              >
                {isDeletingFile ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </SheetContent>
    </Sheet>
  );
};

export default FormsDialog;
