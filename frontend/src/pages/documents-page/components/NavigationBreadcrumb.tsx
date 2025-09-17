import React from 'react';
import { ChevronRight, ArrowLeft } from 'lucide-react';

interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

interface NavigationBreadcrumbProps {
  items: BreadcrumbItem[];
  onBack?: () => void;
}

export const NavigationBreadcrumb: React.FC<NavigationBreadcrumbProps> = ({
  items,
  onBack,
}) => {
  return (
    <div className="flex items-center gap-2 mb-6">
      {onBack && (
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-blue-600 hover:text-blue-700 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="text-sm font-medium">Quay lại</span>
        </button>
      )}
      
      <nav className="flex items-center space-x-2 text-sm text-gray-600">
        {items.map((item, index) => (
          <React.Fragment key={index}>
            {index > 0 && <ChevronRight className="h-4 w-4 text-gray-400" />}
            {item.onClick ? (
              <button
                onClick={item.onClick}
                className="hover:text-blue-600 transition-colors"
              >
                {item.label}
              </button>
            ) : (
              <span className={index === items.length - 1 ? 'font-medium text-gray-900' : ''}>
                {item.label}
              </span>
            )}
          </React.Fragment>
        ))}
      </nav>
    </div>
  );
};
