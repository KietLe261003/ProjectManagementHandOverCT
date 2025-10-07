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
  const hasContent = description && description.trim() !== "";

  if (!hasContent && !placeholder) {
    return null;
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6">
      <label className="block text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3">
        {label}
      </label>
      <div
        className="text-slate-900 leading-relaxed break-words
                  [&_ul]:list-disc [&_ul]:pl-6 
                  [&_ol]:list-decimal [&_ol]:pl-6
                  [&_table]:table-auto [&_table]:border [&_table]:border-collapse [&_table]:w-full [&_th]:border [&_th]:p-2 [&_td]:border [&_td]:p-2"
        dangerouslySetInnerHTML={{
          __html: hasContent ? description! : placeholder,
        }}
      />

    </div>
  );
};

export default DescriptionDisplay;
