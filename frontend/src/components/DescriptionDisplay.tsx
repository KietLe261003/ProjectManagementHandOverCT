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
      <h3 className="text-lg font-semibold text-gray-900 mb-6">
        {label}
      </h3>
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
