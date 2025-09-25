import { useState, useEffect } from 'react';
import { DollarSign, Eye, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/StatusBadge';
import type { LocalOrder } from '@/types/erpnext';
import { formatCurrency } from '@/utils/formatCurrency';
import { paymentEntryService, type PaymentEntryResponse } from '@/services/paymentEntryService';

interface PaymentListProps {
  order: LocalOrder;
  salesInvoiceId?: string;
}

export function PaymentList({ salesInvoiceId }: PaymentListProps) {
  const [payments, setPayments] = useState<PaymentEntryResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load payment entries when component mounts or salesInvoiceId changes
  useEffect(() => {
    if (salesInvoiceId) {
      loadPayments();
    }
  }, [salesInvoiceId]);

  const loadPayments = async () => {
    if (!salesInvoiceId) return;

    setIsLoading(true);
    setError(null);

    try {
  const paymentEntries = await paymentEntryService.getPaymentEntriesForSalesOrder(salesInvoiceId);
      setPayments(paymentEntries);
    } catch (err: any) {
      setError(err.message || 'Failed to load payment entries');
      console.error('Error loading payments:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusIcon = (docstatus: number) => {
    if (docstatus === 0) {
      return <Clock className="w-4 h-4 text-orange-500" />;
    } else if (docstatus === 1) {
      return <CheckCircle className="w-4 h-4 text-green-500" />;
    } else if (docstatus === 2) {
      return <AlertCircle className="w-4 h-4 text-red-500" />;
    }
    return <Clock className="w-4 h-4 text-gray-500" />;
  };

  const getStatusText = (status: string, docstatus: number) => {
    if (docstatus === 0) return 'Draft';
    if (docstatus === 1) return 'Submitted';
    if (docstatus === 2) return 'Cancelled';
    return status || 'Unknown';
  };



  const handleViewPayment = (paymentId: string) => {
    // Open payment entry in a new tab or modal
    window.open(`/app/payment-entry/${paymentId}`, '_blank');
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2">
            <DollarSign className="w-5 h-5" />
            Payment Entries
          </h3>
        </div>
        <div className="animate-pulse space-y-2">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="h-16 bg-gray-200 rounded"></div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2">
            <DollarSign className="w-5 h-5" />
            Payment Entries
          </h3>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-600 text-sm">{error}</p>
          <Button
            onClick={loadPayments}
            variant="outline"
            size="sm"
            className="mt-2"
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2">
          <DollarSign className="w-5 h-5" />
          Payment Entries ({payments.length})
        </h3>
        {salesInvoiceId && (
          <Button
            onClick={loadPayments}
            variant="outline"
            size="sm"
          >
            Refresh
          </Button>
        )}
      </div>

      {payments.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <DollarSign className="w-12 h-12 mx-auto mb-4 text-gray-300" />
          <p className="text-lg font-medium mb-2">No Payment Entries</p>
          <p className="text-sm">
            {salesInvoiceId 
              ? 'No payment entries have been created for this sales invoice yet.'
              : 'Sales invoice is required to show payment entries.'
            }
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {payments.map((payment) => (
            <div
              key={payment.name}
              className="bg-white border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-start gap-4 flex-1">
                  <div className="flex items-center gap-2">
                    {getStatusIcon(payment.docstatus)}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <h4 className="font-medium text-gray-900 truncate">
                        {payment.name}
                      </h4>
                      <StatusBadge 
                        status={getStatusText(payment.status, payment.docstatus)}
                      />
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-gray-600">
                      <div>
                        <span className="font-medium">Payment Type:</span>
                        <span className="ml-1">{payment.payment_type}</span>
                      </div>
                      <div>
                        <span className="font-medium">Party:</span>
                        <span className="ml-1">{payment.party_name}</span>
                      </div>
                      <div>
                        <span className="font-medium">Date:</span>
                        <span className="ml-1">
                          {new Date(payment.posting_date).toLocaleDateString('vi-VN')}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center gap-6 text-sm">
                        <div>
                          <span className="text-gray-500">Paid Amount:</span>
                          <span className="ml-2 font-medium text-green-600">
                            {formatCurrency(payment.paid_amount)}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-500">Received Amount:</span>
                          <span className="ml-2 font-medium text-blue-600">
                            {formatCurrency(payment.received_amount)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 ml-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleViewPayment(payment.name)}
                  >
                    <Eye className="w-4 h-4 mr-1" />
                    View
                  </Button>
                </div>
              </div>

              {/* References */}
              {payment.references && payment.references.length > 0 && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <h5 className="text-sm font-medium text-gray-700 mb-2">References:</h5>
                  <div className="space-y-1">
                    {payment.references.map((ref, index) => (
                      <div key={index} className="flex items-center justify-between text-xs text-gray-600">
                        <span>{ref.reference_doctype}: {ref.reference_name}</span>
                        <span className="font-medium">
                          {formatCurrency(ref.allocated_amount)} / {formatCurrency(ref.total_amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}