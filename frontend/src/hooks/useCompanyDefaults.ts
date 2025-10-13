
import { useCompanies } from '../hooks/useOrderManagement';

interface CompanyDefaults {
  defaultCompany?: string;
  isLoading: boolean;
  error?: any;
}

export function useCompanyDefaults(): CompanyDefaults {
  const { companies, isLoading, error } = useCompanies();

  const defaultCompany = companies && companies.length > 0 ? companies[0].name : undefined;

  return {
    defaultCompany,
    isLoading,
    error
  };
}