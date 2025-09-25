import React, { useState, useEffect } from 'react';
import { X, Calendar, DollarSign, FileText, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { LocalOrder } from '@/types/erpnext';
import { formatCurrency } from '@/utils/formatCurrency';
import { paymentEntryService, type PaymentEntryData as ERPPaymentEntryData, type PaymentReference } from '@/services/paymentEntryService';

interface PaymentFormProps {
  order: LocalOrder;
  onClose: () => void;
  onSave: (paymentEntry: any) => void;
}

interface PaymentData {
  series: string;
  posting_date: string;
  payment_type: 'Receive' | 'Pay';
  party_type: 'Customer';
  party: string;
  party_name: string;
  company: string;
  mode_of_payment: string;
  paid_amount: number;
  received_amount: number;
  source_exchange_rate: number;
  target_exchange_rate: number;
  paid_from: string;
  paid_to: string;
  paid_from_account_currency: string;
  paid_to_account_currency: string;
  references: PaymentReference[];
  cheque_no: string;
  cheque_date: string;
  reference_no: string;
  reference_date: string;
  user_remark: string;
}

export function PaymentForm({ order, onClose, onSave }: PaymentFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [modesOfPayment] = useState<string[]>([
    'Cash', 'Bank Draft', 'Credit Card', 'Cheque', 'Wire Transfer'
  ]);
  
  const [paymentData, setPaymentData] = useState<PaymentData>({
    series: 'ACC-PAY-YYYY-',
    posting_date: new Date().toISOString().split('T')[0],
    payment_type: 'Receive',
    party_type: 'Customer',
    party: order.customer,
    party_name: order.customer_name,
    company: order.company,
    mode_of_payment: 'Cash',
    paid_amount: order.grand_total,
    received_amount: order.grand_total,
    source_exchange_rate: 1,
    target_exchange_rate: 1,
    paid_from: '', // Customer Account
    paid_to: '', // Company Bank Account
    paid_from_account_currency: 'VND',
    paid_to_account_currency: 'VND',
    references: order.erpnext_id ? [{
      reference_doctype: 'Sales Order',
      reference_name: order.erpnext_id,
      total_amount: order.grand_total,
      outstanding_amount: order.grand_total,
      allocated_amount: order.grand_total
    }] : [],
    cheque_no: '',
    cheque_date: '',
    reference_no: '',
    reference_date: '',
    user_remark: ''
  });

  // Load modes of payment on component mount
  useEffect(() => {
    const loadModesOfPayment = async () => {
      try {
        // For now, use default modes until we implement the API call
        // const modes = await paymentEntryService.getModesOfPayment();
        // if (modes && modes.length > 0) {
        //   setModesOfPayment(modes.map((mode: any) => mode.mode_of_payment));
        // }
      } catch (error) {
        console.warn('Failed to load modes of payment:', error);
        // Keep default modes
      }
    };

    loadModesOfPayment();
  }, []);

  const handleReferenceChange = (index: number, field: keyof PaymentReference, value: any) => {
    const updatedReferences = [...paymentData.references];
    updatedReferences[index] = {
      ...updatedReferences[index],
      [field]: value
    };

    // Update total paid/received amounts based on allocated amounts
    const totalAllocated = updatedReferences.reduce((sum, ref) => sum + ref.allocated_amount, 0);

    setPaymentData(prev => ({
      ...prev,
      references: updatedReferences,
      paid_amount: totalAllocated,
      received_amount: totalAllocated
    }));
  };

  const addReference = () => {
    const newRef: PaymentReference = {
      reference_doctype: 'Sales Order',
      reference_name: '',
      total_amount: 0,
      outstanding_amount: 0,
      allocated_amount: 0
    };
    setPaymentData(prev => ({
      ...prev,
      references: [...prev.references, newRef]
    }));
  };

  const removeReference = (index: number) => {
    const updatedReferences = paymentData.references.filter((_, i) => i !== index);
    const totalAllocated = updatedReferences.reduce((sum, ref) => sum + ref.allocated_amount, 0);

    setPaymentData(prev => ({
      ...prev,
      references: updatedReferences,
      paid_amount: totalAllocated,
      received_amount: totalAllocated
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const paymentEntryData: ERPPaymentEntryData = {
        naming_series: paymentData.series,
        payment_type: paymentData.payment_type,
        party_type: paymentData.party_type,
        party: paymentData.party,
        party_name: paymentData.party_name,
        company: paymentData.company,
        posting_date: paymentData.posting_date,
        paid_amount: paymentData.paid_amount,
        received_amount: paymentData.received_amount,
        target_exchange_rate: paymentData.target_exchange_rate,
        paid_from: paymentData.paid_from,
        paid_to: paymentData.paid_to,
        reference_no: paymentData.reference_no,
        reference_date: paymentData.reference_date,
        references: paymentData.references
      };

      console.log('Creating Payment Entry with data:', paymentEntryData);

      let result;
      
      // Always create from Sales Order
  if (!order.erpnext_id) throw new Error('Order chưa có ERPNext ID');
  result = await paymentEntryService.createFromSalesOrder(order.erpnext_id, paymentEntryData);
      if (result && result.name) {
        try {
          result = await paymentEntryService.submitPaymentEntry(result.name);
          console.log('Payment Entry submitted successfully:', result);
        } catch (submitError) {
          console.warn('Failed to submit, but document was saved as draft:', submitError);
        }
      }

      console.log('Final Payment Entry result:', result);
      
      onSave(result);
      alert('Payment Entry đã được tạo thành công!');
      onClose();
    } catch (error: any) {
      console.error('Error creating Payment Entry:', error);
      alert(`Có lỗi xảy ra khi tạo Payment Entry: ${error.message || error}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <DollarSign className="w-6 h-6 text-green-600" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                New Payment Entry For Order {order.erpnext_id}
              </h2>
              <p className="text-sm text-orange-600">
                Not Saved
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              onClick={onClose}
              variant="outline"
            >
              <X className="w-4 h-4 mr-2" />
              Close
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={isLoading}
              className="bg-green-600 hover:bg-green-700"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
                  Creating...
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4 mr-2" />
                  Create Payment Entry
                </>
              )}
            </Button>
          </div>
        </div>

        <form className="p-6 space-y-6">
          {/* Type of Payment */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">Type of Payment</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label htmlFor="series">Series *</Label>
                <select
                  id="series"
                  value={paymentData.series}
                  onChange={(e) => setPaymentData(prev => ({ ...prev, series: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="ACC-PAY-YYYY-">ACC-PAY-YYYY-</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="posting_date">Posting Date *</Label>
                <div className="relative">
                  <Input
                    id="posting_date"
                    type="date"
                    value={paymentData.posting_date}
                    onChange={(e) => setPaymentData(prev => ({ ...prev, posting_date: e.target.value }))}
                    className="pr-10"
                  />
                  <Calendar className="absolute right-3 top-2.5 h-4 w-4 text-gray-400" />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="payment_type">Payment Type *</Label>
                <select
                  id="payment_type"
                  value={paymentData.payment_type}
                  onChange={(e) => setPaymentData(prev => ({ ...prev, payment_type: e.target.value as 'Receive' | 'Pay' }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="Receive">Receive</option>
                  <option value="Pay">Pay</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="mode_of_payment">Mode of Payment</Label>
              <select
                id="mode_of_payment"
                value={paymentData.mode_of_payment}
                onChange={(e) => setPaymentData(prev => ({ ...prev, mode_of_payment: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
              >
                {modesOfPayment.map(mode => (
                  <option key={mode} value={mode}>{mode}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Payment From / To */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">Payment From / To</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="party_type">Party Type</Label>
                  <Input
                    id="party_type"
                    value={paymentData.party_type}
                    disabled
                    className="bg-gray-50"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="party">Party</Label>
                  <Input
                    id="party"
                    value={paymentData.party}
                    disabled
                    className="bg-gray-50"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="party_name">Party Name</Label>
                  <Input
                    id="party_name"
                    value={paymentData.party_name}
                    disabled
                    className="bg-gray-50"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="company_bank_account">Company Bank Account</Label>
                  <Input
                    id="company_bank_account"
                    value={paymentData.paid_to}
                    onChange={(e) => setPaymentData(prev => ({ ...prev, paid_to: e.target.value }))}
                    placeholder="Select bank account"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="party_bank_account">Party Bank Account</Label>
                  <Input
                    id="party_bank_account"
                    value={paymentData.paid_from}
                    onChange={(e) => setPaymentData(prev => ({ ...prev, paid_from: e.target.value }))}
                    placeholder="Select party account"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="contact">Contact</Label>
                  <Input
                    id="contact"
                    placeholder="Contact information"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Amount */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">Amount</h3>
            <div className="space-y-2">
              <Label htmlFor="paid_amount">Paid Amount (VND) *</Label>
              <Input
                id="paid_amount"
                type="number"
                value={paymentData.paid_amount}
                onChange={(e) => setPaymentData(prev => ({ 
                  ...prev, 
                  paid_amount: parseFloat(e.target.value) || 0,
                  received_amount: parseFloat(e.target.value) || 0
                }))}
                className="text-right font-medium text-lg"
              />
            </div>
          </div>

          {/* References */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900">References</h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addReference}
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Reference
              </Button>
            </div>

            {paymentData.references.length > 0 && (
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Type
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Name
                        </th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Total Amount
                        </th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Outstanding
                        </th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Allocated
                        </th>
                        <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {paymentData.references.map((ref, index) => (
                        <tr key={index}>
                          <td className="px-3 py-2 text-sm">
                            {ref.reference_doctype}
                          </td>
                          <td className="px-3 py-2 text-sm">
                            <Input
                              value={ref.reference_name}
                              onChange={(e) => handleReferenceChange(index, 'reference_name', e.target.value)}
                              className="text-sm"
                              placeholder="Order name"
                            />
                          </td>
                          <td className="px-3 py-2 text-right text-sm">
                            {formatCurrency(ref.total_amount)}
                          </td>
                          <td className="px-3 py-2 text-right text-sm">
                            {formatCurrency(ref.outstanding_amount)}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Input
                              type="number"
                              value={ref.allocated_amount}
                              onChange={(e) => handleReferenceChange(index, 'allocated_amount', parseFloat(e.target.value) || 0)}
                              className="text-sm text-right w-32"
                            />
                          </td>
                          <td className="px-3 py-2 text-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeReference(index)}
                              className="text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Transaction ID */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">Transaction ID</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="cheque_no">Cheque/Reference No *</Label>
                <Input
                  id="cheque_no"
                  value={paymentData.cheque_no}
                  onChange={(e) => setPaymentData(prev => ({ ...prev, cheque_no: e.target.value }))}
                  placeholder="Enter reference number"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="cheque_date">Cheque/Reference Date *</Label>
                <Input
                  id="cheque_date"
                  type="date"
                  value={paymentData.cheque_date}
                  onChange={(e) => setPaymentData(prev => ({ ...prev, cheque_date: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="user_remark">User Remark</Label>
              <textarea
                id="user_remark"
                value={paymentData.user_remark}
                onChange={(e) => setPaymentData(prev => ({ ...prev, user_remark: e.target.value }))}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="Enter payment remarks"
              />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}