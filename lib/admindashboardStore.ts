import { supabase } from './supabase';

export interface AdminDashboardStats {
  todayOrdersCount: number;
  totalOnlineSaleAmount: number;
  totalStoreSalesCount: number;
  totalStoreSalesAmount: number;
}

/**
 * Fetch Today's online orders count, Total online sale amount,
 * Total Store Sales count, and Total Store Sales cumulative amount directly from Supabase.
 */
export async function getAdminDashboardStats(): Promise<{
  data: AdminDashboardStats;
  error: Error | null;
}> {
  try {
    // 1. Calculate today's start date (00:00:00 local time)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStartIso = today.toISOString();

    // 2. Fetch today's online orders count, all online orders payable_amount, and completed store bills in parallel
    const [todayOrdersRes, onlineSalesRes, storeSalesRes] = await Promise.all([
      supabase
        .from('online_orders')
        .select('*', { count: 'exact', head: true })
        .gte('created_at', todayStartIso),
      supabase.from('online_orders').select('payable_amount'),
      supabase
        .from('store_bills')
        .select('final_amount', { count: 'exact' })
        .eq('status', 'success'),
    ]);

    const totalOnlineSaleAmount = (onlineSalesRes.data || []).reduce(
      (sum, row) => sum + (Number(row.payable_amount) || 0),
      0
    );

    const storeRows = storeSalesRes.data || [];
    const totalStoreSalesCount = storeSalesRes.count ?? storeRows.length;
    const totalStoreSalesAmount = storeRows.reduce(
      (sum, row) => sum + (Number(row.final_amount) || 0),
      0
    );

    const firstError =
      todayOrdersRes.error || onlineSalesRes.error || storeSalesRes.error;

    return {
      data: {
        todayOrdersCount: todayOrdersRes.count ?? 0,
        totalOnlineSaleAmount,
        totalStoreSalesCount,
        totalStoreSalesAmount,
      },
      error: firstError ? new Error(firstError.message) : null,
    };
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error ? err.message : 'Unknown error fetching dashboard stats';
    return {
      data: {
        todayOrdersCount: 0,
        totalOnlineSaleAmount: 0,
        totalStoreSalesCount: 0,
        totalStoreSalesAmount: 0,
      },
      error: new Error(errorMsg),
    };
  }
}
