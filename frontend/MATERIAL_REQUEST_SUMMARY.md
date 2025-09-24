# Material Request Implementation - Tóm tắt

## Vấn đề đã giải quyết

**Lỗi**: `DocType Purchase Request not found`

**Nguyên nhân**: Trong ERPNext thực tế, doctype được gọi là "Material Request" chứ không phải "Purchase Request".

## Giải pháp đã triển khai

### 1. Tạo Material Request Types mới
- **File**: `src/types/Purchase/MaterialRequest.ts`
- **Nội dung**: Định nghĩa đầy đủ MaterialRequest interface theo ERPNext standard
- **Tính năng**: Bao gồm các trường giống như trong hình (Series, Purpose, Transaction Date, Required By, Items table)

### 2. Tạo Material Request Service
- **File**: `src/services/purchase/materialRequestService.ts`
- **API chính**:
  - `createMaterialRequest()` - Tạo mới
  - `updateMaterialRequest()` - Cập nhật
  - `submitMaterialRequest()` - Submit
  - `cancelMaterialRequest()` - Hủy
  - `createPurchaseOrder()` - Tạo Purchase Order từ Material Request
  - `validateMaterialRequest()` - Validation

### 3. Tạo Material Request Form Component
- **File**: `src/components/MaterialRequestForm.tsx`
- **Tính năng**: Form UI giống như trong hình với các trường:
  - Series (dropdown với MAT-MR-YYYY.-)
  - Purpose/Material Request Type (Purchase, Transfer, etc.)
  - Transaction Date
  - Required By
  - Items table với các cột: No, Item Code, Required By, Quantity, Target Warehouse, UOM

### 4. Cập nhật các service cũ
- **Đã sửa**: `purchaseRequestService.ts` để sử dụng doctype "Material Request" thay vì "Purchase Request"
- **Backward compatibility**: Giữ lại PurchaseRequest interfaces để không break existing code

### 5. Cập nhật exports
- Thêm MaterialRequest exports vào `types/Purchase/index.ts`
- Thêm MaterialRequestService vào `services/index.ts`
- Cập nhật README với documentation đầy đủ

## Cách sử dụng

### Tạo Material Request mới:

```typescript
import { MaterialRequestService } from '@/services/purchase';

const newRequest = await MaterialRequestService.createMaterialRequest({
  naming_series: 'MAT-MR-YYYY.-',
  material_request_type: 'Purchase',
  transaction_date: '2024-09-24',
  company: 'Your Company',
  items: [
    {
      item_code: 'ITEM001',
      item_name: 'Product Name',
      qty: 10,
      uom: 'Nos',
      warehouse: 'Main Store',
      required_by: '2024-09-30'
    }
  ]
});
```

### Sử dụng Form Component:

```typescript
import MaterialRequestForm from '@/components/MaterialRequestForm';

// Trong component
<MaterialRequestForm 
  onSave={(request) => console.log('Saved:', request)}
  onCancel={() => router.back()}
/>
```

### Lấy danh sách Material Requests:

```typescript
import { useMaterialRequests } from '@/services/purchase';

const { data: requests } = useMaterialRequests([
  ['material_request_type', '=', 'Purchase'],
  ['status', '!=', 'Cancelled']
]);
```

## Doctype mapping

| Old (Incorrect) | New (Correct) | Status |
|----------------|---------------|---------|
| Purchase Request | Material Request | ✅ Fixed |
| Purchase Order | Purchase Order | ✅ Already correct |
| Purchase Receipt | Purchase Receipt | ✅ Already correct |
| Purchase Invoice | Purchase Invoice | ✅ Already correct |

## Files được tạo mới

1. `src/types/Purchase/MaterialRequest.ts` - Type definitions
2. `src/services/purchase/materialRequestService.ts` - Service layer
3. `src/components/MaterialRequestForm.tsx` - React form component

## Files được cập nhật

1. `src/types/Purchase/index.ts` - Added MaterialRequest exports
2. `src/services/index.ts` - Added MaterialRequestService export
3. `src/services/purchase/index.ts` - Added MaterialRequest hooks
4. `src/services/purchase/purchaseRequestService.ts` - Fixed doctype references
5. `src/services/purchase/README.md` - Updated documentation

## Lưu ý quan trọng

- **Backward compatibility**: Code cũ sử dụng PurchaseRequest vẫn hoạt động nhưng nên migrate sang MaterialRequest
- **ERPNext standard**: MaterialRequest là doctype chính thức trong ERPNext
- **Validation**: Đã implement validation đầy đủ theo business rules
- **Workflow**: Support đầy đủ workflow states (Draft → Submitted → Cancelled/Stopped)

## Next Steps

1. Migrate existing Purchase Request pages để sử dụng MaterialRequest
2. Tạo Material Request List page
3. Tạo Material Request Detail page
4. Implement các workflow actions (Submit, Cancel, etc.)
5. Tích hợp với Purchase Order creation flow