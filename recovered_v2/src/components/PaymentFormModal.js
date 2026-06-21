// src/components/PaymentFormModal.js
import React, { useState, useEffect, useCallback } from 'react';
import { XMarkIcon } from '@heroicons/react/24/solid';
import { getPrintJob, addPaymentToPrintJob } from '../services/apiService';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from 'react-i18next';

function PaymentFormModal({ isOpen, onClose, printJobId, onPaymentSuccess }) {
  const { authToken } = useAuth();
  const { showToast } = useToast();
  const { t } = useTranslation();

  const [printJobDetails, setPrintJobDetails] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDetails = async () => {
      if (isOpen && printJobId && authToken) {
        setLoading(true);
        setError(null);
        try {
          const data = await getPrintJob(printJobId);
          setPrintJobDetails(data);
          setPaymentAmount(data.remaining_amount ? parseFloat(data.remaining_amount).toFixed(2) : '');
        } catch (err) {
          console.error('Error fetching print job details for payment:', err);
          const errorMessage = t('payment_form_modal_fetch_error', { error: err.message });
          setError(errorMessage);
          showToast(errorMessage, 'error');
        } finally {
          setLoading(false);
        }
      } else {
        setPrintJobDetails(null);
        setPaymentAmount('');
        setPaymentMethod('cash');
        setNotes('');
        setError(null);
      }
    };
    fetchDetails();
  }, [isOpen, printJobId, showToast, t, authToken]);

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    setError(null);

    if (!authToken) {
      showToast(t('error_no_auth_token'), 'error');
      return;
    }
    if (!printJobId) {
      showToast(t('payment_form_modal_no_job_or_session_error'), 'error');
      return;
    }
    if (parseFloat(paymentAmount) <= 0 || isNaN(parseFloat(paymentAmount))) {
      setError(t('payment_form_modal_invalid_amount_error'));
      showToast(t('payment_form_modal_invalid_amount_error'), 'error');
      return;
    }
    if (printJobDetails && parseFloat(paymentAmount) > parseFloat(printJobDetails.remaining_amount)) {
      const errorMessage = t('payment_form_modal_amount_exceeds_remaining_error', { paid: parseFloat(paymentAmount).toFixed(2), remaining: parseFloat(printJobDetails.remaining_amount).toFixed(2) });
      setError(errorMessage);
      showToast(errorMessage, 'error');
      return;
    }

    setLoading(true);
    try {
      const paymentData = {
        amount: parseFloat(paymentAmount),
        payment_method: paymentMethod,
        notes: notes,
      };
      await addPaymentToPrintJob(printJobId, paymentData);
      showToast(t('payment_form_modal_success_message'), 'success');
      onPaymentSuccess();
      onClose();
    } catch (err) {
      console.error('Error adding payment:', err);
      const errorMessage = t('payment_form_modal_add_payment_error', { error: err.message });
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setLoading(false);
    }
  }, [authToken, printJobId, paymentAmount, paymentMethod, notes, printJobDetails, onPaymentSuccess, onClose, showToast, t]);

  if (!isOpen) {
    return null;
  }

  const paymentMethods = [
    { value: 'cash', label: t('payment_method_cash') },
    { value: 'bankak', label: t('payment_method_bankak') },
    { value: 'check', label: t('payment_method_check') },
    { value: 'bank_transfer', label: t('payment_method_bank_transfer') },
    { value: 'other', label: t('payment_method_other') },
  ];

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6 relative">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-gray-500 hover:text-gray-700 transition duration-200"
          title={t('close_button')}
        >
          <XMarkIcon className="h-6 w-6" />
        </button>
        <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">{t('payment_form_modal_title')}</h2>

        {loading && !printJobDetails && (
          <div className="text-center py-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto"></div>
            <p className="text-gray-700 mt-2">{t('payment_form_modal_loading_details')}</p>
          </div>
        )}

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
            <strong className="font-bold">{t('error_prefix')}</strong>
            <span className="block sm:inline"> {error}</span>
          </div>
        )}

        {printJobDetails && (
          <div className="mb-6 bg-gray-50 p-4 rounded-md border border-gray-200">
            <p className="text-gray-700 mb-2">
              <span className="font-semibold">{t('payment_form_modal_job_number')}:</span> {printJobDetails.receipt_number || printJobDetails.id}
            </p>
            <p className="text-gray-700 mb-2">
              <span className="font-semibold">{t('payment_form_modal_client')}:</span> {printJobDetails.client?.name || t('unknown')}
            </p>
            <p className="text-gray-700 mb-2">
              <span className="font-semibold">{t('payment_form_modal_total_amount')}:</span>{' '}
              <span className="font-bold text-blue-600">{parseFloat(printJobDetails.total_amount).toFixed(2)}</span>
            </p>
            <p className="text-gray-700 mb-2">
              <span className="font-semibold">{t('payment_form_modal_paid_amount_previously')}:</span>{' '}
              <span className="font-bold text-green-600">{parseFloat(printJobDetails.paid_amount).toFixed(2)}</span>
            </p>
            <p className="text-gray-700 mb-2">
              <span className="font-semibold">{t('payment_form_modal_remaining_amount')}:</span>{' '}
              <span className="font-bold text-red-600">{parseFloat(printJobDetails.remaining_amount).toFixed(2)}</span>
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="paymentAmount" className="block text-sm font-medium text-gray-700 mb-1">
              {t('payment_form_modal_new_payment_amount')} <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              id="paymentAmount"
              name="paymentAmount"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              step="0.01"
              min="0.01"
              required
              className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-lg"
              placeholder={t('payment_form_modal_amount_placeholder')}
              disabled={loading}
            />
          </div>

          <div>
            <label htmlFor="paymentMethod" className="block text-sm font-medium text-gray-700 mb-1">
              {t('payment_form_modal_payment_method')} <span className="text-red-500">*</span>
            </label>
            <select
              id="paymentMethod"
              name="paymentMethod"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              required
              className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              disabled={loading}
            >
              {paymentMethods.map((method) => (
                <option key={method.value} value={method.value}>
                  {method.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-1">
              {t('payment_form_modal_notes_optional')}
            </label>
            <textarea
              id="notes"
              name="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows="3"
              className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder={t('payment_form_modal_notes_placeholder')}
              disabled={loading}
            ></textarea>
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`w-full flex justify-center items-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white ${
              loading ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500'
            } transition duration-300`}
          >
            {loading ? (
              <svg className="animate-spin h-5 w-5 text-white mr-3" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            ) : null}
            {loading ? t('payment_form_modal_submitting') : t('payment_form_modal_submit_button')}
          </button>
        </form>
      </div>
    </div>
  );
}

export default PaymentFormModal;
