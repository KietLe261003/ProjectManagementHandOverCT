import React from 'react';
import { Calendar, Clock, CheckCircle, FileText, Upload, AlertCircle } from 'lucide-react';

interface Phase {
  name: string;
  subject: string;
  progress: number;
  status: string;
}

interface FileAttachment {
  name: string;
  file_name: string;
  file_url: string;
  file_size: number;
  owner: string;
  creation: string;
}

interface PhaseCardProps {
  phase: Phase;
  phaseFiles: FileAttachment[];
  totalFiles: number;
  completedFiles: number;
  colorScheme: {
    bg: string;
    border: string;
    textColor: string;
    iconColor: string;
    progressBg: string;
    progressFill: string;
    uploadBg: string;
    uploadHover: string;
  };
  onClick: () => void;
}

export const PhaseCard: React.FC<PhaseCardProps> = ({
  phase,
  phaseFiles,
  totalFiles,
  completedFiles,
  colorScheme,
  onClick,
}) => {
  const getStatusIcon = () => {
    switch (phase.status) {
      case 'Completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'In Progress':
        return <Clock className="h-4 w-4 text-blue-500" />;
      case 'Not Started':
        return <AlertCircle className="h-4 w-4 text-gray-400" />;
      default:
        return <Clock className="h-4 w-4 text-gray-400" />;
    }
  };

  return (
    <div 
      onClick={onClick}
      className={`${colorScheme.bg} ${colorScheme.border} border rounded-lg p-6 cursor-pointer hover:shadow-md transition-all duration-200 hover:scale-[1.02]`}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className={`text-lg font-semibold ${colorScheme.textColor} mb-1`}>{phase.subject}</h3>
          <p className="text-sm text-gray-600 mb-2">{phase.name}</p>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            {getStatusIcon()}
            <span>{phase.status}</span>
          </div>
        </div>
        <div className={`${colorScheme.iconColor} opacity-70`}>
          <Calendar className="h-6 w-6" />
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-4">
        <div className="flex justify-between text-sm text-gray-600 mb-1">
          <span>Tiến độ</span>
          <span>{phase.progress}%</span>
        </div>
        <div className={`w-full ${colorScheme.progressBg} rounded-full h-2`}>
          <div 
            className={`${colorScheme.progressFill} h-2 rounded-full transition-all duration-300`}
            style={{ width: `${phase.progress}%` }}
          />
        </div>
      </div>

      {/* File Statistics */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className={`h-4 w-4 ${colorScheme.iconColor.replace('text-', 'text-').replace('-600', '-500')}`} />
          <span className="text-sm text-gray-600">
            {phaseFiles.length} file{phaseFiles.length !== 1 ? 's' : ''}
          </span>
        </div>
        
        <button className={`${colorScheme.uploadBg} ${colorScheme.uploadHover} text-white px-3 py-1.5 rounded text-xs font-medium transition-colors flex items-center gap-1`}>
          <Upload className="h-3 w-3" />
          Tải lên
        </button>
      </div>

      {/* File completion status */}
      {totalFiles > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-200">
          <div className="flex justify-between text-xs text-gray-500">
            <span>Hoàn thành: {completedFiles}/{totalFiles}</span>
            <span>{Math.round((completedFiles / totalFiles) * 100)}%</span>
          </div>
        </div>
      )}
    </div>
  );
};
