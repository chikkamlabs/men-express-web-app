'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Receipt,
  Search,
  Calendar,
  RefreshCw,
  ExternalLink,
  Filter,
  X,
  User,
  Clock,
  CheckCircle2,
  AlertCircle,
  Store,
} from 'lucide-react';
import { getCurrentSupabaseUser } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import AdminHeader from '@/components/admin/header';
import AdminSidebar from '@/components/admin/sidebar';
import {
  AdminBillStoreInfo,
  AdminStoreSaleBill,
  getStoreInfoById,
  getAdminStoreSalesBills,
} from '@/lib/admin/storeSalebills';

function StoreSalesBillsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const storeIdParam = searchParams.get('store_id') || searchParams.get('id') || '';

  const [isAuthorized, setIsAuthorized] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Helper for today's date formatted as YYYY-MM-DD
  const getTodayStr = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Filters & Search (default today)
  const [fromDate, setFromDate] = useState<string>(() => getTodayStr());
  const [toDate, setToDate] = useState<string>(() => getTodayStr());
  const [searchBillId, setSearchBillId] = useState<string>('');

  // Store & Sales Bills Data
  const [storeInfo, setStoreInfo] = useState<AdminBillStoreInfo | null>(null);
  const [bills, setBills] = useState<AdminStoreSaleBill[]>([]);
  const [totalBillsCount, setTotalBillsCount] = useState<number>(0);
  const [dataLoading, setDataLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Authentication check
  useEffect(() => {
    let isMounted = true;

    async function checkAuth() {
      try {
        const { user, role } = await getCurrentSupabaseUser();
        if (!isMounted) return;

        if (user && role === 'admin') {
          setIsAuthorized(true);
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
        if (role === 'admin') {
          setIsAuthorized(true);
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

  // Resolve store info once
  useEffect(() => {
    let ignore = false;
    if (isAuthorized && storeIdParam) {
      getStoreInfoById(storeIdParam).then(({ data }) => {
        if (!ignore && data) {
          setStoreInfo(data);
        }
      });
    }
    return () => {
      ignore = true;
    };
  }, [isAuthorized, storeIdParam]);

  // Load sales bills whenever filters change
  useEffect(() => {
    let ignore = false;

    if (!isAuthorized) return;

    if (!storeIdParam) {
      setErrorMsg('No store specified. Please select a store from the Stores list.');
      setDataLoading(false);
      return;
    }

    async function loadBills() {
      setDataLoading(true);
      setErrorMsg('');

      const targetStoreId = storeInfo?.id || storeIdParam;
      const result = await getAdminStoreSalesBills({
        storeId: targetStoreId,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        searchBillId: searchBillId.trim() || undefined,
      });

      if (!ignore) {
        if (result.error) {
          setErrorMsg(result.error.message);
        }
        setBills(result.bills);
        setTotalBillsCount(result.totalBills);
        setDataLoading(false);
      }
    }

    loadBills();

    return () => {
      ignore = true;
    };
  }, [isAuthorized, storeIdParam, storeInfo?.id, fromDate, toDate, searchBillId]);

  const handleRefresh = async () => {
    if (!storeIdParam) return;
    setDataLoading(true);
    setErrorMsg('');
    const targetStoreId = storeInfo?.id || storeIdParam;
    const result = await getAdminStoreSalesBills({
      storeId: targetStoreId,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      searchBillId: searchBillId.trim() || undefined,
    });
    if (result.error) {
      setErrorMsg(result.error.message);
    }
    setBills(result.bills);
    setTotalBillsCount(result.totalBills);
    setDataLoading(false);
  };

  const handleResetFilters = () => {
    const today = getTodayStr();
    setFromDate(today);
    setToDate(today);
    setSearchBillId('');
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

  const formatDateTime = (dateStr: string, createdAtStr?: string) => {
    if (createdAtStr) {
      try {
        const d = new Date(createdAtStr);
        return d.toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        });
      } catch {
        // Fallback
      }
    }
    return dateStr || '—';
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
      {/* Admin Header */}
      <AdminHeader
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        isSidebarOpen={sidebarOpen}
      />

      <div className="flex flex-1 min-h-[calc(100vh-4rem)] w-full max-w-full relative overflow-x-hidden">
        {/* Admin Sidebar */}
        <AdminSidebar
          mobileOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        {/* Content */}
        <main className="flex-1 p-4 sm:p-6 md:p-8 w-full max-w-full overflow-x-hidden bg-white">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Back Link & Title */}
            <div className="space-y-3 pb-4 border-b border-zinc-200">
              <Link
                href="/admin/stores"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-black transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Stores</span>
              </Link>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-zinc-100 rounded-lg text-black border border-zinc-200">
                    <Receipt className="w-6 h-6 text-black" />
                  </div>
                  <div>
                    <h1 className="typo-page-title text-xl sm:text-2xl font-bold text-black tracking-tight flex items-center gap-2 flex-wrap">
                      <span>Store Sales Bills</span>
                      {storeInfo && (
                        <span className="text-xs font-mono px-2.5 py-0.5 bg-zinc-100 border border-zinc-200 rounded text-zinc-700 inline-flex items-center gap-1">
                          <Store className="w-3 h-3" />
                          {storeInfo.name} ({storeInfo.store_id})
                        </span>
                      )}
                    </h1>
                    <p className="typo-caption text-xs sm:text-sm text-zinc-500">
                      View store POS sales bills, customer details, and billing amounts
                    </p>
                  </div>
                </div>

                {/* Total Bills Count (as per filtered dates) */}
                <div className="px-4 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-center min-w-[140px] self-start sm:self-auto">
                  <span className="block text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
                    Total Bills
                  </span>
                  <span className="text-lg font-bold text-black font-mono">
                    {dataLoading ? '—' : totalBillsCount}
                  </span>
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Filters (from/to dates default today) & Search Bar (sale bill id) */}
            <div className="space-y-3 p-4 bg-white border border-zinc-200 rounded-lg shadow-xs">
              <div className="flex items-center justify-between pb-2 border-b border-zinc-200 text-xs font-semibold text-zinc-700 uppercase tracking-wide">
                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-zinc-500" />
                  <span>Filters &amp; Search</span>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Search bar: sale bill id */}
                <div className="relative">
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Search Sale Bill ID
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                    <input
                      type="text"
                      value={searchBillId}
                      onChange={(e) => setSearchBillId(e.target.value)}
                      placeholder="e.g. bill_492018..."
                      style={{ paddingLeft: '2.25rem' }}
                      className="ui-input pr-8 text-xs text-black border border-zinc-300 focus:border-black rounded-md w-full bg-white h-9 font-mono"
                    />
                    {searchBillId && (
                      <button
                        type="button"
                        onClick={() => setSearchBillId('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-black cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* From Date (default today) */}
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

                {/* To Date (default today) */}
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
                    title="Refresh sales bills"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 text-black ${dataLoading ? 'animate-spin' : ''}`}
                    />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Sales Bills List Table */}
            <div className="ui-table-container border border-zinc-200 rounded-lg overflow-hidden bg-white shadow-xs">
              <table className="ui-table w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-100 border-b border-zinc-200">
                    <th className="ui-table-th py-3 px-4 font-semibold text-xs text-zinc-600 uppercase tracking-wider">
                      Bill ID
                    </th>
                    <th className="ui-table-th py-3 px-4 font-semibold text-xs text-zinc-600 uppercase tracking-wider">
                      Date &amp; Time
                    </th>
                    <th className="ui-table-th py-3 px-4 font-semibold text-xs text-zinc-600 uppercase tracking-wider">
                      Customer Details
                    </th>
                    <th className="ui-table-th py-3 px-4 font-semibold text-xs text-zinc-600 uppercase tracking-wider">
                      Final Amount &amp; Discount
                    </th>
                    <th className="ui-table-th py-3 px-4 font-semibold text-xs text-zinc-600 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="ui-table-th py-3 px-4 font-semibold text-xs text-zinc-600 uppercase tracking-wider text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {dataLoading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-sm text-zinc-500">
                        <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-zinc-400" />
                        <span>Loading sales bills...</span>
                      </td>
                    </tr>
                  ) : bills.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center">
                        <Receipt className="w-9 h-9 text-zinc-300 mx-auto mb-2" />
                        <p className="text-sm font-semibold text-zinc-700">
                          {searchBillId
                            ? `No sales bills found matching "${searchBillId}".`
                            : 'No sales bills recorded for the selected date range.'}
                        </p>
                        <p className="text-xs text-zinc-400 mt-1">
                          Try adjusting the From / To dates or clearing the search bar.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    bills.map((b) => (
                      <tr key={b.id} className="hover:bg-zinc-50 transition-colors">
                        {/* Bill ID */}
                        <td className="py-3 px-4 text-sm font-mono font-bold text-black whitespace-nowrap">
                          <span className="bg-zinc-100 px-2 py-0.5 rounded border border-zinc-200">
                            {b.bill_id}
                          </span>
                        </td>

                        {/* Date & Time */}
                        <td className="py-3 px-4 text-sm text-zinc-700 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-xs text-zinc-700">
                            <Clock className="w-3.5 h-3.5 text-zinc-400 flex-shrink-0" />
                            <span>{formatDateTime(b.date, b.created_at)}</span>
                          </div>
                        </td>

                        {/* Customer Details */}
                        <td className="py-3 px-4 text-sm">
                          {b.customer ? (
                            <div>
                              <div className="font-semibold text-black flex items-center gap-1 text-xs sm:text-sm">
                                <User className="w-3.5 h-3.5 text-zinc-400" />
                                <span>{b.customer.name}</span>
                              </div>
                              <div className="text-xs text-zinc-500 font-mono">
                                {b.customer.mobile}
                                {typeof b.customer.points === 'number' && (
                                  <span className="ml-1.5 text-[10px] text-zinc-400">
                                    • {b.customer.points} pts
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-zinc-400 italic">
                              Walk-in Customer
                            </span>
                          )}
                        </td>

                        {/* Final Amount & Discount */}
                        <td className="py-3 px-4 text-sm font-mono whitespace-nowrap">
                          <span className="font-bold text-black">
                            ₹
                            {b.final_amount.toLocaleString('en-IN', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </span>
                          <span className="block text-[11px] font-normal text-emerald-600">
                            Discount: ₹{Number(b.discount || 0).toFixed(2)}
                          </span>
                        </td>

                        {/* Status */}
                        <td className="py-3 px-4 text-sm whitespace-nowrap">
                          {b.status === 'success' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Success</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              <AlertCircle className="w-3 h-3 text-amber-600" />
                              <span>Draft</span>
                            </span>
                          )}
                        </td>

                        {/* Open: app/admin/stores/openbill/page.tsx */}
                        <td className="py-3 px-4 text-sm text-right whitespace-nowrap">
                          <Link
                            href={`/admin/stores/openbill?id=${encodeURIComponent(
                              b.id
                            )}&store_id=${encodeURIComponent(b.store_id)}`}
                            className="ui-btn ui-btn-grey ui-btn-sm px-3 py-1 font-medium text-xs cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <span>Open</span>
                            <ExternalLink className="w-3 h-3 text-white" />
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {!dataLoading && (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs text-zinc-500 px-1 gap-2">
                <span>
                  Showing {bills.length} sales bill{bills.length === 1 ? '' : 's'} from{' '}
                  {fromDate} to {toDate}
                </span>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function AdminStoreSalesBillsPage() {
  return (
    <Suspense
      fallback={
        <div className="layout-page-container layout-flex-center min-h-screen bg-white">
          <p className="typo-body text-zinc-600">Loading store sales bills...</p>
        </div>
      }
    >
      <StoreSalesBillsContent />
    </Suspense>
  );
}
