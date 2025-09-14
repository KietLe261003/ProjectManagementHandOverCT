import React, { useMemo } from 'react';
import { FileText, CheckCircle, Clock, AlertTriangle } from 'lucide-react';
import { useFrappeGetDocList } from 'frappe-react-sdk';
import type { StatusFile } from '@/types/Todo/status_File';

interface SummaryStatisticsProps {
  // Optional filters for specific scope (e.g., specific project, team, etc.)
  filters?: any[];
  // Context information for better filtering
  context?: {
    teamName?: string;
    projectName?: string;
    phaseName?: string;
  };
}

export const SummaryStatistics: React.FC<SummaryStatisticsProps> = ({
  filters = []
}) => {
  // Fetch all status_File records
  const { data: fileStatuses, isLoading } = useFrappeGetDocList<StatusFile>('status_File', {
    fields: ['name', 'file_name', 'status', 'creation', 'modified'],
    filters: filters,
    limit: 0
  });

  // Calculate statistics from status_File data
  const statistics = useMemo(() => {
    if (!fileStatuses) {
      return {
        totalFiles: 0,
        approvedFiles: 0,
        pendingFiles: 0,
        draftFiles: 0
      };
    }

    // For now, show all file statistics (can be refined later with proper filtering)
    const total = fileStatuses.length;
    const approved = fileStatuses.filter(file => file.status === 'Đã duyệt').length;
    const pending = fileStatuses.filter(file => file.status === 'Chờ duyệt').length;
    const draft = fileStatuses.filter(file => file.status === 'Nháp').length;

    return {
      totalFiles: total,
      approvedFiles: approved,
      pendingFiles: pending,
      draftFiles: draft
    };
  }, [fileStatuses]);

  const { totalFiles, approvedFiles, pendingFiles, draftFiles } = statistics;
  const stats = [
    {
      title: "Tổng tài liệu",
      value: totalFiles,
      icon: FileText,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      title: "Đã duyệt",
      value: approvedFiles,
      icon: CheckCircle,
      color: "text-green-600",
      bgColor: "bg-green-50",
    },
    {
      title: "Chờ duyệt",
      value: pendingFiles,
      icon: Clock,
      color: "text-yellow-600",
      bgColor: "bg-yellow-50",
    },
    {
      title: "Nháp",
      value: draftFiles,
      icon: AlertTriangle,
      color: "text-orange-600",
      bgColor: "bg-orange-50",
    },
  ];

  // Show loading state
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {[1, 2, 3, 4].map((index) => (
          <div key={index} className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center">
              <div className="bg-gray-100 rounded-lg p-3 animate-pulse">
                <div className="h-6 w-6 bg-gray-300 rounded"></div>
              </div>
              <div className="ml-4">
                <div className="h-4 bg-gray-200 rounded w-24 mb-2 animate-pulse"></div>
                <div className="h-8 bg-gray-200 rounded w-16 animate-pulse"></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {stats.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <div key={index} className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center">
              <div className={`${stat.bgColor} rounded-lg p-3`}>
                <Icon className={`h-6 w-6 ${stat.color}`} />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">{stat.title}</p>
                <p className="text-2xl font-semibold text-gray-900">{stat.value}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
