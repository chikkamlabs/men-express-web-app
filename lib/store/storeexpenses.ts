import { supabase } from '@/lib/supabase';

export type StoreExpensePaymentMethod = 'cash' | 'upi' | 'card' | 'other' | 'bill';

export interface StoreExpenseItem {
  id: string;
  expense_by: 'admin' | 'store';
  amount: number;
  notes: string | null;
  payment_type: StoreExpensePaymentMethod;
  store_id: string;
  date: string;
  created_at: string;
}

export interface CreateStoreExpenseInput {
  store_id: string;
  amount: number;
  payment_type: StoreExpensePaymentMethod;
  date: string;
  notes?: string;
}

export interface StoreExpenseFilters {
  storeId: string;
  fromDate?: string;
  toDate?: string;
}

export interface StoreExpensesResult {
  expenses: StoreExpenseItem[];
  totalExpense: number;
  error: Error | null;
}

/**
 * Fetch expenses for the specific store (expense_by = 'store' and store_id = storeId)
 * filtered by date range.
 */
export async function getStoreExpenses(
  filters: StoreExpenseFilters
): Promise<StoreExpensesResult> {
  if (!filters.storeId) {
    return {
      expenses: [],
      totalExpense: 0,
      error: new Error('Store ID is required'),
    };
  }

  try {
    let query = supabase
      .from('expenses')
      .select('id, expense_by, amount, notes, payment_type, store_id, date, created_at')
      .eq('expense_by', 'store')
      .eq('store_id', filters.storeId)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });

    if (filters.fromDate) {
      query = query.gte('date', filters.fromDate);
    }

    if (filters.toDate) {
      query = query.lte('date', filters.toDate);
    }

    const { data, error } = await query;

    if (error) {
      return {
        expenses: [],
        totalExpense: 0,
        error: new Error(error.message),
      };
    }

    const expenses: StoreExpenseItem[] = (data || []).map((row: any) => ({
      id: row.id,
      expense_by: row.expense_by,
      amount: Number(row.amount || 0),
      notes: row.notes || null,
      payment_type: (row.payment_type as StoreExpensePaymentMethod) || 'cash',
      store_id: row.store_id,
      date: row.date,
      created_at: row.created_at,
    }));

    const totalExpense = expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);

    return {
      expenses,
      totalExpense,
      error: null,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to load store expenses';
    return {
      expenses: [],
      totalExpense: 0,
      error: new Error(errorMsg),
    };
  }
}

/**
 * Insert a new store expense (auto-sets expense_by = 'store' and store_id = current store id)
 */
export async function createStoreExpense(
  input: CreateStoreExpenseInput
): Promise<{ data: StoreExpenseItem | null; error: Error | null }> {
  if (!input.store_id) {
    return { data: null, error: new Error('Store ID is missing.') };
  }

  const amountNum = Number(input.amount);
  if (isNaN(amountNum) || amountNum <= 0) {
    return { data: null, error: new Error('Amount must be greater than 0.') };
  }

  try {
    const payload = {
      expense_by: 'store' as const,
      store_id: input.store_id,
      amount: amountNum,
      payment_type: input.payment_type || 'cash',
      date: input.date || new Date().toISOString().split('T')[0],
      notes: input.notes?.trim() || null,
    };

    const { data, error } = await supabase
      .from('expenses')
      .insert([payload])
      .select('id, expense_by, amount, notes, payment_type, store_id, date, created_at')
      .single();

    if (error || !data) {
      return {
        data: null,
        error: new Error(error?.message || 'Failed to save store expense.'),
      };
    }

    const formatted: StoreExpenseItem = {
      id: data.id,
      expense_by: data.expense_by,
      amount: Number(data.amount || 0),
      notes: data.notes || null,
      payment_type: (data.payment_type as StoreExpensePaymentMethod) || 'cash',
      store_id: data.store_id,
      date: data.date,
      created_at: data.created_at,
    };

    return { data: formatted, error: null };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to create store expense';
    return { data: null, error: new Error(errorMsg) };
  }
}
