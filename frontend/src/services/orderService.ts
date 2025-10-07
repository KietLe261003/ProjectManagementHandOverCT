import type { SalesOrder, SalesTaxesandChargesTemplate, LocalOrder } from '../types/erpnext';
import { STATUS_MAPPING } from '../types/erpnext';

// Sales Order Service using Frappe React SDK
export class OrderService {
  static doctype = 'Sales Order';
  
  // Transform local order to ERPNext Sales Order format
  static transformToERPNext(localOrder: LocalOrder): Partial<SalesOrder> {
    return {
      customer: localOrder.customer,
      customer_name: localOrder.customer_name,
      company: localOrder.company,
      transaction_date: localOrder.transaction_date,
      delivery_date: localOrder.delivery_date,
      status: STATUS_MAPPING[localOrder.status as keyof typeof STATUS_MAPPING] as SalesOrder['status'],
      currency: localOrder.currency,
      items: localOrder.items.map(item => ({
        item_code: item.item_code,
        item_name: item.item_name,
        description: item.description,
        qty: item.qty,
        uom: item.uom,
        rate: item.rate,
        amount: item.amount,
        delivery_date: localOrder.delivery_date,
        warehouse: item.warehouse
      })),
      total_qty: localOrder.total_qty,
      total: localOrder.total,
      grand_total: localOrder.grand_total
    };
  }

  // Transform ERPNext Sales Order to local order format
  static transformFromERPNext(erpOrder: SalesOrder): LocalOrder {
    return {
      id: erpOrder.name,
      erpnext_id: erpOrder.name,
      customer: erpOrder.customer,
      customer_name: erpOrder.customer_name,
      company: erpOrder.company,
      transaction_date: erpOrder.transaction_date,
      delivery_date: erpOrder.delivery_date,
      status: STATUS_MAPPING[erpOrder.status] as LocalOrder['status'],
      currency: erpOrder.currency,
      items: (erpOrder.items || []).map(item => ({
        item_code: item.item_code,
        item_name: item.item_name,
        description: item.description,
        qty: item.qty,
        uom: item.uom,
        rate: item.rate,
        amount: item.amount,
        warehouse: item.warehouse
      })),
      total_qty: erpOrder.total_qty || 0,
      total: erpOrder.total || 0,
      grand_total: erpOrder.grand_total || 0,
      taxes_total: (erpOrder.grand_total || 0) - (erpOrder.total || 0)
    };
  }
}

// Customer Service
export class CustomerService {
  static doctype = 'Customer';
  
  static getSearchFields() {
    return ['customer_name', 'customer_type', 'mobile_no', 'email_id'];
  }
}

// Item Service  
export class ItemService {
  static doctype = 'Item';
  
  static getSearchFields() {
    return ['item_name', 'item_code', 'item_group'];
  }
  
  static getSalesItemsFilters() {
    return [['is_sales_item', '=', 1]];
  }
}

// Tax Template Service
export class TaxTemplateService {
  static doctype = 'Sales Taxes and Charges Template';
  
  static calculateTaxes(baseAmount: number, taxTemplate: SalesTaxesandChargesTemplate) {
    let totalTaxAmount = 0;
    let runningTotal = baseAmount;
    
    const calculatedTaxes = taxTemplate.taxes.map(tax => {
      let taxAmount = 0;
      
      if (tax.charge_type === 'On Net Total') {
        taxAmount = baseAmount * (tax.rate || 0) / 100;
      } else if (tax.charge_type === 'On Previous Row Total') {
        taxAmount = runningTotal * (tax.rate || 0) / 100;
      }
      
      totalTaxAmount += taxAmount;
      runningTotal += taxAmount;
      
      return {
        charge_type: tax.charge_type,
        account_head: tax.account_head,
        description: tax.description,
        rate: tax.rate,
        tax_amount: taxAmount,
        total: runningTotal
      };
    });
    
    return {
      taxes: calculatedTaxes,
      total_taxes: totalTaxAmount,
      grand_total: baseAmount + totalTaxAmount
    };
  }
}

// API Response Types for better type safety
export interface ERPNextListResponse<T> {
  data: T[];
  count?: number;
}

export interface ERPNextDocResponse<T> {
  data: T;
}