import React from 'react';
import { FileText, CheckCircle, Clock, AlertTriangle } from 'lucide-react';

interface SummaryStatisticsProps {
  totalFiles: number;
  approvedFiles: number;
  pendingFiles: number;
  draftFiles: number;
  emptyFiles: number;
}

export const SummaryStatistics: React.FC<SummaryStatisticsProps> = ({
  totalFiles,
  approvedFiles,
  pendingFiles,
  draftFiles,
  emptyFiles,
}) => {
  const stats = [
    {
      title: "Tổng số tài liệu",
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
    {
      title: "Trống",
      value: emptyFiles,
      icon: AlertTriangle,
      color: "text-gray-600",
      bgColor: "bg-gray-50",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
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
