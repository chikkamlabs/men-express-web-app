import { supabase } from '@/lib/supabase';

export type ExpensePaymentMethod = 'cash' | 'upi' | 'card' | 'other' | 'bill';
export type ExpenseByType = 'admin' | 'store';

export interface AdminExpenseItem {
  id: string;
  expense_by: ExpenseByType;
  amount: number;
  notes: string | null;
  payment_type: ExpensePaymentMethod;
  store_id: string | null;
  date: string;
  created_at: string;
}

export interface CreateAdminExpenseInput {
  amount: number;
  payment_type: ExpensePaymentMethod;
  date: string;
  notes?: string;
}

export interface AdminExpenseFilters {
  fromDate?: string;
  toDate?: string;
}

export interface AdminExpensesResult {
  expenses: AdminExpenseItem[];
  totalExpense: number;
  error: Error | null;
}

/**
 * Fetch admin expenses (expense_by = 'admin') filtered by date range
 */
export async function getAdminExpenses(
  filters?: AdminExpenseFilters
): Promise<AdminExpensesResult> {
  try {
    let query = supabase
      .from('expenses')
      .select('id, expense_by, amount, notes, payment_type, store_id, date, created_at')
      .eq('expense_by', 'admin')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });

    if (filters?.fromDate) {
      query = query.gte('date', filters.fromDate);
    }

    if (filters?.toDate) {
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

    const expenses: AdminExpenseItem[] = (data || []).map((row: any) => ({
      id: row.id,
      expense_by: row.expense_by,
      amount: Number(row.amount || 0),
      notes: row.notes || null,
      payment_type: (row.payment_type as ExpensePaymentMethod) || 'cash',
      store_id: row.store_id || null,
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
    const errorMsg = err instanceof Error ? err.message : 'Failed to load admin expenses';
    return {
      expenses: [],
      totalExpense: 0,
      error: new Error(errorMsg),
    };
  }
}

/**
 * Insert a new admin expense (auto-sets expense_by = 'admin' and store_id = null)
 */
export async function createAdminExpense(
  input: CreateAdminExpenseInput
): Promise<{ data: AdminExpenseItem | null; error: Error | null }> {
  const amountNum = Number(input.amount);
  if (isNaN(amountNum) || amountNum <= 0) {
    return { data: null, error: new Error('Amount must be greater than 0.') };
  }

  try {
    const payload = {
      expense_by: 'admin' as ExpenseByType,
      store_id: null,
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
        error: new Error(error?.message || 'Failed to save admin expense.'),
      };
    }

    const formatted: AdminExpenseItem = {
      id: data.id,
      expense_by: data.expense_by,
      amount: Number(data.amount || 0),
      notes: data.notes || null,
      payment_type: (data.payment_type as ExpensePaymentMethod) || 'cash',
      store_id: data.store_id || null,
      date: data.date,
      created_at: data.created_at,
    };

    return { data: formatted, error: null };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to create admin expense';
    return { data: null, error: new Error(errorMsg) };
  }
}
