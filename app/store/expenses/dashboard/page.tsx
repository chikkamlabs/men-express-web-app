'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Wallet,
  Plus,
  Calendar,
  Filter,
  RefreshCw,
  IndianRupee,
  AlertCircle,
  Banknote,
  Smartphone,
  CreditCard,
  Receipt,
  MoreHorizontal,
} from 'lucide-react';
import { getCurrentSupabaseUser } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import StoreHeader from '@/components/store/header';
import StoreSidebar from '@/components/store/sidebar';
import AddStoreExpenseModal from '@/components/store/expenses';
import {
  StoreExpenseItem,
  StoreExpensePaymentMethod,
  getStoreExpenses,
} from '@/lib/store/storeexpenses';

export default function StoreExpensesDashboardPage() {
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentStoreId, setCurrentStoreId] = useState<string>('');
  const [storeName, setStoreName] = useState('Store');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const getTodayStr = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  // Filters (default today)
  // Filters (default today)
const [fromDate, setFromDate] = useState<string>('');
const [toDate, setToDate] = useState<string>('');

useEffect(() => {
  const today = getTodayStr();
  setFromDate(today);
  setToDate(today);
}, []);

  // Expenses State
  const [expenses, setExpenses] = useState<StoreExpenseItem[]>([]);
  const [totalExpense, setTotalExpense] = useState<number>(0);
  const [dataLoading, setDataLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Auth Check
  useEffect(() => {
    let isMounted = true;

    async function checkAuth() {
      try {
        const { user, role } = await getCurrentSupabaseUser();
        if (!isMounted) return;

        if (user && (role === 'store' || role === 'admin')) {
          setIsAuthorized(true);
          setCurrentStoreId(user.id);

          let resolvedName = user.user_metadata?.name || '';
          if (!resolvedName) {
            try {
              const { data } = await supabase
                .from('stores')
                .select('name')
                .eq('id', user.id)
                .maybeSingle();
              if (data?.name) {
                resolvedName = data.name;
              }
            } catch {
              // Ignore lookup errors
            }
          }
          if (!resolvedName && user.email) {
            resolvedName = user.email.split('@')[0];
          }
          if (resolvedName) {
            setStoreName(resolvedName);
          }

          setAuthLoading(false);
        } else {
          router.replace('/login');
        }
      } catch {
        if (isMounted) {
          router.replace('/login');
        }
      }
    }

    checkAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!isMounted) return;
      if (event === 'SIGNED_OUT' || !session) {
        router.replace('/login');
      } else if (session?.user) {
        const { role } = await getCurrentSupabaseUser();
        if (role === 'store' || role === 'admin') {
          setIsAuthorized(true);
          setCurrentStoreId(session.user.id);
          setAuthLoading(false);
        } else {
          router.replace('/login');
        }
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [router]);

  // Load expenses whenever filters change
  useEffect(() => {
    let ignore = false;
    if (!isAuthorized || !currentStoreId) return;

    async function loadExpenses() {
      setDataLoading(true);
      setErrorMsg('');
      const result = await getStoreExpenses({
        storeId: currentStoreId,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });

      if (!ignore) {
        if (result.error) {
          setErrorMsg(result.error.message);
        }
        setExpenses(result.expenses);
        setTotalExpense(result.totalExpense);
        setDataLoading(false);
      }
    }

    loadExpenses();

    return () => {
      ignore = true;
    };
  }, [isAuthorized, currentStoreId, fromDate, toDate]);

  const handleRefresh = async () => {
    if (!currentStoreId) return;
    setDataLoading(true);
    setErrorMsg('');
    const result = await getStoreExpenses({
      storeId: currentStoreId,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
    });
    if (result.error) {
      setErrorMsg(result.error.message);
    }
    setExpenses(result.expenses);
    setTotalExpense(result.totalExpense);
    setDataLoading(false);
  };

  const handleResetFilters = () => {
    const today = getTodayStr();
    setFromDate(today);
    setToDate(today);
  };

  const applyPreset = (preset: 'today' | 'yesterday' | 'last7' | 'thisMonth') => {
    const now = new Date();
    const formatDate = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dt = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${dt}`;
    };

    if (preset === 'today') {
      const today = formatDate(now);
      setFromDate(today);
      setToDate(today);
    } else if (preset === 'yesterday') {
      const yest = new Date(now);
      yest.setDate(now.getDate() - 1);
      const yestStr = formatDate(yest);
      setFromDate(yestStr);
      setToDate(yestStr);
    } else if (preset === 'last7') {
      const past7 = new Date(now);
      past7.setDate(now.getDate() - 6);
      setFromDate(formatDate(past7));
      setToDate(formatDate(now));
    } else if (preset === 'thisMonth') {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      setFromDate(formatDate(startOfMonth));
      setToDate(formatDate(now));
    }
  };

  const handleExpenseAdded = (newExp: StoreExpenseItem) => {
    const inRange =
      (!fromDate || newExp.date >= fromDate) &&
      (!toDate || newExp.date <= toDate);

    if (inRange) {
      setExpenses((prev) => [newExp, ...prev]);
      setTotalExpense((prev) => prev + Number(newExp.amount || 0));
    }
  };

  const getPaymentBadge = (method: StoreExpensePaymentMethod) => {
    switch (method) {
      case 'cash':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold uppercase">
            <Banknote className="w-3 h-3" />
            Cash
          </span>
        );
      case 'upi':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold uppercase">
            <Smartphone className="w-3 h-3" />
            UPI
          </span>
        );
      case 'card':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold uppercase">
            <CreditCard className="w-3 h-3" />
            Card
          </span>
        );
      case 'bill':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-semibold uppercase">
            <Receipt className="w-3 h-3" />
            Bill
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 border border-zinc-200 text-[11px] font-semibold uppercase">
            <MoreHorizontal className="w-3 h-3" />
            Other
          </span>
        );
    }
  };

  if (authLoading) {
    return (
      <div className="layout-page-container layout-flex-center min-h-screen bg-white">
        <p className="typo-body text-zinc-600">Loading...</p>
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-white w-full max-w-full overflow-x-hidden">
      {/* Header */}
      <StoreHeader
        storeName={storeName}
        isSidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
      />

      <div className="flex flex-1 min-h-[calc(100vh-4rem)] w-full max-w-full relative overflow-x-hidden">
        {/* Sidebar */}
        <StoreSidebar
          mobileOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        {/* Content */}
        <main className="flex-1 p-4 sm:p-6 md:p-8 w-full max-w-full overflow-x-hidden bg-zinc-50">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Top Bar: Title, Total Expense & Add Expense Button */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-zinc-200">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-white rounded-lg text-black border border-zinc-200 shadow-xs">
                  <Wallet className="w-6 h-6 text-black" />
                </div>
                <div>
                  <h1 className="typo-page-title text-xl sm:text-2xl font-bold text-black tracking-tight">
                    Store Expenses
                  </h1>
                  <p className="typo-caption text-xs sm:text-sm text-zinc-500">
                    Track and record expenses for {storeName}
                  </p>
                </div>
              </div>

              {/* Total Expense & Add Expense CTA */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="px-4 py-2 bg-white border border-zinc-200 rounded-lg text-center shadow-xs min-w-[160px]">
                  <span className="block text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
                    Total Expense
                  </span>
                  <span className="text-lg font-bold text-black font-mono inline-flex items-center gap-0.5">
                    <IndianRupee className="w-4 h-4 text-zinc-600" />
                    {dataLoading
                      ? '—'
                      : totalExpense.toLocaleString('en-IN', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(true)}
                  className="ui-btn ui-btn-grey ui-btn-md px-4 py-2 font-medium flex items-center gap-2 shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-white" />
                  <span>Add Expense</span>
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Filters (from to dates default today) */}
            <div className="space-y-3 p-4 bg-white border border-zinc-200 rounded-lg shadow-xs">
              <div className="flex items-center justify-between pb-2 border-b border-zinc-200 text-xs font-semibold text-zinc-700 uppercase tracking-wide">
                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-zinc-500" />
                  <span>Filter by Date</span>
                </div>
                <div className="flex items-center gap-1.5 normal-case font-normal">
                  <button
                    type="button"
                    onClick={() => applyPreset('today')}
                    className="px-2 py-0.5 text-[11px] rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700 cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('yesterday')}
                    className="px-2 py-0.5 text-[11px] rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700 cursor-pointer"
                  >
                    Yesterday
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('last7')}
                    className="px-2 py-0.5 text-[11px] rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700 cursor-pointer hidden md:inline-block"
                  >
                    Last 7 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('thisMonth')}
                    className="px-2 py-0.5 text-[11px] rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700 cursor-pointer hidden lg:inline-block"
                  >
                    This Month
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* From Date */}
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    From Date
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      style={{ paddingLeft: '2.25rem' }}
                      className="ui-input text-xs text-black border border-zinc-300 focus:border-black rounded-md w-full bg-white h-9 font-mono"
                    />
                  </div>
                </div>

                {/* To Date */}
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    To Date
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      style={{ paddingLeft: '2.25rem' }}
                      className="ui-input text-xs text-black border border-zinc-300 focus:border-black rounded-md w-full bg-white h-9 font-mono"
                    />
                  </div>
                </div>

                {/* Reset & Refresh */}
                <div className="flex items-end justify-between sm:justify-start gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="text-xs text-zinc-600 hover:text-black underline cursor-pointer py-2"
                  >
                    Reset filters
                  </button>
                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={dataLoading}
                    className="ui-btn ui-btn-outline ui-btn-sm text-xs text-black border-zinc-300 hover:bg-zinc-100 flex items-center gap-1.5 cursor-pointer h-9 px-3"
                    title="Refresh expenses"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 text-black ${dataLoading ? 'animate-spin' : ''}`}
                    />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>
            </div>

            {/* List of expenses: amount & payment_type, date, notes */}
            <div className="ui-table-container border border-zinc-200 rounded-lg overflow-hidden bg-white shadow-xs">
              <table className="ui-table w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-100 border-b border-zinc-200">
                    <th className="ui-table-th py-3 px-4 font-semibold text-xs text-zinc-600 uppercase tracking-wider">
                      Amount &amp; Payment Type
                    </th>
                    <th className="ui-table-th py-3 px-4 font-semibold text-xs text-zinc-600 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="ui-table-th py-3 px-4 font-semibold text-xs text-zinc-600 uppercase tracking-wider">
                      Notes
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {dataLoading ? (
                    <tr>
                      <td colSpan={3} className="py-12 text-center text-sm text-zinc-500">
                        <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-zinc-400" />
                        <span>Loading store expenses...</span>
                      </td>
                    </tr>
                  ) : expenses.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-12 text-center">
                        <Wallet className="w-9 h-9 text-zinc-300 mx-auto mb-2" />
                        <p className="text-sm font-semibold text-zinc-700">
                          No store expenses recorded for the selected dates.
                        </p>
                        <p className="text-xs text-zinc-400 mt-1">
                          Click &quot;Add Expense&quot; above to record a new expense.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    expenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-zinc-50 transition-colors">
                        {/* Amount & Payment Type */}
                        <td className="py-3 px-4 text-sm whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <span className="font-mono font-bold text-black text-sm">
                              ₹
                              {Number(exp.amount || 0).toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                            {getPaymentBadge(exp.payment_type)}
                          </div>
                        </td>

                        {/* Date */}
                        <td className="py-3 px-4 text-xs font-mono text-zinc-700 whitespace-nowrap">
                          {exp.date}
                        </td>

                        {/* Notes */}
                        <td className="py-3 px-4 text-sm text-zinc-700">
                          {exp.notes ? (
                            <span>{exp.notes}</span>
                          ) : (
                            <span className="text-xs text-zinc-400 italic">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {!dataLoading && (
              <div className="flex items-center justify-between text-xs text-zinc-500 px-1">
                <span>
                  Showing {expenses.length} expense{expenses.length === 1 ? '' : 's'} from{' '}
                  {fromDate} to {toDate}
                </span>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Add Store Expense Modal */}
      {isAddModalOpen && (
        <AddStoreExpenseModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          storeId={currentStoreId}
          storeName={storeName}
          onExpenseAdded={handleExpenseAdded}
        />
      )}
    </div>
  );
}
