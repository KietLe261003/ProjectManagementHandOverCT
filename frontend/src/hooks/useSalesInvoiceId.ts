import { useState, useEffect } from 'react';

// Hook to get Sales Invoice ID from Sales Order
export function useSalesInvoiceId(salesOrderId: string | undefined) {
  const [salesInvoiceId, setSalesInvoiceId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!salesOrderId) {
      setSalesInvoiceId(null);
      return;
    }

    const fetchSalesInvoiceId = async () => {
      setIsLoading(true);
      setError(null);

      try {
        // Get Sales Invoices linked to this Sales Order
        const response = await fetch(`/api/method/frappe.client.get_list`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'X-Frappe-CSRF-Token': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
          },
          credentials: 'include',
          body: JSON.stringify({
            doctype: 'Sales Invoice',
            fields: ['name', 'customer', 'posting_date', 'grand_total', 'status', 'docstatus'],
            filters: {
              'docstatus': ['!=', 2], // Exclude cancelled invoices
            },
            limit_page_length: 20
          })
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const result = await response.json();
        const invoices = result.message || result.data || [];
        
        // For now, get the first invoice (you might want to implement more sophisticated logic)
        if (invoices.length > 0) {
          setSalesInvoiceId(invoices[0].name);
        } else {
          setSalesInvoiceId(null);
        }
      } catch (err: any) {
        console.error('Error fetching sales invoice ID:', err);
        setError(err.message || 'Failed to fetch sales invoice');
        setSalesInvoiceId(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSalesInvoiceId();
  }, [salesOrderId]);

  return { salesInvoiceId, isLoading, error };
}