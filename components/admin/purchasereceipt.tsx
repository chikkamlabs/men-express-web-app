'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Receipt,
  UploadCloud,
  RefreshCw,
  Trash2,
  Loader2,
  AlertCircle,
  ExternalLink,
  Download,
  ImageOff,
  Check,
} from 'lucide-react';
import {
  uploadPurchaseReceiptImage,
  resolvePurchaseReceiptUrl,
} from '@/lib/purchasesStore';

interface PurchaseReceiptProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: 'upload' | 'view';
  purchaseId?: string;
  receiptUrl?: string | null;
  onReceiptUploaded?: (url: string | null) => void;
}

export default function PurchaseReceiptModal({
  isOpen,
  onClose,
  mode = 'view',
  purchaseId,
  receiptUrl,
  onReceiptUploaded,
}: PurchaseReceiptProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [resolvedUrl, setResolvedUrl] = useState<string>('');
  const [resolvingUrl, setResolvingUrl] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Resolve existing Supabase receiptUrl (handles private or public bucket)
  useEffect(() => {
    let ignore = false;
    if (!isOpen) return;

    setSelectedFile(null);
    setErrorMessage('');
    setImageError(false);

    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(null);
    }

    if (receiptUrl) {
      setResolvingUrl(true);
      setImageLoading(true);
      resolvePurchaseReceiptUrl(receiptUrl).then((url) => {
        if (!ignore) {
          setResolvedUrl(url || receiptUrl);
          setResolvingUrl(false);
        }
      });
    } else {
      setResolvedUrl('');
      setResolvingUrl(false);
      setImageLoading(false);
    }

    return () => {
      ignore = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, receiptUrl]);

  // Clean up object URL on unmount
  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  if (!isOpen) return null;

  const displayImageUrl = localPreviewUrl || resolvedUrl;

  const handleClose = () => {
    if (uploading) return;
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(null);
    }
    setSelectedFile(null);
    setErrorMessage('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please select a valid image file (JPEG, PNG, WebP, etc.).');
      return;
    }

    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
    }

    setSelectedFile(file);
    setLocalPreviewUrl(URL.createObjectURL(file));
    setImageError(false);
    setImageLoading(false);
    setErrorMessage('');
  };

  const handleRemoveSelected = () => {
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(null);
    }
    setSelectedFile(null);
    setResolvedUrl('');
    setErrorMessage('');
    setImageError(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onReceiptUploaded?.(null);
  };

  const handleConfirmUpload = async () => {
    if (!selectedFile) {
      // No new file chosen; keep existing uploaded URL if present
      if (receiptUrl) {
        handleClose();
      } else {
        setErrorMessage('Please choose a receipt image to upload.');
      }
      return;
    }

    setUploading(true);
    setErrorMessage('');

    try {
      const { publicUrl, error } = await uploadPurchaseReceiptImage(
        selectedFile,
        purchaseId
      );

      if (error || !publicUrl) {
        setErrorMessage(
          error?.message || 'Failed to upload receipt image to purchase_records bucket.'
        );
        setUploading(false);
        return;
      }

      onReceiptUploaded?.(publicUrl);
      setUploading(false);
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
        setLocalPreviewUrl(null);
      }
      setSelectedFile(null);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred during upload.';
      setErrorMessage(msg);
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-zinc-200 overflow-hidden flex flex-col max-h-[90vh] my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 sm:px-6 py-4 bg-zinc-50 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-black text-white rounded-lg flex-shrink-0">
              <Receipt className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-black tracking-tight flex items-center gap-2">
                <span>{mode === 'upload' ? 'Upload Purchase Receipt' : 'Purchase Receipt'}</span>
                {purchaseId && (
                  <span className="font-mono text-xs px-2 py-0.5 bg-zinc-200 text-zinc-800 rounded font-semibold">
                    {purchaseId}
                  </span>
                )}
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {mode === 'upload'
                  ? 'Upload or change the invoice / receipt image in purchase_records'
                  : 'Stored supplier invoice receipt image'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {mode === 'view' && resolvedUrl && !imageError && (
              <a
                href={resolvedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ui-btn ui-btn-outline ui-btn-sm p-2 text-zinc-600 hover:text-black border-zinc-300 hover:bg-zinc-100 rounded-md cursor-pointer"
                title="Open full size in new tab"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
            <button
              type="button"
              onClick={handleClose}
              disabled={uploading}
              className="ui-btn ui-btn-ghost ui-btn-sm p-1.5 text-zinc-500 hover:text-black hover:bg-zinc-200 rounded-md cursor-pointer"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 bg-zinc-100/60 flex flex-col items-center justify-center relative">
          {errorMessage && (
            <div className="w-full mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {mode === 'upload' ? (
            !displayImageUrl ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[240px] border-2 border-dashed border-zinc-300 hover:border-black rounded-xl p-6 flex flex-col items-center justify-center gap-2 bg-white hover:bg-zinc-50 transition-colors cursor-pointer text-center group"
              >
                <UploadCloud className="w-10 h-10 text-zinc-400 group-hover:text-black transition-colors" />
                <span className="text-sm font-semibold text-zinc-800 group-hover:text-black">
                  Click to choose purchase receipt image
                </span>
                <span className="text-xs text-zinc-500">
                  PNG, JPG, WebP &bull; Uploads to purchase_records bucket
                </span>
              </button>
            ) : (
              <div className="w-full flex flex-col items-center gap-3">
                <div className="w-full flex items-center justify-center bg-white border border-zinc-200 rounded-lg p-3 min-h-[220px] relative">
                  {(resolvingUrl || imageLoading) && !localPreviewUrl && !imageError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/80 z-10 gap-2">
                      <Loader2 className="w-7 h-7 animate-spin text-zinc-600" />
                      <span className="text-xs text-zinc-500">Loading receipt preview...</span>
                    </div>
                  )}
                  {imageError ? (
                    <div className="p-6 text-center flex flex-col items-center gap-2">
                      <ImageOff className="w-8 h-8 text-zinc-400" />
                      <p className="text-xs text-zinc-600">Preview unavailable, you can still replace the image.</p>
                    </div>
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={displayImageUrl}
                      alt="Purchase receipt preview"
                      onLoad={() => setImageLoading(false)}
                      onError={() => {
                        setImageLoading(false);
                        setImageError(true);
                      }}
                      className="max-h-[52vh] w-auto max-w-full object-contain rounded"
                    />
                  )}
                </div>

                <div className="w-full flex items-center justify-between gap-2 bg-white border border-zinc-200 rounded-lg px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-black truncate">
                      {selectedFile ? selectedFile.name : 'Uploaded purchase receipt'}
                    </p>
                    <p className="text-[11px] text-zinc-500 font-mono">
                      {selectedFile
                        ? `${(selectedFile.size / 1024).toFixed(1)} KB • Ready to upload`
                        : 'Saved in purchase_records'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      className="ui-btn ui-btn-outline ui-btn-sm text-xs px-3 py-1.5 text-black border-zinc-300 hover:bg-zinc-100 rounded-md cursor-pointer inline-flex items-center gap-1.5 font-medium"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Change</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveSelected}
                      disabled={uploading}
                      className="ui-btn ui-btn-outline ui-btn-sm text-xs px-2.5 py-1.5 text-red-600 hover:text-red-700 border-red-200 hover:bg-red-50 rounded-md cursor-pointer"
                      title="Remove receipt"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )
          ) : !receiptUrl ? (
            <div className="p-10 text-center flex flex-col items-center justify-center gap-2 min-h-[240px]">
              <ImageOff className="w-10 h-10 text-zinc-400" />
              <p className="text-sm font-semibold text-zinc-700">No Receipt Uploaded</p>
              <p className="text-xs text-zinc-500 max-w-sm">
                No receipt image was uploaded when this purchase was created.
              </p>
            </div>
          ) : (
            <div className="w-full min-h-[260px] flex items-center justify-center relative">
              {(resolvingUrl || imageLoading) && !imageError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-100/80 z-10 gap-2">
                  <Loader2 className="w-8 h-8 animate-spin text-zinc-600" />
                  <span className="text-xs text-zinc-500 font-medium">Loading receipt image...</span>
                </div>
              )}

              {imageError ? (
                <div className="p-8 text-center flex flex-col items-center justify-center gap-2">
                  <ImageOff className="w-10 h-10 text-zinc-400" />
                  <p className="text-sm font-semibold text-zinc-700">Unable to load receipt image</p>
                  <p className="text-xs text-zinc-500 max-w-sm">
                    The receipt image could not be loaded or permissions are restricted.
                  </p>
                  {resolvedUrl && (
                    <a
                      href={resolvedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 text-xs font-semibold text-black underline"
                    >
                      Try opening direct link
                    </a>
                  )}
                </div>
              ) : (
                resolvedUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={resolvedUrl}
                    alt={`Receipt for ${purchaseId || 'Purchase'}`}
                    onLoad={() => setImageLoading(false)}
                    onError={() => {
                      setImageLoading(false);
                      setImageError(true);
                    }}
                    className="max-h-[65vh] w-auto max-w-full object-contain rounded-lg shadow-sm border border-zinc-200 bg-white"
                  />
                )
              )}
            </div>
          )}
        </div>

        {/* Fixed Footer */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-t border-zinc-200 bg-zinc-50 flex-shrink-0 text-xs">
          <span className="text-zinc-500 truncate mr-3">
            {mode === 'upload'
              ? 'Stored in purchase_records bucket'
              : receiptUrl
              ? 'Purchase invoice receipt from purchase_records'
              : 'No receipt attached'}
          </span>

          <div className="flex items-center gap-2 flex-shrink-0">
            {mode === 'upload' ? (
              <>
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={uploading}
                  className="ui-btn ui-btn-outline ui-btn-sm text-xs px-4 py-2 text-zinc-700 hover:bg-zinc-100 border-zinc-300 rounded-md cursor-pointer font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmUpload}
                  disabled={uploading || (!selectedFile && !receiptUrl)}
                  className="ui-btn ui-btn-primary ui-btn-sm text-xs px-5 py-2 bg-black text-white hover:bg-zinc-800 rounded-md cursor-pointer font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                      <span>Uploading...</span>
                    </>
                  ) : selectedFile ? (
                    <>
                      <UploadCloud className="w-3.5 h-3.5 text-white" />
                      <span>{receiptUrl ? 'Upload New Receipt' : 'Upload Receipt'}</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5 text-white" />
                      <span>Done</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                {resolvedUrl && !imageError && (
                  <a
                    href={resolvedUrl}
                    download={`receipt_${purchaseId || 'purchase'}.jpg`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ui-btn ui-btn-outline ui-btn-sm text-xs px-3 py-1.5 text-zinc-700 hover:text-black border-zinc-300 hover:bg-zinc-100 rounded-md cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="ui-btn ui-btn-primary ui-btn-sm text-xs px-4 py-1.5 cursor-pointer font-semibold bg-black text-white hover:bg-zinc-800 rounded-md"
                >
                  Close
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
