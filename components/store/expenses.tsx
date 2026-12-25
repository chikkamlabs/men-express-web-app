'use client';

import React, { useState } from 'react';
import { X, Loader2, Wallet, AlertCircle, Lock } from 'lucide-react';
import {
  StoreExpenseItem,
  StoreExpensePaymentMethod,
  createStoreExpense,
} from '@/lib/store/storeexpenses';

interface AddStoreExpenseProps {
  isOpen: boolean;
  onClose: () => void;
  storeId: string;
  storeName?: string;
  onExpenseAdded: (expense: StoreExpenseItem) => void;
}

const PAYMENT_METHODS: { value: StoreExpensePaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'other', label: 'Other' },
  { value: 'bill', label: 'Bill' },
];

function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function AddStoreExpenseModal({
  isOpen,
  onClose,
  storeId,
  storeName,
  onExpenseAdded,
}: AddStoreExpenseProps) {
  const [amount, setAmount] = useState('');
  const [paymentType, setPaymentType] = useState<StoreExpensePaymentMethod>('cash');
  const [date, setDate] = useState(() => getTodayStr());
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (!isOpen) return null;

  const resetAndClose = () => {
    if (loading) return;
    setAmount('');
    setPaymentType('cash');
    setDate(getTodayStr());
    setNotes('');
    setErrorMessage('');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!storeId) {
      setErrorMessage('Store ID is missing.');
      return;
    }

    const amountNum = Number(amount);
    if (!amount || isNaN(amountNum) || amountNum <= 0) {
      setErrorMessage('Please enter a valid expense amount greater than 0.');
      return;
    }

    if (!date) {
      setErrorMessage('Please choose an expense date.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await createStoreExpense({
        store_id: storeId,
        amount: amountNum,
        payment_type: paymentType,
        date,
        notes: notes.trim() || undefined,
      });

      if (error || !data) {
        setErrorMessage(error?.message || 'Failed to save store expense.');
        setLoading(false);
        return;
      }

      onExpenseAdded(data);
      setAmount('');
      setPaymentType('cash');
      setDate(getTodayStr());
      setNotes('');
      setErrorMessage('');
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-xl shadow-2xl border border-zinc-200 overflow-hidden flex flex-col max-h-[90vh] my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 sm:px-6 py-4 bg-zinc-50 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-zinc-100 rounded-lg border border-zinc-200">
              <Wallet className="w-5 h-5 text-black" />
            </div>
            <div>
              <h2 className="typo-section-title text-base sm:text-lg font-bold text-black">
                Add Store Expense
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Record expenditure for {storeName || 'this store'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            disabled={loading}
            className="ui-btn ui-btn-ghost ui-btn-sm p-1.5 text-zinc-500 hover:text-black hover:bg-zinc-200 rounded-md cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Container */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
            {errorMessage && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Auto-selected expense_by = store & Store ID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="ui-form-group mb-0">
                <label className="ui-form-label font-medium text-xs text-zinc-700 uppercase tracking-wide flex items-center justify-between mb-1">
                  <span>Expense By</span>
                  <Lock className="w-3 h-3 text-zinc-400" />
                </label>
                <div className="px-3 py-2 bg-zinc-100 border border-zinc-200 rounded-md flex items-center justify-between text-xs font-semibold text-black select-none">
                  <span>Store</span>
                  <span className="font-mono text-[11px] px-2 py-0.5 bg-white border border-zinc-300 rounded text-zinc-700">
                    store
                  </span>
                </div>
              </div>

              <div className="ui-form-group mb-0">
                <label className="ui-form-label font-medium text-xs text-zinc-700 uppercase tracking-wide flex items-center justify-between mb-1">
                  <span>Store</span>
                  <Lock className="w-3 h-3 text-zinc-400" />
                </label>
                <div className="px-3 py-2 bg-zinc-100 border border-zinc-200 rounded-md text-xs font-semibold text-black truncate select-none">
                  {storeName || storeId}
                </div>
              </div>
            </div>

            {/* Amount & Payment Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="ui-form-group mb-0">
                <label className="ui-form-label font-medium text-xs text-zinc-700 uppercase tracking-wide mb-1 block">
                  Amount (₹) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                  autoFocus
                  className="ui-input text-sm font-mono font-bold text-black bg-white border border-zinc-300 focus:border-black rounded-md w-full px-3 py-2"
                  disabled={loading}
                />
              </div>

              <div className="ui-form-group mb-0">
                <label className="ui-form-label font-medium text-xs text-zinc-700 uppercase tracking-wide mb-1 block">
                  Payment Type <span className="text-red-500">*</span>
                </label>
                <select
                  value={paymentType}
                  onChange={(e) => setPaymentType(e.target.value as StoreExpensePaymentMethod)}
                  className="ui-select text-xs text-black bg-white border border-zinc-300 focus:border-black rounded-md w-full px-3 py-2 h-10"
                  disabled={loading}
                >
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method.value} value={method.value}>
                      {method.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Date */}
            <div className="ui-form-group mb-0">
              <label className="ui-form-label font-medium text-xs text-zinc-700 uppercase tracking-wide mb-1 block">
                Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="ui-input text-sm font-mono text-black bg-white border border-zinc-300 focus:border-black rounded-md w-full px-3 py-2"
                disabled={loading}
              />
            </div>

            {/* Notes */}
            <div className="ui-form-group mb-0">
              <label className="ui-form-label font-medium text-xs text-zinc-700 uppercase tracking-wide mb-1 block">
                Notes
              </label>
              <textarea
                rows={3}
                placeholder="e.g. Store cleaning, tea/snacks, packing bags, petty cash..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="ui-input text-xs text-black bg-white border border-zinc-300 focus:border-black rounded-md w-full p-3 resize-none"
                disabled={loading}
              />
            </div>
          </div>

          {/* Fixed Footer */}
          <div className="flex items-center justify-end gap-3 px-5 sm:px-6 py-3.5 border-t border-zinc-200 bg-zinc-50 flex-shrink-0">
            <button
              type="button"
              onClick={resetAndClose}
              disabled={loading}
              className="ui-btn ui-btn-outline ui-btn-sm text-xs px-4 py-2 cursor-pointer font-medium text-zinc-700 hover:bg-zinc-100 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="ui-btn ui-btn-grey ui-btn-sm text-xs px-5 py-2 cursor-pointer font-semibold rounded-md flex items-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin text-white" />}
              <span>Save Expense</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
