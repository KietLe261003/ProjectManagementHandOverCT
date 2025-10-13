import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, Save, Send } from 'lucide-react';
import { usePurchaseRequest, useCreatePurchaseRequest, useUpdatePurchaseRequest } from '@/services/purchase/purchaseRequestService';
import type { PurchaseRequestFormData } from '@/types/Purchase';
import { Card } from '@/components/Card';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import ErrorLoading from '@/components/ErrorLoading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

export const PurchaseRequestFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = id && id !== 'new';
  const [isLoading, setIsLoading] = useState(false);

  const { data: purchaseRequest, error, isLoading: fetchLoading } = usePurchaseRequest(id || '');
  const createDoc = useCreatePurchaseRequest();
  const updateDoc = useUpdatePurchaseRequest();

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
    reset
  } = useForm<PurchaseRequestFormData>({
    defaultValues: {
      company: 'Your Company', // Default company
      status: 'Draft',
      qty: 1,
      required_date: new Date().toISOString().split('T')[0]
    }
  });

  // Load data for editing
  useEffect(() => {
    if (isEditing && purchaseRequest) {
      reset({
        title: purchaseRequest.title,
        item_code: purchaseRequest.item_code,
        item_name: purchaseRequest.item_name,
        description: purchaseRequest.description,
        qty: purchaseRequest.qty,
        rate: purchaseRequest.rate,
        amount: purchaseRequest.amount,
        required_date: purchaseRequest.required_date,
        requested_by: purchaseRequest.requested_by,
        department: purchaseRequest.department,
        company: purchaseRequest.company,
        status: purchaseRequest.status
      });
    }
  }, [isEditing, purchaseRequest, reset]);

  // Calculate amount when qty or rate changes
  const qty = watch('qty');
  const rate = watch('rate');
  
  useEffect(() => {
    if (qty && rate) {
      setValue('amount', qty * rate);
    }
  }, [qty, rate, setValue]);

  const onSubmit = async (data: PurchaseRequestFormData) => {
    setIsLoading(true);
    try {
      if (isEditing) {
        await updateDoc.updateDoc('Purchase Request', id, data);
        toast.success('Purchase Request updated successfully');
      } else {
        await createDoc.createDoc('Purchase Request', data);
        toast.success('Purchase Request created successfully');
      }
      navigate('/purchase/requests');
    } catch (error) {
      toast.error(isEditing ? 'Failed to update Purchase Request' : 'Failed to create Purchase Request');
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmitAndSend = async (data: PurchaseRequestFormData) => {
    setIsLoading(true);
    try {
      if (isEditing) {
        await updateDoc.updateDoc('Purchase Request', id, { ...data, status: 'Pending' });
      } else {
        await createDoc.createDoc('Purchase Request', { ...data, status: 'Pending' });
      }
      toast.success('Purchase Request submitted for approval');
      navigate('/purchase/requests');
    } catch (error) {
      toast.error('Failed to submit Purchase Request');
    } finally {
      setIsLoading(false);
    }
  };

  if (fetchLoading) return <LoadingSpinner />;
  if (error && isEditing) return <ErrorLoading error={new Error(error.message || 'Failed to load Purchase Request')} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="outline"
          onClick={() => navigate('/purchase/requests')}
          className="flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại
        </Button>
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            {isEditing ? 'Chỉnh sửa Yêu cầu Mua hàng' : 'Tạo Yêu cầu Mua hàng mới'}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {isEditing ? 'Cập nhật thông tin yêu cầu mua hàng' : 'Điền thông tin để tạo yêu cầu mua hàng mới'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Basic Information */}
        <Card className="p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Thông tin cơ bản</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="title" className="text-sm font-medium">
                Tiêu đề <span className="text-red-500">*</span>
              </Label>
              <Input
                id="title"
                {...register('title', { required: 'Tiêu đề là bắt buộc' })}
                placeholder="Nhập tiêu đề yêu cầu"
                className={errors.title ? 'border-red-300' : ''}
              />
              {errors.title && (
                <p className="text-sm text-red-600">{errors.title.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="requested_by" className="text-sm font-medium">
                Người yêu cầu <span className="text-red-500">*</span>
              </Label>
              <Input
                id="requested_by"
                {...register('requested_by', { required: 'Người yêu cầu là bắt buộc' })}
                placeholder="Nhập tên người yêu cầu"
                className={errors.requested_by ? 'border-red-300' : ''}
              />
              {errors.requested_by && (
                <p className="text-sm text-red-600">{errors.requested_by.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="department" className="text-sm font-medium">
                Bộ phận
              </Label>
              <Input
                id="department"
                {...register('department')}
                placeholder="Nhập tên bộ phận"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="company" className="text-sm font-medium">
                Công ty <span className="text-red-500">*</span>
              </Label>
              <Input
                id="company"
                {...register('company', { required: 'Công ty là bắt buộc' })}
                placeholder="Nhập tên công ty"
                className={errors.company ? 'border-red-300' : ''}
              />
              {errors.company && (
                <p className="text-sm text-red-600">{errors.company.message}</p>
              )}
            </div>
          </div>
        </Card>

        {/* Item Information */}
        <Card className="p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Thông tin mặt hàng</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="item_code" className="text-sm font-medium">
                Mã mặt hàng
              </Label>
              <Input
                id="item_code"
                {...register('item_code')}
                placeholder="Nhập mã mặt hàng"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="item_name" className="text-sm font-medium">
                Tên mặt hàng <span className="text-red-500">*</span>
              </Label>
              <Input
                id="item_name"
                {...register('item_name', { required: 'Tên mặt hàng là bắt buộc' })}
                placeholder="Nhập tên mặt hàng"
                className={errors.item_name ? 'border-red-300' : ''}
              />
              {errors.item_name && (
                <p className="text-sm text-red-600">{errors.item_name.message}</p>
              )}
            </div>

            <div className="md:col-span-2 space-y-2">
              <Label htmlFor="description" className="text-sm font-medium">
                Mô tả
              </Label>
              <textarea
                id="description"
                {...register('description')}
                placeholder="Nhập mô tả chi tiết mặt hàng"
                rows={3}
                className="flex min-h-[80px] w-full rounded-md border border-gray-300 bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 focus:border-blue-500 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="qty" className="text-sm font-medium">
                Số lượng <span className="text-red-500">*</span>
              </Label>
              <Input
                id="qty"
                type="number"
                min="1"
                step="1"
                {...register('qty', { 
                  required: 'Số lượng là bắt buộc',
                  min: { value: 1, message: 'Số lượng phải lớn hơn 0' }
                })}
                placeholder="Nhập số lượng"
                className={errors.qty ? 'border-red-300' : ''}
              />
              {errors.qty && (
                <p className="text-sm text-red-600">{errors.qty.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="rate" className="text-sm font-medium">
                Đơn giá (VND)
              </Label>
              <Input
                id="rate"
                type="number"
                min="0"
                step="0.01"
                {...register('rate', { 
                  min: { value: 0, message: 'Đơn giá không được âm' }
                })}
                placeholder="Nhập đơn giá"
                className={errors.rate ? 'border-red-300' : ''}
              />
              {errors.rate && (
                <p className="text-sm text-red-600">{errors.rate.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount" className="text-sm font-medium">
                Thành tiền (VND)
              </Label>
              <Input
                id="amount"
                type="number"
                {...register('amount')}
                placeholder="Tự động tính"
                readOnly
                className="bg-gray-50"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="required_date" className="text-sm font-medium">
                Ngày cần hàng <span className="text-red-500">*</span>
              </Label>
              <Input
                id="required_date"
                type="date"
                {...register('required_date', { required: 'Ngày cần hàng là bắt buộc' })}
                className={errors.required_date ? 'border-red-300' : ''}
              />
              {errors.required_date && (
                <p className="text-sm text-red-600">{errors.required_date.message}</p>
              )}
            </div>
          </div>
        </Card>

        {/* Action Buttons */}
        <div className="flex justify-end gap-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/purchase/requests')}
          >
            Hủy
          </Button>
          
          <Button
            type="submit"
            disabled={isLoading}
            className="bg-gray-600 hover:bg-gray-700"
          >
            {isLoading ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            {isEditing ? 'Cập nhật' : 'Lưu nháp'}
          </Button>

          <Button
            type="button"
            onClick={handleSubmit(onSubmitAndSend)}
            disabled={isLoading}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {isLoading ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2" />
            ) : (
              <Send className="h-4 w-4 mr-2" />
            )}
            {isEditing ? 'Cập nhật & Gửi duyệt' : 'Lưu & Gửi duyệt'}
          </Button>
        </div>
      </form>
    </div>
  );
};