import { useFrappeGetDocList, useFrappeGetDoc, useFrappeCreateDoc, useFrappeUpdateDoc, useFrappeDeleteDoc } from 'frappe-react-sdk';
import { useMemo } from 'react';
import type { SalesOrder, Customer, Item, SalesTaxesandChargesTemplate, LocalOrder } from '../types/erpnext';
import { OrderService, CustomerService, ItemService, TaxTemplateService } from '../services/orderService';

// Hook to fetch sales orders with filtering and pagination
export function useOrders(filters?: any[], searchTerm?: string, limit = 20) {
  const { data, error, isLoading, mutate } = useFrappeGetDocList<SalesOrder>(
    OrderService.doctype,
    {
      fields: [
        'name', 'customer', 'customer_name', 'company', 'transaction_date', 
        'delivery_date', 'status', 'total_qty', 'total', 'grand_total', 
        'currency', 'docstatus', 'creation', 'modified'
      ],
      filters: filters || [],
      limit,
      orderBy: {
        field: 'creation',
        order: 'desc'
      },
      asDict: true
    }
  );

  // Transform ERPNext data to local format
  const orders = useMemo(() => {
    if (!data) return [];
    return data.map(order => OrderService.transformFromERPNext(order));
  }, [data]);

  // Filter by search term locally if provided
  const filteredOrders = useMemo(() => {
    if (!searchTerm) return orders;
    const term = searchTerm.toLowerCase();
    return orders.filter(order => 
      order.customer_name.toLowerCase().includes(term) ||
      order.id?.toLowerCase().includes(term) ||
      order.status.toLowerCase().includes(term)
    );
  }, [orders, searchTerm]);

  return {
    orders: filteredOrders,
    isLoading,
    error,
    mutate
  };
}

// Hook to fetch single order by ID
export function useOrder(orderId?: string) {
  const { data, error, isLoading, mutate } = useFrappeGetDoc<SalesOrder>(
    OrderService.doctype,
    orderId,
    orderId ? {
      fields: ['*']
    } : undefined
  );

  const order = useMemo(() => {
    if (!data) return null;
    return OrderService.transformFromERPNext(data);
  }, [data]);

  return {
    order,
    isLoading,
    error,
    mutate
  };
}

// Hook to create new order
export function useCreateOrder() {
  const { createDoc, loading, error } = useFrappeCreateDoc();

  const createOrder = async (localOrder: LocalOrder) => {
    const erpOrder = OrderService.transformToERPNext(localOrder);
    
    try {
      const result = await createDoc(OrderService.doctype, erpOrder);
      return OrderService.transformFromERPNext(result as SalesOrder);
    } catch (err) {
      console.error('Error creating order:', err);
      throw err;
    }
  };

  return {
    createOrder,
    loading,
    error
  };
}

// Hook to update existing order
export function useUpdateOrder() {
  const { updateDoc, loading, error } = useFrappeUpdateDoc();

  const updateOrder = async (orderId: string, updates: Partial<LocalOrder>) => {
    try {
      // If status is changing to confirmed, we need to submit the document
      if (updates.status === 'confirmed') {
        // Update the document with the new status AND submit it (docstatus = 1)
        const erpUpdates = {
          ...OrderService.transformToERPNext({
            ...updates,
            status: 'confirmed'
          } as LocalOrder),
          docstatus: 1 // Submit the document
        };
        
        const result = await updateDoc(OrderService.doctype, orderId, erpUpdates);
        return OrderService.transformFromERPNext(result as SalesOrder);
      } else {
        // For other status updates, just update normally
        const erpUpdates = OrderService.transformToERPNext(updates as LocalOrder);
        const result = await updateDoc(OrderService.doctype, orderId, erpUpdates);
        return OrderService.transformFromERPNext(result as SalesOrder);
      }
      
      // Fallback return
      const erpUpdates = OrderService.transformToERPNext(updates as LocalOrder);
      const result = await updateDoc(OrderService.doctype, orderId, erpUpdates);
      return OrderService.transformFromERPNext(result as SalesOrder);
    } catch (err) {
      console.error('Error updating order:', err);
      throw err;
    }
  };

  return {
    updateOrder,
    loading,
    error
  };
}

// Hook to delete order
export function useDeleteOrder() {
  const { deleteDoc, loading, error } = useFrappeDeleteDoc();

  const deleteOrder = async (orderId: string) => {
    try {
      await deleteDoc(OrderService.doctype, orderId);
      return true;
    } catch (err) {
      console.error('Error deleting order:', err);
      throw err;
    }
  };

  return {
    deleteOrder,
    loading,
    error
  };
}

// Hook to fetch customers for order creation
export function useCustomers(searchTerm?: string, limit = 50) {
  const { data, error, isLoading } = useFrappeGetDocList<Customer>(
    CustomerService.doctype,
    {
      fields: ['name', 'customer_name', 'customer_type', 'territory', 'mobile_no', 'email_id'],
      limit,
      orderBy: {
        field: 'customer_name',
        order: 'asc'
      }
    }
  );

  // Filter customers locally by search term
  const filteredCustomers = useMemo(() => {
    if (!data || !searchTerm) return data || [];
    const term = searchTerm.toLowerCase();
    return data.filter(customer => 
      customer.customer_name.toLowerCase().includes(term) ||
      customer.name.toLowerCase().includes(term)
    );
  }, [data, searchTerm]);

  return {
    customers: filteredCustomers,
    isLoading,
    error
  };
}

// Hook to fetch items for order creation
export function useItems(searchTerm?: string, limit = 50) {
  // Build filters for ERPNext API call
  const filters = useMemo(() => {
    const baseFilters = [['is_sales_item', '=', 1]];
    
    if (searchTerm && searchTerm.trim() !== '') {
      // Add search filter to API call
      baseFilters.push(['item_name', 'like', `%${searchTerm}%`]);
    }
    
    return baseFilters;
  }, [searchTerm]);

  const { data, error, isLoading } = useFrappeGetDocList<Item>(
    ItemService.doctype,
    {
      fields: ['name', 'item_name', 'item_code', 'item_group', 'stock_uom', 'standard_rate', 'description', 'is_sales_item'],
      filters: filters as any, // Temporarily bypass type checking
      limit,
      orderBy: {
        field: 'item_name',
        order: 'asc'
      }
    }
  );

  return {
    items: data || [],
    isLoading,
    error
  };
}

// Hook to fetch tax templates
export function useTaxTemplates() {
  const { data, error, isLoading } = useFrappeGetDocList<SalesTaxesandChargesTemplate>(
    TaxTemplateService.doctype,
    {
      fields: ['name', 'title', 'company'],
      limit: 20,
      orderBy: {
        field: 'title',
        order: 'asc'
      }
    }
  );

  // Ensure we always return an array
  const taxTemplates = useMemo(() => {
    if (!data || !Array.isArray(data)) {
      return [];
    }
    return data;
  }, [data]);

  return {
    taxTemplates,
    isLoading,
    error
  };
}

// Hook to fetch companies
export function useCompanies() {
  const { data, error, isLoading } = useFrappeGetDocList(
    'Company',
    {
      fields: ['name', 'company_name', 'default_currency'],
      limit: 50,
      orderBy: {
        field: 'company_name',
        order: 'asc'
      }
    }
  );

  return {
    companies: data || [],
    isLoading,
    error
  };
}

// Hook to fetch warehouses
export function useWarehouses(company?: string) {
  const filters = company ? [['company', '=', company]] : [];
  
  const { data, error, isLoading } = useFrappeGetDocList(
    'Warehouse',
    {
      fields: ['name', 'warehouse_name', 'company', 'is_group', 'disabled'],
      filters: filters as any,
      limit: 100,
      orderBy: {
        field: 'warehouse_name',
        order: 'asc'
      }
    }
  );

  // Filter out group warehouses and disabled ones
  const warehouses = useMemo(() => {
    if (!data) return [];
    return data.filter(warehouse => 
      warehouse.is_group !== 1 && warehouse.disabled !== 1
    );
  }, [data]);

  return {
    warehouses,
    isLoading,
    error
  };
}

// Hook to get full tax template with taxes details
export function useTaxTemplate(templateName?: string) {
  const { data, error, isLoading } = useFrappeGetDoc<SalesTaxesandChargesTemplate>(
    TaxTemplateService.doctype,
    templateName,
    templateName ? {
      fields: ['name', 'title', 'company', 'taxes']
    } : undefined
  );

  return {
    taxTemplate: data,
    isLoading,
    error
  };
}

// Hook to calculate taxes for an order
export function useTaxCalculation() {
  const calculateTaxes = (baseAmount: number, taxTemplate?: SalesTaxesandChargesTemplate) => {
    if (!taxTemplate || !taxTemplate.taxes || !Array.isArray(taxTemplate.taxes)) {
      return {
        taxes: [],
        total_taxes: 0,
        grand_total: baseAmount
      };
    }
    
    return TaxTemplateService.calculateTaxes(baseAmount, taxTemplate);
  };

  return { calculateTaxes };
}

// Hook for order statistics
export function useOrderStats() {
  const { data, error, isLoading } = useFrappeGetDocList<SalesOrder>(
    OrderService.doctype,
    {
      fields: ['status', 'grand_total', 'creation'],
      limit: 1000, // Get more data for stats
      orderBy: {
        field: 'creation',
        order: 'desc'
      }
    }
  );

  const stats = useMemo(() => {
    if (!data) return null;

    const totalOrders = data.length;
    const totalRevenue = data.reduce((sum, order) => sum + order.grand_total, 0);
    
    const statusCounts = data.reduce((acc, order) => {
      acc[order.status] = (acc[order.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Calculate this month's stats
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    
    const thisMonthOrders = data.filter(order => {
      const orderDate = new Date(order.creation);
      return orderDate.getMonth() === currentMonth && orderDate.getFullYear() === currentYear;
    });

    const thisMonthRevenue = thisMonthOrders.reduce((sum, order) => sum + order.grand_total, 0);

    return {
      totalOrders,
      totalRevenue,
      statusCounts,
      thisMonthOrders: thisMonthOrders.length,
      thisMonthRevenue,
      averageOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0
    };
  }, [data]);

  return {
    stats,
    isLoading,
    error
  };
}