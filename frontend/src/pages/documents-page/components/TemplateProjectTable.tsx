import React from 'react';
import { FileText, ExternalLink, Eye, Download, Upload, Trash2 } from 'lucide-react';

interface Document {
  id: string;
  name: string;
  fileName: string;
  link: string;
  hasFile: boolean;
  status: string;
}

interface TemplateProjectTableProps {
  phaseDocuments: Document[];
  searchTerm: string;
  documentStatuses: Record<string, string>;
  colorScheme: {
    textColor: string;
    bg: string;
    iconColor: string;
    uploadBg: string;
    uploadHover: string;
  };
  getStatusStyles: (status: string) => { className: string };
  updateDocumentStatus: (docId: string, status: string) => void;
  deleteDocument: (docId: string) => void;
}

export const TemplateProjectTable: React.FC<TemplateProjectTableProps> = ({
  phaseDocuments,
  searchTerm,
  documentStatuses,
  colorScheme,
  getStatusStyles,
  updateDocumentStatus,
  deleteDocument,
}) => {
  return (
    <>
      {/* Table Header for Template Project */}
      <div className="bg-gray-50 border-b border-gray-200">
        <div className="grid grid-cols-12 gap-4 px-6 py-3 text-sm font-semibold text-gray-700">
          <div className="col-span-1 text-center">Mã số</div>
          <div className="col-span-2">Tên File</div>
          <div className="col-span-1 text-center">Link</div>
          <div className="col-span-2">Tên tài liệu</div>
          <div className="col-span-1">Loại</div>
          <div className="col-span-1">Trạng thái</div>
          <div className="col-span-2">Người đăng tải</div>
          <div className="col-span-1">Ngày đăng</div>
          <div className="col-span-1 text-center">Thao tác</div>
        </div>
      </div>

      {/* Documents for Template Project */}
      <div className="divide-y divide-gray-200">
        {phaseDocuments
          .filter(doc => {
            const matchesSearch = !searchTerm || 
              doc.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
              doc.id.toLowerCase().includes(searchTerm.toLowerCase());
            return matchesSearch;
          })
          .map((doc) => (
            <div key={doc.id} className="grid grid-cols-12 gap-4 px-6 py-4 hover:bg-gray-50 transition-colors">
              {/* Mã số */}
              <div className="col-span-1 text-center">
                <span className={`text-xs font-mono ${colorScheme.textColor} bg-opacity-50 ${colorScheme.bg} px-2 py-1 rounded`}>
                  {doc.id}
                </span>
              </div>

              {/* Tên File */}
              <div className="col-span-2 flex items-center gap-3">
                <FileText className={`h-5 w-5 ${colorScheme.iconColor.replace('text-', 'text-').replace('-600', '-500')}`} />
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-semibold text-gray-900 truncate">{doc.name}</h4>
                  <p className="text-xs text-gray-500 truncate">{doc.fileName}</p>
                </div>
              </div>

              {/* Link */}
              <div className="col-span-1 text-center">
                <button 
                  onClick={() => window.open(doc.link, '_blank')}
                  className="text-blue-600 hover:text-blue-700 p-1 rounded transition-colors"
                  title="Xem tài liệu"
                >
                  <ExternalLink className="h-4 w-4" />
                </button>
              </div>

              {/* Tên tài liệu */}
              <div className="col-span-2">
                {doc.hasFile ? (
                  <div className="flex items-center gap-2">
                    <span 
                      className="text-sm text-gray-900 truncate flex-1" 
                      title={doc.fileName}
                      style={{ maxWidth: '150px' }}
                    >
                      {doc.fileName}
                    </span>
                  </div>
                ) : (
                  <button className={`${colorScheme.uploadBg} ${colorScheme.uploadHover} text-white px-3 py-1.5 rounded text-xs font-medium transition-colors flex items-center gap-1`}>
                    <Upload className="h-3 w-3" />
                    Tải lên
                  </button>
                )}
              </div>

              {/* Loại */}
              <div className="col-span-1">
                <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-800 rounded">
                  File
                </span>
              </div>

              {/* Trạng thái */}
              <div className="col-span-1">
                <select 
                  value={documentStatuses[doc.id] || doc.status}
                  onChange={(e) => updateDocumentStatus(doc.id, e.target.value)}
                  className={`text-xs border rounded px-2 py-1 focus:ring-2 focus:ring-blue-500 focus:border-transparent font-medium ${getStatusStyles(documentStatuses[doc.id] || doc.status).className}`}
                >
                  <option value="approved">Đã duyệt</option>
                  <option value="pending">Chờ duyệt</option>
                  <option value="draft">Nháp</option>
                  <option value="empty">Trống</option>
                </select>
              </div>

              {/* Người đăng tải */}
              <div className="col-span-2">
                <span className="text-sm text-gray-600">Admin</span>
              </div>

              {/* Ngày đăng */}
              <div className="col-span-1">
                <span className="text-sm text-gray-600">
                  {new Date().toLocaleDateString('vi-VN')}
                </span>
              </div>

              {/* Thao tác */}
              <div className="col-span-1 text-center">
                <div className="flex gap-1 justify-center">
                  {doc.hasFile && (
                    <>
                      <button className="text-blue-600 hover:text-blue-700 p-1 rounded transition-colors" title="Xem">
                        <Eye className="h-4 w-4" />
                      </button>
                      <button className="text-green-600 hover:text-green-700 p-1 rounded transition-colors" title="Tải xuống">
                        <Download className="h-4 w-4" />
                      </button>
                    </>
                  )}
                  <button 
                    onClick={() => deleteDocument(doc.id)}
                    className="text-red-600 hover:text-red-700 p-1 rounded transition-colors"
                    title="Xóa tài liệu"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
      </div>
    </>
  );
};
