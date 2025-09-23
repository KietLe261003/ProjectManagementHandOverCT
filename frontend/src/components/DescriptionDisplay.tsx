import React from "react";

interface DescriptionDisplayProps {
  description?: string | null;
  label?: string;
  placeholder?: string;
}

const DescriptionDisplay: React.FC<DescriptionDisplayProps> = ({
  description,
  label = "Description",
  placeholder = "No description available",
}) => {
  // Clean HTML tags and decode HTML entities if needed
  const cleanDescription = description
    ? description
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/g, " ")
        .trim()
    : "";

  // Don't render if no description and no placeholder
  if (!cleanDescription && !placeholder) {
    return null;
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6">
        <label className="block text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3">
          {label}
        </label>
        <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
          <p className="text-slate-900 leading-relaxed whitespace-pre-wrap break-words overflow-wrap-anywhere">
            {cleanDescription || placeholder}
          </p>
        </div>
    </div>
  );
};

export default DescriptionDisplay;
