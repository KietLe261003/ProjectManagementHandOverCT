# Purchase Order Management - API Documentation

Tài liệu này mô tả cách sử dụng các API để quản lý Đơn đặt hàng (Purchase Order) theo đúng quy trình được mô tả trong newmodule.md.

## Doctypes được sử dụng

### Chính
- **Purchase Order**: Đơn đặt hàng chính
- **Purchase Receipt**: Phiếu nhập kho
- **Purchase Invoice**: Hóa đơn mua hàng

### Liên quan
- **Supplier Quotation**: Yêu cầu báo giá từ nhà cung cấp
- **Material Request**: Yêu cầu vật tư (ERPNext standard)
- **Purchase Request**: Yêu cầu mua hàng (Legacy, use Material Request instead)

## API Services

### 1. MaterialRequestService

#### Tạo mới Material Request

```typescript
import { MaterialRequestService } from '@/services/purchase';

// Tạo Material Request mới
const newRequest = await MaterialRequestService.createMaterialRequest({
  naming_series: 'MAT-MR-YYYY.-',
  material_request_type: 'Purchase',
  transaction_date: '2024-01-15',
  required_by: 'John Doe',
  company: 'Công ty XYZ',
  items: [
    {
      item_code: 'ITEM-001',
      item_name: 'Sản phẩm A',
      qty: 10,
      uom: 'Cái',
      warehouse: 'Main Store',
      required_by: '2024-01-20'
    }
  ]
});

// Submit Material Request
await MaterialRequestService.submitMaterialRequest('MAT-MR-2024-00001');

// Tạo Purchase Order từ Material Request
const result = await MaterialRequestService.createPurchaseOrder('MAT-MR-2024-00001');
```

#### Sử dụng hooks

```typescript
import { useMaterialRequests, useMaterialRequest } from '@/services/purchase';

// Lấy danh sách Material Requests
const { data: requests } = useMaterialRequests([
  ['material_request_type', '=', 'Purchase'],
  ['status', '!=', 'Cancelled']
]);

// Lấy chi tiết Material Request
const { data: request } = useMaterialRequest('MAT-MR-2024-00001');
```

### 2. PurchaseOrderService

#### Tạo mới Purchase Order

```typescript
import { PurchaseOrderService } from '@/services/purchase';

// Tạo thủ công
const newOrder = await PurchaseOrderService.createPurchaseOrder({
  supplier: 'SUP-001',
  supplier_name: 'Nhà cung cấp ABC',
  transaction_date: '2024-01-15',
  company: 'Công ty XYZ',
  currency: 'VND',
  items: [
    {
      item_code: 'ITEM-001',
      item_name: 'Sản phẩm A',
      qty: 10,
      rate: 100000,
      amount: 1000000,
      uom: 'Cái'
    }
  ],
  status: 'Draft',
  total_qty: 10,
  total: 1000000,
  grand_total: 1000000
});

// Tạo từ Supplier Quotation đã duyệt
const result = await PurchaseOrderService.createFromSupplierQuotation('SQ-001');
if (result.success) {
  console.log('Purchase Order đã được tạo:', result.doc);
}
```

#### Quản lý trạng thái

```typescript
// Submit đơn hàng
await PurchaseOrderService.submitPurchaseOrder('PO-001');

// Hủy đơn hàng
await PurchaseOrderService.cancelPurchaseOrder('PO-001');

// Tạo bản sao
await PurchaseOrderService.duplicatePurchaseOrder('PO-001');
```

#### Tạo tài liệu liên quan

```typescript
// Tạo Purchase Receipt
const receiptResult = await PurchaseOrderService.createPurchaseReceipt('PO-001', [
  { item_code: 'ITEM-001', received_qty: 8, warehouse: 'WH-001' },
  { item_code: 'ITEM-002', received_qty: 5, warehouse: 'WH-001' }
]);

// Tạo Purchase Invoice
const invoiceResult = await PurchaseOrderService.createPurchaseInvoice('PO-001', [
  { item_code: 'ITEM-001', qty: 8 },
  { item_code: 'ITEM-002', qty: 5 }
]);
```

### 2. Hooks để lấy dữ liệu

```typescript
import { usePurchaseOrders, usePurchaseOrder } from '@/services/purchase';

// Lấy danh sách Purchase Orders
const { data: orders, error, mutate } = usePurchaseOrders([
  ['status', '!=', 'Cancelled'],
  ['company', '=', 'Công ty XYZ']
]);

// Lấy chi tiết một Purchase Order
const { data: order } = usePurchaseOrder('PO-001');
```

### 3. Purchase Receipt Service

```typescript
import { PurchaseReceiptService } from '@/services/purchase';

// Submit Purchase Receipt
await PurchaseReceiptService.submitPurchaseReceipt('PR-001');

// Lấy Purchase Orders liên quan
const relatedPOs = await PurchaseReceiptService.getRelatedPurchaseOrders('PR-001');
```

### 4. Purchase Invoice Service

```typescript
import { PurchaseInvoiceService } from '@/services/purchase';

// Thanh toán hóa đơn
await PurchaseInvoiceService.makePayment('PI-001', 500000, '2024-01-20');

// Lấy hóa đơn quá hạn
const { data: overdueInvoices } = PurchaseInvoiceService.getOverdueInvoices('Công ty XYZ');
```

## Quy trình làm việc

### 1. Tạo Purchase Order từ Supplier Quotation

```typescript
// 1. Lấy danh sách Supplier Quotation đã duyệt
const approvedQuotations = useFrappeGetDocList('Supplier Quotation', {
  filters: [['status', '=', 'Submitted']],
  fields: ['name', 'supplier', 'grand_total']
});

// 2. Chuyển đổi thành Purchase Order
const result = await PurchaseOrderService.createFromSupplierQuotation('SQ-001');

// 3. Submit Purchase Order nếu cần
if (result.success && result.doc) {
  await PurchaseOrderService.submitPurchaseOrder(result.doc.name);
}
```

### 2. Quy trình nhận hàng và lập hóa đơn

```typescript
// 1. Tạo Purchase Receipt khi nhận hàng
const receiptResult = await PurchaseOrderService.createPurchaseReceipt('PO-001', [
  { item_code: 'ITEM-001', received_qty: 10, warehouse: 'Main Store' }
]);

// 2. Submit Purchase Receipt
if (receiptResult.success) {
  await PurchaseReceiptService.submitPurchaseReceipt(receiptResult.doc.name);
}

// 3. Tạo Purchase Invoice
const invoiceResult = await PurchaseOrderService.createPurchaseInvoice('PO-001', [
  { item_code: 'ITEM-001', qty: 10 }
]);

// 4. Submit và thanh toán hóa đơn
if (invoiceResult.success) {
  await PurchaseInvoiceService.submitPurchaseInvoice(invoiceResult.doc.name);
  await PurchaseInvoiceService.makePayment(invoiceResult.doc.name, 1000000);
}
```

## Utilities

### Validation và UI Helpers

```typescript
import { PurchaseWorkflowUtils } from '@/services/purchase';

// Validate Purchase Order trước khi submit
const validation = PurchaseWorkflowUtils.validatePurchaseOrder(orderData);
if (!validation.isValid) {
  console.log('Lỗi:', validation.errors);
}

// Tính toán tổng tiền
const totals = PurchaseWorkflowUtils.calculateTotals(items);

// Format tiền tệ
const formattedAmount = PurchaseWorkflowUtils.formatCurrency(1000000, 'VND');

// Màu sắc trạng thái cho UI
const statusColor = PurchaseWorkflowUtils.getStatusColor('To Receive and Bill');
const statusText = PurchaseWorkflowUtils.getStatusBadgeText('To Receive and Bill');

// Kiểm tra quyền thực hiện hành động
const canEdit = PurchaseWorkflowUtils.canPerformAction('edit', 'Draft', 'Purchase Manager');
```

## Trạng thái Purchase Order

- **Draft**: Bản nháp - có thể chỉnh sửa
- **To Receive and Bill**: Chờ nhận hàng và lập hóa đơn
- **To Receive**: Chờ nhận hàng (đã có hóa đơn)
- **To Bill**: Chờ lập hóa đơn (đã nhận hàng)
- **Completed**: Hoàn thành
- **Cancelled**: Đã hủy

## Lưu ý quan trọng

1. **Doctype chính xác**: Luôn sử dụng đúng tên doctype: `'Purchase Order'`, `'Purchase Receipt'`, `'Purchase Invoice'`

2. **Trạng thái tự động**: Trạng thái Purchase Order sẽ được tự động cập nhật khi tạo Purchase Receipt hoặc Purchase Invoice

3. **Validation**: Luôn validate dữ liệu trước khi tạo/cập nhật documents

4. **Error handling**: Tất cả API đều trả về `WorkflowActionResult` với `success` và `message`

5. **Permissions**: Kiểm tra quyền người dùng trước khi thực hiện các hành động quan trọng

6. **Liên kết tự động**: Khi tạo Purchase Receipt/Invoice từ Purchase Order, các liên kết sẽ được tự động thiết lập