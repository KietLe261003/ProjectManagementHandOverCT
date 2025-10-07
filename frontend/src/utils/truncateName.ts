// Utility function to truncate project name
export const truncateName = (name: string, maxLength: number = 20) => {
  if (!name) return "";
  if (name.length <= maxLength) return name;
  return name.substring(0, maxLength) + "...";
};