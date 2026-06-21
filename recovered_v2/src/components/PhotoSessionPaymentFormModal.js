// src/components/PhotoSessionPaymentFormModal.js
import React, { useState, useEffect, useCallback } from 'react';
import { XMarkIcon } from '@heroicons/react/24/solid';
import { getPhotoSessionById, addPaymentToPhotoSession } from '../services/apiService'; // استخدام دوال جلسات التصوير
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from 'react-i18next';

/**
 * PhotoSessionPaymentFormModal Component
 * A modal form to add a new payment for a specific photo session.
 * It fetches the photo session details to display current amounts and remaining balance.
 *
 * Props:
 * - isOpen: Boolean to control modal visibility.
 * - onClose: Function to call when the modal should be closed.
 * - photoSessionId: The ID of the photo session to which the payment is being added.
 * - onPaymentSuccess: Function to call after a successful payment to refresh data.
 */
function PhotoSessionPaymentFormModal({ isOpen, onClose, photoSessionId, onPaymentSuccess }) {
  const { authToken } = useAuth();
  const { showToast } = useToast();
  const { t } = useTranslation();

  const [photoSessionDetails, setPhotoSessionDetails] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash'); // Default payment method
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch photo session details when the modal opens or photoSessionId changes
  useEffect(() => {
    if (isOpen && photoSessionId && authToken) {
      const fetchDetails = async () => {
        setLoading(true);
        setError(null);
        try {
          const data = await getPhotoSessionById(photoSessionId);
          setPhotoSessionDetails(data);
          // Set payment amount to remaining amount by default, ensuring it's a number
          // Use parseFloat to convert to number, and handle potential NaN with || 0
          setPaymentAmount(parseFloat(data.remaining_amount || 0).toFixed(2));
        } catch (err) {
          console.error('Error fetching photo session details for payment:', err);
          const errorMessage = t('photo_session_payment_form_modal_fetch_error', { error: err.message });
          setError(errorMessage);
          showToast(errorMessage, 'error');
        } finally {
          setLoading(false);
        }
      };
      fetchDetails();
    } else {
      // Reset state when modal closes
      setPhotoSessionDetails(null);
      setPaymentAmount('');
      setPaymentMethod('cash');
      setNotes('');
      setError(null);
    }
  }, [isOpen, photoSessionId, showToast, t, authToken]);

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    if (!authToken) {
      showToast(t('error_no_auth_token'), 'error');
      setIsSubmitting(false);
      return;
    }

    // Ensure paymentAmount is a valid number
    const parsedPaymentAmount = parseFloat(paymentAmount);
    if (isNaN(parsedPaymentAmount) || parsedPaymentAmount <= 0) {
      setError(t('photo_session_payment_form_modal_invalid_amount_error'));
      setIsSubmitting(false);
      return;
    }

    if (photoSessionDetails) {
      const remaining = parseFloat(photoSessionDetails.remaining_amount || 0);
      if (parsedPaymentAmount > remaining) {
        const errorMessage = t('photo_session_payment_form_modal_amount_exceeds_remaining_error', { paid: parsedPaymentAmount.toFixed(2), remaining: remaining.toFixed(2) });
        setError(errorMessage);
        setIsSubmitting(false);
        return;
      }
    }


    try {
      const paymentData = {
        amount: parsedPaymentAmount, // Use the parsed amount
        payment_method: paymentMethod,
        notes: notes,
      };
      await addPaymentToPhotoSession(photoSessionId, paymentData);
      onPaymentSuccess(); // Notify parent component of success
    } catch (err) {
      console.error('Error adding payment:', err);
      const errorMessage = t('photo_session_payment_form_modal_add_payment_error', { error: err.message });
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setIsSubmitting(false);
    }
  }, [paymentAmount, paymentMethod, notes, authToken, photoSessionId, photoSessionDetails, onPaymentSuccess, showToast, t]);

  if (!isOpen) return null;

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
          className="absolute top-3 right-3 text-gray-500 hover:text-gray-700 p-1 rounded-full bg-gray-100 hover:bg-gray-200 transition"
          title={t('close_button')}
        >
          <XMarkIcon className="h-6 w-6" />
        </button>

        <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">{t('photo_session_payment_form_modal_title')}</h2>

        {loading && (
          <div className="text-center py-5">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gray-900 mx-auto"></div>
            <p className="text-gray-700 mt-3">{t('photo_session_payment_form_modal_loading_details')}</p>
          </div>
        )}

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4 text-center" role="alert">
            <strong className="font-bold">{t('error_prefix')}</strong>
            <span className="block sm:inline"> {error}</span>
          </div>
        )}

        {!loading && photoSessionDetails && (
          <div className="mb-6 bg-blue-50 p-4 rounded-md border border-blue-200">
            <p className="text-gray-700 mb-2">
              <span className="font-semibold">{t('photo_session_payment_form_modal_session_number')}:</span> {photoSessionDetails.receipt_number}
            </p>
            <p className="text-gray-700 mb-2">
              <span className="font-semibold">{t('photo_session_payment_form_modal_client')}:</span> {photoSessionDetails.client?.name || t('unknown')}
            </p>
            <p className="text-gray-700 mb-2">
              <span className="font-semibold">{t('photo_session_payment_form_modal_total_amount')}:</span>{' '}
              <span className="font-bold text-blue-600">{parseFloat(photoSessionDetails.total_amount || 0).toFixed(2)}</span>
            </p>
            <p className="text-gray-700 mb-2">
              <span className="font-semibold">{t('photo_session_payment_form_modal_paid_amount_previously')}:</span>{' '}
              <span className="font-bold text-green-600">{parseFloat(photoSessionDetails.paid_amount || 0).toFixed(2)}</span>
            </p>
            <p className="text-lg font-bold text-red-600">
              <span className="font-semibold">{t('photo_session_payment_form_modal_remaining_amount')}:</span> {parseFloat(photoSessionDetails.remaining_amount || 0).toFixed(2)}
            </p>
          </div>
        )}

        {!loading && !photoSessionDetails && !error && (
          <div className="text-center py-5 text-gray-600">
            <p>{t('photo_session_payment_form_modal_cannot_fetch_details')}</p>
          </div>
        )}

        {!loading && photoSessionDetails && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Payment Amount */}
            <div>
              <label htmlFor="paymentAmount" className="block text-sm font-medium text-gray-700 mb-1">
                {t('photo_session_payment_form_modal_payment_amount')} <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                id="paymentAmount"
                name="paymentAmount"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-lg"
                step="0.01"
                min="0.01"
                required
                placeholder={t('photo_session_payment_form_modal_amount_placeholder')}
                disabled={loading}
              />
            </div>

            {/* Payment Method */}
            <div>
              <label htmlFor="paymentMethod" className="block text-sm font-medium text-gray-700 mb-1">
                {t('photo_session_payment_form_modal_payment_method')} <span className="text-red-500">*</span>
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

            {/* Notes */}
            <div>
              <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-1">
                {t('photo_session_payment_form_modal_notes_optional')}
              </label>
              <textarea
                id="notes"
                name="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows="3"
                className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder={t('photo_session_payment_form_modal_notes_placeholder')}
                disabled={loading}
              ></textarea>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className={`w-full flex justify-center items-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white ${
                isSubmitting ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500'
              } transition duration-300`}
            >
              {isSubmitting ? (
                <svg className="animate-spin h-5 w-5 text-white mr-3" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              ) : null}
              {t('photo_session_payment_form_modal_submit_button')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default PhotoSessionPaymentFormModal;
