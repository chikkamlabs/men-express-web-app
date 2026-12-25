import { supabase } from '@/lib/supabase';

export interface AdminBillStoreInfo {
  id: string;
  store_id: string;
  name: string;
  address?: string | null;
  email?: string | null;
  mobile?: string | null;
}

export interface AdminBillCustomerSummary {
  id: string;
  name: string;
  mobile: string;
  points?: number;
  email?: string | null;
}

export interface AdminBillStaffSummary {
  id: string;
  name: string;
  mobile?: string;
}

export interface AdminBillItemDetail {
  id: string;
  bill_id: string;
  product_id?: string | null;
  prod_variant: string;
  qty: number;
  s_p: number;
  mrp: number;
  row_total: number;
  created_at?: string;
  product_name?: string;
  prod_id?: string;
  category_name?: string;
  size?: string;
  color?: string;
  color_code?: string;
  barcode?: string;
}

export interface AdminBillPaymentDetail {
  id: string;
  bill_id: string;
  payment_type: 'cash' | 'upi' | 'card' | 'other' | 'bill';
  amount: number;
  created_at?: string;
}

export interface AdminStoreSaleBill {
  id: string;
  bill_id: string;
  store_id: string;
  staff_id?: string | null;
  customer_id?: string | null;
  amount: number;
  discount: number;
  final_amount: number;
  status: 'draft' | 'success';
  date: string;
  created_at: string;
  updated_at?: string;
  customer?: AdminBillCustomerSummary | null;
  staff?: AdminBillStaffSummary | null;
  store?: AdminBillStoreInfo | null;
}

export interface AdminFullBillDetail extends AdminStoreSaleBill {
  items: AdminBillItemDetail[];
  payments: AdminBillPaymentDetail[];
}

export interface AdminStoreSalesFilterOptions {
  storeId: string;
  fromDate?: string;
  toDate?: string;
  searchBillId?: string;
}

export interface AdminStoreSalesResult {
  bills: AdminStoreSaleBill[];
  totalBills: number;
  totalSale: number;
  error: Error | null;
}

/**
 * Resolve store information by UUID id or store_id code
 */
export async function getStoreInfoById(
  storeIdOrCode: string
): Promise<{ data: AdminBillStoreInfo | null; error: Error | null }> {
  if (!storeIdOrCode) {
    return { data: null, error: new Error('Store ID is required') };
  }

  try {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        storeIdOrCode
      );

    let query = supabase
      .from('stores')
      .select('id, store_id, name, address, email, mobile');

    if (isUuid) {
      query = query.eq('id', storeIdOrCode);
    } else {
      query = query.eq('store_id', storeIdOrCode);
    }

    const { data, error } = await query.maybeSingle();

    if (error) {
      return { data: null, error: new Error(error.message) };
    }

    return { data: (data as AdminBillStoreInfo) || null, error: null };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to fetch store info';
    return { data: null, error: new Error(errorMsg) };
  }
}

/**
 * Fetch sales bills for a specific store with date filters and bill_id search
 */
export async function getAdminStoreSalesBills(
  options: AdminStoreSalesFilterOptions
): Promise<AdminStoreSalesResult> {
  const { storeId, fromDate, toDate, searchBillId } = options;

  if (!storeId) {
    return {
      bills: [],
      totalBills: 0,
      totalSale: 0,
      error: new Error('Store ID is required'),
    };
  }

  try {
    let query = supabase
      .from('store_bills')
      .select(`
        id,
        bill_id,
        store_id,
        staff_id,
        customer_id,
        amount,
        discount,
        final_amount,
        status,
        date,
        created_at,
        updated_at,
        customer:customer_id (
          id,
          name,
          mobile,
          points,
          email
        ),
        staff:staff_id (
          id,
          name,
          mobile
        ),
        store:store_id (
          id,
          name,
          store_id,
          address,
          email,
          mobile
        )
      `)
      .eq('store_id', storeId)
      .order('created_at', { ascending: false });

    if (fromDate) {
      query = query.gte('date', fromDate);
    }

    if (toDate) {
      query = query.lte('date', toDate);
    }

    if (searchBillId && searchBillId.trim()) {
      query = query.ilike('bill_id', `%${searchBillId.trim()}%`);
    }

    const { data, error } = await query;

    if (error) {
      return {
        bills: [],
        totalBills: 0,
        totalSale: 0,
        error: new Error(error.message),
      };
    }

    const bills: AdminStoreSaleBill[] = (data || []).map((row: any) => {
      const customer = Array.isArray(row.customer) ? row.customer[0] : row.customer;
      const staff = Array.isArray(row.staff) ? row.staff[0] : row.staff;
      const store = Array.isArray(row.store) ? row.store[0] : row.store;

      return {
        id: row.id,
        bill_id: row.bill_id,
        store_id: row.store_id,
        staff_id: row.staff_id,
        customer_id: row.customer_id,
        amount: Number(row.amount || 0),
        discount: Number(row.discount || 0),
        final_amount: Number(row.final_amount || 0),
        status: (row.status as 'draft' | 'success') || 'draft',
        date: row.date || (row.created_at ? row.created_at.split('T')[0] : ''),
        created_at: row.created_at,
        updated_at: row.updated_at,
        customer: (customer as AdminBillCustomerSummary) || null,
        staff: (staff as AdminBillStaffSummary) || null,
        store: (store as AdminBillStoreInfo) || null,
      };
    });

    const totalBills = bills.length;
    const totalSale = bills.reduce((sum, b) => sum + (b.final_amount || 0), 0);

    return {
      bills,
      totalBills,
      totalSale,
      error: null,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Error fetching store sales bills';
    return {
      bills: [],
      totalBills: 0,
      totalSale: 0,
      error: new Error(errorMsg),
    };
  }
}

/**
 * Fetch complete bill details (store, staff, customer, bill_items, bill_payments) by UUID id or bill_id
 */
export async function getAdminStoreBillById(
  idOrBillId: string
): Promise<{ bill: AdminFullBillDetail | null; error: Error | null }> {
  if (!idOrBillId) {
    return { bill: null, error: new Error('Bill ID is required') };
  }

  try {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        idOrBillId
      );

    let query = supabase.from('store_bills').select(`
      id,
      bill_id,
      store_id,
      staff_id,
      customer_id,
      amount,
      discount,
      final_amount,
      status,
      date,
      created_at,
      updated_at,
      customer:customer_id (
        id,
        name,
        mobile,
        points,
        email
      ),
      staff:staff_id (
        id,
        name,
        mobile
      ),
      store:store_id (
        id,
        name,
        store_id,
        address,
        mobile,
        email
      )
    `);

    if (isUuid) {
      query = query.eq('id', idOrBillId);
    } else {
      query = query.eq('bill_id', idOrBillId);
    }

    const { data: billData, error: billError } = await query.maybeSingle();

    if (billError || !billData) {
      return {
        bill: null,
        error: billError ? new Error(billError.message) : new Error('Bill not found'),
      };
    }

    const billUuid = billData.id;

    // Fetch Bill Items with product and variant joins
    const { data: itemsData, error: itemsError } = await supabase
      .from('bill_items')
      .select(`
        id,
        bill_id,
        product_id,
        prod_variant,
        qty,
        s_p,
        mrp,
        row_total,
        created_at,
        product:product_id (
          id,
          prod_id,
          name,
          category:category_id (name)
        ),
        variant:prod_variant (
          id,
          barcode,
          mrp,
          s_p,
          size:size_id (value),
          product_color:product_color_id (
            color:color_id (name, code)
          )
        )
      `)
      .eq('bill_id', billUuid);

    if (itemsError) {
      console.warn('Error fetching bill_items:', itemsError.message);
    }

    // Fetch Bill Payments
    const { data: paymentsData, error: paymentsError } = await supabase
      .from('bill_payments')
      .select(`
        id,
        bill_id,
        payment_type,
        amount,
        created_at
      `)
      .eq('bill_id', billUuid);

    if (paymentsError) {
      console.warn('Error fetching bill_payments:', paymentsError.message);
    }

    const formattedItems: AdminBillItemDetail[] = (itemsData || []).map((it: any) => ({
      id: it.id,
      bill_id: it.bill_id,
      product_id: it.product_id,
      prod_variant: it.prod_variant,
      qty: Number(it.qty || 1),
      s_p: Number(it.s_p || 0),
      mrp: Number(it.mrp || it.s_p || 0),
      row_total: Number(it.row_total || 0),
      created_at: it.created_at,
      product_name: it.product?.name || 'Product',
      prod_id: it.product?.prod_id || '',
      category_name: it.product?.category?.name || 'General',
      size: it.variant?.size?.value || '—',
      color: it.variant?.product_color?.color?.name || '—',
      color_code: it.variant?.product_color?.color?.code || undefined,
      barcode: it.variant?.barcode || '',
    }));

    const formattedPayments: AdminBillPaymentDetail[] = (paymentsData || []).map(
      (p: any) => ({
        id: p.id,
        bill_id: p.bill_id,
        payment_type: p.payment_type || 'cash',
        amount: Number(p.amount || 0),
        created_at: p.created_at,
      })
    );

    const rawBill = billData as any;
    const customer = Array.isArray(rawBill.customer) ? rawBill.customer[0] : rawBill.customer;
    const staff = Array.isArray(rawBill.staff) ? rawBill.staff[0] : rawBill.staff;
    const store = Array.isArray(rawBill.store) ? rawBill.store[0] : rawBill.store;

    const fullBill: AdminFullBillDetail = {
      id: rawBill.id,
      bill_id: rawBill.bill_id,
      store_id: rawBill.store_id,
      staff_id: rawBill.staff_id,
      customer_id: rawBill.customer_id,
      amount: Number(rawBill.amount || 0),
      discount: Number(rawBill.discount || 0),
      final_amount: Number(rawBill.final_amount || 0),
      status: (rawBill.status as 'draft' | 'success') || 'draft',
      date: rawBill.date || (rawBill.created_at ? rawBill.created_at.split('T')[0] : ''),
      created_at: rawBill.created_at,
      updated_at: rawBill.updated_at,
      customer: (customer as AdminBillCustomerSummary) || null,
      staff: (staff as AdminBillStaffSummary) || null,
      store: (store as AdminBillStoreInfo) || null,
      items: formattedItems,
      payments: formattedPayments,
    };

    return { bill: fullBill, error: null };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Error fetching bill detail';
    return { bill: null, error: new Error(errorMsg) };
  }
}
