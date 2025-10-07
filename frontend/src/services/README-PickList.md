# Pick List API Integration

This document explains how to integrate with ERPNext Pick List API for warehouse management.

## Configuration

### Development Mode
Create a `.env.local` file in the frontend directory:

```env
VITE_ERPNEXT_URL=http://localhost:8007
```

### Production Mode
Leave `VITE_ERPNEXT_URL` empty or unset to use the current domain.

## API Methods

### 1. Create Pick List from Sales Order
```typescript
import { pickListService } from '@/services/pickListService';

// Using direct method (recommended - matches curl command exactly)
const pickList = await pickListService.createFromSalesOrderDirect('SAL-ORD-2024-00001');

// Using legacy method (for backward compatibility)
const pickList = await pickListService.createFromSalesOrderFetch('SAL-ORD-2024-00001');
```

### 2. Submit Pick List
```typescript
await pickListService.submitPickList(pickListData);
```

### 3. Get Pick List
```typescript
const pickList = await pickListService.getPickList('PICK-00001');
```

### 4. Update Pick List
```typescript
await pickListService.updatePickList('PICK-00001', updateData);
```

## ERPNext API Endpoints Used

1. **Create from Sales Order**: `/api/method/frappe.model.mapper.make_mapped_doc`
   - Method: `erpnext.selling.doctype.sales_order.sales_order.create_pick_list`
   - Form data: `source_name`, `args`, `selected_children`

2. **CRUD Operations**: `/api/resource/Pick List`
   - GET, POST, PUT methods for standard resource operations

## Authentication

All API calls use `credentials: 'include'` to send authentication cookies with requests.

## Error Handling

- HTTP errors are caught and re-thrown with meaningful messages
- API response format is validated
- Debug logging is available in development mode

## Components Using This Service

- `PickListForm`: Main form for creating and editing Pick Lists
- `OrderDetailView`: Quick create menu for confirmed orders

## Data Flow

1. User selects "Create Pick List" from Order Detail View
2. PickListForm calls `createFromSalesOrderDirect()` with Sales Order ID
3. ERPNext returns Pick List draft with items and inventory data
4. User reviews and modifies quantities if needed
5. Form calls `submitPickList()` to save to ERPNext
6. Pick List is created and ready for warehouse operations