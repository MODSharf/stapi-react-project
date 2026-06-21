// src/components/PaymentReceiptsListModal.js
import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { getPrintJobPaymentReceipts, getPhotoSessionPaymentReceipts, downloadPaymentReceiptPdf } from '../services/apiService';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { XMarkIcon, DocumentArrowDownIcon } from '@heroicons/react/24/solid';

/**
 * PaymentReceiptsListModal Component
 * A modal to display a list of payment receipts for a specific print job.
 * Allows downloading individual receipts.
 *
 * Props:
 * - isOpen: Boolean to control modal visibility.
 * - onClose: Function to close the modal.
 * - printJobId: The ID of the print job to fetch receipts for.
 */
function PaymentReceiptsListModal({ isOpen, onClose, jobOrSessionId, type }) {
  console.log('PaymentReceiptsListModal rendered');
  const { t } = useTranslation();
  const { authToken } = useAuth();
  const { showToast } = useToast();
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false); // New state for download action

  // Helper function to decode RFC 2047 encoded strings
  const decodeRFC2047 = useCallback((encodedString) => {
    const match = encodedString.match(/=\?([\w-]+)\?([BbQq])\?(.+?)\?=/);
    if (!match) {
      return encodedString; // Not an RFC 2047 encoded string
    }

    const charset = match[1];
    const encoding = match[2].toLowerCase();
    const encodedText = match[3];

    if (encoding === 'b') {
      // Base64 encoding
      try {
        const decoded = atob(encodedText);
        // For UTF-8, we need to convert the byte string to a proper JS string
        // This is a simplified approach, a more robust solution might involve TextDecoder
        return decodeURIComponent(escape(decoded));
      } catch (e) {
        console.error("Error decoding base64:", e);
        return encodedString;
      }
    } else if (encoding === 'q') {
      // Quoted-printable encoding (less common for filenames)
      // This would require more complex decoding logic,
      // for now, we'll just return the encoded string if it's quoted-printable
      return encodedString;
    }
    return encodedString;
  }, []);

  const fetchReceipts = useCallback(async () => {
    if (!authToken || !jobOrSessionId || !type) {
      setError(t('payment_receipts_list_missing_auth_or_id'));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      let data;
      if (type === 'print') {
        data = await getPrintJobPaymentReceipts(jobOrSessionId);
      } else if (type === 'photo') {
        data = await getPhotoSessionPaymentReceipts(jobOrSessionId);
      } else {
        throw new Error(t('payment_receipts_list_invalid_type'));
      }
      setReceipts(data);
    } catch (err) {
      console.error('Error fetching payment receipts:', err);
      setError(t('payment_receipts_list_fetch_error', { error: err.message }));
      showToast(t('payment_receipts_list_fetch_error', { error: err.message }), 'error');
    } finally {
      setLoading(false);
    }
  }, [authToken, jobOrSessionId, type, showToast, t]);

  useEffect(() => {
    if (isOpen) {
      fetchReceipts();
    }
  }, [isOpen, fetchReceipts]);

  const handleDownloadReceipt = useCallback(async (receiptId) => {
    if (!authToken) {
      showToast(t('error_no_auth_token'), 'error');
      return;
    }
    setIsDownloading(true);
    try {
      const response = await downloadPaymentReceiptPdf(receiptId);
      const contentDisposition = response.headers.get('Content-Disposition');
      console.log('DEBUG: Content-Disposition header:', contentDisposition); // Add this line
      let filename = 'receipt.pdf';
      if (contentDisposition) {
        let decodedContentDisposition = contentDisposition;
        if (contentDisposition.includes('=?utf-8?b?')) {
          decodedContentDisposition = decodeRFC2047(contentDisposition);
        }
        const filenameMatch = decodedContentDisposition.match(/filename="(.+)"/);
        if (filenameMatch && filenameMatch.length > 1) {
          filename = filenameMatch[1];
        }
      }
      console.log('Attempting to download PDF:', filename);

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      console.log('Blob created, URL:', url);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none'; // Hide the element
      document.body.appendChild(a);
      console.log('Anchor element created, clicking...');
      a.click();
      document.body.removeChild(a); // Remove after click
      window.URL.revokeObjectURL(url);

      showToast(t('payment_receipts_list_download_success'), 'success');
    } catch (err) {
      console.error('Error downloading receipt:', err);
      showToast(t('payment_receipts_list_download_error', { error: err.message }), 'error');
    } finally {
      setIsDownloading(false);
    }
  }, [authToken, showToast, t, decodeRFC2047]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 relative">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-gray-500 hover:text-gray-700 p-1 rounded-full bg-gray-100 hover:bg-gray-200 transition"
          title={t('close_button')}
        >
          <XMarkIcon className="h-6 w-6" />
        </button>
        <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center border-b pb-3">
          {t('payment_receipts_list_title')}
        </h2>

        {loading && (
          <div className="text-center py-10">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
            <p className="text-gray-700 mt-4">{t('payment_receipts_list_loading')}</p>
          </div>
        )}

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative text-center" role="alert">
            <strong className="font-bold">{t('error_prefix')}</strong>
            <span className="block sm:inline"> {error}</span>
          </div>
        )}

        {!loading && !error && receipts.length === 0 && (
          <div className="text-center py-10 text-gray-600">
            <p className="text-lg">{t('payment_receipts_list_no_receipts')}</p>
          </div>
        )}

        {!loading && !error && receipts.length > 0 && (
          <div className="space-y-4">
            {receipts.map((receipt) => (
              <div key={receipt.id} className="bg-gray-50 p-4 rounded-md shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center">
                <div className="mb-2 sm:mb-0">
                  <p className="text-gray-800 font-semibold">
                    {t('receipt_number_label')}: {receipt.receipt_number || receipt.id}
                  </p>
                  <p className="text-gray-600 text-sm">
                    {t('payment_receipts_list_paid_amount')}: <span className="font-bold">{parseFloat(receipt.paid_amount).toFixed(2)}</span>
                  </p>
                  <p className="text-gray-600 text-sm">
                    {t('payment_receipts_list_payment_date')}: {new Date(receipt.date_issued).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                  <p className="text-gray-600 text-sm">
                    {t('payment_receipts_list_payment_method')}: {receipt.payment_method_display || receipt.payment_method}
                  </p>
                  {receipt.notes && (
                    <p className="text-gray-600 text-sm">
                      {t('payment_receipts_list_notes')}: {receipt.notes}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => handleDownloadReceipt(receipt.id)}
                  className="flex items-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition duration-200 text-sm"
                  title={t('payment_receipts_list_download_receipt_title')}
                  disabled={isDownloading}
                >
                  <DocumentArrowDownIcon className="h-5 w-5 ml-2" />
                  {isDownloading ? t('payment_receipts_list_downloading') : t('payment_receipts_list_download_button')}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default PaymentReceiptsListModal;
