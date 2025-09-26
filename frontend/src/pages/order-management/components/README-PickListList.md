# PickListList Component

Component hiển thị danh sách các Pick List của một đơn hàng sử dụng Frappe React SDK.

## Tính năng

### 🔍 **Data Fetching với Frappe React SDK**
- ✅ Auto-fetch Pick Lists liên quan đến Sales Order
- ✅ Real-time data với caching và SWR
- ✅ Filter theo Sales Order ID trong Pick List Items
- ✅ Tự động refresh khi data thay đổi

### 📊 **Hiển thị thông tin đầy đủ**
- ✅ Pick List ID và status (Draft/Submitted/Delivered)
- ✅ Delivery progress với progress bar
- ✅ Ngày tạo, người tạo
- ✅ Customer và purpose information
- ✅ Delivery percentage

### 🎨 **UI/UX**
- ✅ Status badges với màu sắc tương ứng
- ✅ Loading states và error handling
- ✅ Empty states with helpful messages
- ✅ Responsive design
- ✅ Progress indicators

### 🔗 **Integration**
- ✅ Link trực tiếp đến ERPNext Pick List
- ✅ Refresh button để tải lại data
- ✅ Integration với OrderDetailView

## Cách sử dụng

### 1. Import Component
```tsx
import { PickListList } from '@/pages/order-management/components';
```

### 2. Sử dụng trong JSX
```tsx
<PickListList order={order} />
```

### 3. Props Interface
```tsx
interface PickListListProps {
  order: LocalOrder; // Order object với erpnext_id
}
```

## API Query

### Frappe React SDK Query
```typescript
useFrappeGetDocList<PickListItem>(
  'Pick List',
  {
    fields: [
      'name', 'creation', 'modified', 'owner', 'docstatus',
      'company', 'purpose', 'customer', 'customer_name',
      'status', 'delivery_status', 'per_delivered', 'for_qty'
    ],
    filters: [
      ['Pick List Item', 'sales_order', '=', order.erpnext_id]
    ],
    orderBy: {
      field: 'creation',
      order: 'desc'
    }
  }
)
```

### Filter Logic
- Query `Pick List` doctype
- Filter qua `Pick List Item` child table
- Match `sales_order` field với `order.erpnext_id`
- Sort theo ngày tạo (mới nhất trước)

## Status Mapping

### Draft (docstatus = 0)
- 🟠 Orange badge với Clock icon
- Có thể edit và submit

### Submitted (docstatus = 1)
- 🔵 Blue badge với CheckCircle icon
- Không thể edit, có thể create Delivery Note

### Delivered
- 🟢 Green badge với CheckCircle icon
- Hoàn tất delivery process

### Partially Delivered
- 🔵 Blue badge với Truck icon
- Một phần đã delivered

### Cancelled (docstatus = 2)
- 🔴 Red badge với AlertCircle icon
- Đã hủy bỏ

## Error Handling

### No ERPNext ID
```tsx
if (!order.erpnext_id) {
  return <EmptyState message="Đơn hàng chưa được đồng bộ với ERPNext" />;
}
```

### API Errors
- Display error message
- Retry button
- Fallback UI

### Loading States
- Skeleton loading
- Progressive loading
- Smooth transitions

## Integration với OrderDetailView

```tsx
{/* Pick Lists Section */}
<div className="bg-white rounded-lg border border-gray-200">
  <div className="px-6 py-4">
    <PickListList order={order} />
  </div>
</div>
```

## Environment Variables

Cần cấu hình VITE_ERPNEXT_URL để link đến ERPNext:

```env
VITE_ERPNEXT_URL=http://localhost:8007
```

## Dependencies

- `frappe-react-sdk`: Data fetching và state management
- `lucide-react`: Icons
- Tailwind CSS: Styling

## Performance

- ✅ SWR caching từ Frappe React SDK
- ✅ Conditional fetching (chỉ fetch khi có erpnext_id)
- ✅ Optimized re-renders
- ✅ Lazy loading friendly