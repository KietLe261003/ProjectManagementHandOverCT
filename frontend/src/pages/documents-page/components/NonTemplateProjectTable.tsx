import React from 'react';
import { ExternalLink, Eye, Download, Trash2 } from 'lucide-react';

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

interface NonTemplateProjectTableProps {
  files: FileAttachment[];
  searchTerm: string;
  getFileIcon: (file: FileAttachment) => React.ReactElement;
  formatFileSize: (size: number) => string;
  isLinkAttachment: (file: FileAttachment) => boolean;
  onDeleteFile?: (file: FileAttachment) => Promise<void>;
}

export const NonTemplateProjectTable: React.FC<NonTemplateProjectTableProps> = ({
  files,
  searchTerm,
  getFileIcon,
  formatFileSize,
  isLinkAttachment,
  onDeleteFile,
}) => {
  const filteredFiles = files.filter(file => {
    const matchesSearch = !searchTerm || 
      file.file_name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  return (
    <>
      {/* Table Header for Non-Template Project */}
      <div className="bg-gray-50 border-b border-gray-200">
        <div className="grid grid-cols-12 gap-4 px-6 py-3 text-sm font-semibold text-gray-700">
          <div className="col-span-3">Tên tài liệu</div>
          <div className="col-span-2">Loại</div>
          <div className="col-span-2">Trạng thái</div>
          <div className="col-span-2">Người đăng tải</div>
          <div className="col-span-2">Ngày đăng</div>
          <div className="col-span-1 text-center">Thao tác</div>
        </div>
      </div>

      {/* Real Files for Non-Template Project */}
      <div className="divide-y divide-gray-200">
        {filteredFiles.map((file) => (
          <div key={file.name} className="grid grid-cols-12 gap-4 px-6 py-4 hover:bg-gray-50 transition-colors">
            {/* Tên tài liệu */}
            <div className="col-span-3 flex items-center gap-3">
              {getFileIcon(file)}
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-semibold text-gray-900 truncate">{file.file_name}</h4>
                <p className="text-xs text-gray-500 truncate">
                  {formatFileSize(file.file_size)}
                </p>
              </div>
            </div>

            {/* Loại */}
            <div className="col-span-2 flex items-center">
              <span className={`px-2 py-1 text-xs font-medium rounded ${
                isLinkAttachment(file) ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'
              }`}>
                {isLinkAttachment(file) ? 'Link' : 'File'}
              </span>
            </div>

            {/* Trạng thái */}
            <div className="col-span-2 flex items-center">
              <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded">
                Đã tải lên
              </span>
            </div>

            {/* Người đăng tải */}
            <div className="col-span-2 flex items-center">
              <span className="text-sm text-gray-600">{file.owner}</span>
            </div>

            {/* Ngày đăng */}
            <div className="col-span-2 flex items-center">
              <span className="text-sm text-gray-600">
                {new Date(file.creation).toLocaleDateString('vi-VN')}
              </span>
            </div>

            {/* Thao tác */}
            <div className="col-span-1 flex items-center justify-center gap-2">
              <button
                onClick={() => window.open(file.file_url, '_blank')}
                className="text-blue-600 hover:text-blue-700 p-1 rounded transition-colors"
                title={isLinkAttachment(file) ? "Mở Link" : "Tải xuống"}
              >
                {isLinkAttachment(file) ? (
                  <ExternalLink className="h-4 w-4" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
              </button>
              <button 
                onClick={async () => {
                  if (window.confirm(`Bạn có chắc chắn muốn xóa "${file.file_name}"?`)) {
                    await onDeleteFile?.(file);
                  }
                }}
                className="text-red-600 hover:text-red-700 p-1 rounded transition-colors"
                title="Xóa"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
};
