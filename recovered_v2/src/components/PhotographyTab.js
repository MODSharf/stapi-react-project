// src/components/PhotographyTab.js
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getPhotoSessions,
  deletePhotoSession,
  getPhotoSessionById,
  generatePhotoInvoicePdf,
  generatePhotoBookingReceiptPdf,
} from '../services/apiService';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import ConfirmationModal from './ConfirmationModal';
import PhotoSessionForm from './PhotoSessionForm';
import PhotoSessionPaymentFormModal from './PhotoSessionPaymentFormModal';
import PaymentReceiptsListModal from './PaymentReceiptsListModal';
import QuickPassportModal from './QuickPassportModal'; // NEW

import {
  PlusCircleIcon,
  PencilIcon,
  TrashIcon,
  CurrencyDollarIcon,
  DocumentDuplicateIcon,
  ReceiptPercentIcon,
  MagnifyingGlassIcon,
  TableCellsIcon,
  ListBulletIcon,
  BookOpenIcon,
  CameraIcon, // NEW
} from '@heroicons/react/24/solid';

// Custom hook for debouncing a value
function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

function PhotographyTab({ onViewClientDetails }) {
  const { t, i18n } = useTranslation();
  const { authToken, userRoles, loadingAuth, userPermissions } = useAuth();
  const { showToast } = useToast();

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

  const [photoSessions, setPhotoSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebounce(searchTerm, 500); // Debounce for 500ms
  const prevSearchTermRef = useRef(debouncedSearchTerm);

  const [viewMode, setViewMode] = useState('list');

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [initialSessionData, setInitialSessionData] = useState(null);

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedSessionForPayment, setSelectedSessionForPayment] = useState(null);

  const [showReceiptsListModal, setShowReceiptsListModal] = useState(false);
  const [selectedSessionForReceipts, setSelectedSessionForReceipts] = useState(null);

  const [showConfirmDeleteModal, setShowConfirmDeleteModal] = useState(false);
  const [sessionToDeleteId, setSessionToDeleteId] = useState(null);
  const [showQuickPassportModal, setShowQuickPassportModal] = useState(false); // NEW

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [nextPage, setNextPage] = useState(null);
  const [prevPage, setPrevPage] = useState(null);
  const [totalCount, setTotalCount] = useState(0);

  const hasRole = (role) => userRoles.includes(role);

  const hasPermission = (permission) => userPermissions.includes(permission);

  const getFinancialStatusDisplay = useCallback((status) => {
    const statusMap = {
      paid: t('financial_status_paid'),
      unpaid: t('financial_status_unpaid'),
      partially_paid: t('financial_status_partially_paid'),
      overpaid: t('financial_status_overpaid')
    };
    return statusMap[status] || status;
  }, [t]);

  const fetchPhotoSessions = useCallback(async (page = 1) => {
    if (!authToken) {
      setError(t('error_no_auth_token'));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await getPhotoSessions({ search: debouncedSearchTerm, page });
      const sessions = data.results || data;
      const sessionsWithStatus = sessions.map(session => ({...session, financial_status: getFinancialStatusDisplay(session.financial_status)}))
      setPhotoSessions(sessionsWithStatus);
      setTotalCount(data.count || sessions.length);
      setNextPage(data.next);
      setPrevPage(data.previous);
      setCurrentPage(page);
      setTotalPages(data.count ? Math.ceil(data.count / 10) : 1); // Assuming 10 items per page, adjust if dynamic

    } catch (err) {
      setError(t('photography_tab_fetch_error', { error: err.message }));
      showToast(t('photography_tab_fetch_error', { error: err.message }), 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearchTerm, showToast, t, getFinancialStatusDisplay, authToken]); // Dependency on debouncedSearchTerm

  useEffect(() => {
    const isNewSearch = prevSearchTermRef.current !== debouncedSearchTerm;
    const pageToFetch = isNewSearch ? 1 : currentPage;

    if (isNewSearch && currentPage !== 1) {
        // If it's a new search and we are not on page 1, we need to reset the page.
        // This will trigger a re-render and this effect will run again.
        setCurrentPage(1);
    } else {
        // Otherwise, we are good to fetch.
        if (!loadingAuth && authToken) {
            fetchPhotoSessions(pageToFetch);
        }
    }

    // Update the ref for the next run
    prevSearchTermRef.current = debouncedSearchTerm;

}, [loadingAuth, authToken, fetchPhotoSessions, debouncedSearchTerm, currentPage]);


  const handleSessionSaved = useCallback(() => {
    setShowAddForm(false);
    setEditingSessionId(null);
    setInitialSessionData(null);
    fetchPhotoSessions(); // This will fetch page 1 and set currentPage to 1
    showToast(t('photography_tab_save_success'), 'success');
  }, [fetchPhotoSessions, showToast, t]);

  const handleEditPhotoSession = useCallback(async (sessionId) => {
    if (!authToken) {
      showToast(t('error_no_auth_token'), 'error');
      return;
    }
    try {
      const sessionData = await getPhotoSessionById(sessionId);
      setInitialSessionData(sessionData);
      setEditingSessionId(sessionId);
      setShowAddForm(true);
    } catch (err) {
      showToast(t('photography_tab_fetch_edit_error', { error: err.message }), 'error');
    }
  }, [showToast, t, authToken]);

  const confirmDeletePhotoSession = useCallback((sessionId) => {
    setSessionToDeleteId(sessionId);
    setShowConfirmDeleteModal(true);
  }, []);

  const handleDeletePhotoSession = useCallback(async () => {
    if (!authToken || !sessionToDeleteId) {
      showToast(t('error_no_auth_token_or_session_id'), 'error');
      return;
    }
    setLoading(true);
    try {
      await deletePhotoSession(sessionToDeleteId);
      showToast(t('photography_tab_delete_success'), 'success');
      fetchPhotoSessions();
    } catch (err) {
      showToast(t('photography_tab_delete_error', { error: err.message }), 'error');
    } finally {
      setLoading(false);
      setShowConfirmDeleteModal(false);
      setSessionToDeleteId(null);
    }
  }, [sessionToDeleteId, fetchPhotoSessions, showToast, t, authToken]);

  const handleAddPayment = useCallback((session) => {
    setSelectedSessionForPayment(session);
    setShowPaymentModal(true);
  }, []);

  const handlePaymentSuccess = useCallback(() => {
    setShowPaymentModal(false);
    setSelectedSessionForPayment(null);
    fetchPhotoSessions();
    showToast(t('payment_added_success'), 'success');
  }, [fetchPhotoSessions, showToast, t]);

  const handleClosePaymentModal = useCallback(() => {
    setShowPaymentModal(false);
    setSelectedSessionForPayment(null);
  }, []);

  const handleViewReceipts = useCallback((session) => {
    setSelectedSessionForReceipts(session);
    setShowReceiptsListModal(true);
  }, []);

  const handleCloseReceiptsListModal = useCallback(() => {
    setShowReceiptsListModal(false);
    setSelectedSessionForReceipts(null);
  }, []);

  const handleGenerateBookingReceipt = useCallback(async (sessionId) => {
    if (!authToken) {
      showToast(t('error_no_auth_token_login'), 'error');
      return;
    }
    try {
      showToast(t('photography_tab_downloading_booking_receipt'), 'info');
      const response = await generatePhotoBookingReceiptPdf(sessionId);
      const contentDisposition = response.headers.get('Content-Disposition');
      console.log('DEBUG: handleGenerateBookingReceipt - Content-Disposition header:', contentDisposition);
      let filename = 'booking_receipt.pdf';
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
      console.log('DEBUG: handleGenerateBookingReceipt - Extracted filename:', filename);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none'; // Hide the element
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a); // Remove after click
      window.URL.revokeObjectURL(url);

      showToast(t('photography_tab_download_booking_receipt_success'), 'success');
    } catch (err) {
      showToast(t('photography_tab_download_booking_receipt_error', { error: err.message }), 'error');
    }
  }, [showToast, t, decodeRFC2047, authToken]);


  const handleGenerateInvoice = useCallback(async (sessionId) => {
    if (!authToken) {
      showToast(t('error_no_auth_token_login'), 'error');
      return;
    }
    try {
      const response = await generatePhotoInvoicePdf(sessionId);
      const contentDisposition = response.headers.get('Content-Disposition');
      console.log('DEBUG: handleGenerateInvoice - Content-Disposition header:', contentDisposition);
      let filename = 'invoice.pdf';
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
      console.log('DEBUG: handleGenerateInvoice - Extracted filename:', filename);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none'; // Hide the element
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a); // Remove after click
      window.URL.revokeObjectURL(url);

      showToast(t('photography_tab_download_invoice_success'), 'success');
    } catch (err) {
      showToast(t('photography_tab_download_invoice_error', { error: err.message }), 'error');
    }
  }, [showToast, t, decodeRFC2047, authToken]);


  const getStatusColorClass = useCallback((status) => {
    switch (status) {
      case 'delivered':
        return 'text-green-600';
      case 'in_shooting':
      case 'in_editing':
      case 'in_printing':
        return 'text-blue-600';
      case 'scheduled':
        return 'text-orange-500';
      case 'ready_for_delivery':
        return 'text-teal-600';
      case 'cancelled':
        return 'text-red-600';
      default:
        return 'text-gray-700';
    }
  }, []);

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString(i18n.language, { year: 'numeric', month: 'long', day: 'numeric' });
  };

  const formatTime = (timeString) => {
    if (!timeString) return '-';
    return timeString.substring(0, 5);
  };


  return (
    <div className="p-6 bg-white rounded-lg shadow-md" dir={i18n.dir()}>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-semibold text-gray-800">{t('photography_tab_title')}</h2>
        <div className="flex items-center space-x-4 space-x-reverse">
          <div className="relative">
            <input
              type="text"
              placeholder={t('photography_tab_search_placeholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="p-3 pl-10 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 w-64"
            />
            <MagnifyingGlassIcon className="h-5 w-5 text-gray-400 absolute right-3 top-1/2 transform -translate-y-1/2" />
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-md transition-colors ${viewMode === 'list' ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
              title={t('view_as_list')}
            >
              <ListBulletIcon className="h-5 w-5" />
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`p-2 rounded-md transition-colors ${viewMode === 'cards' ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
              title={t('view_as_cards')}
            >
              <TableCellsIcon className="h-5 w-5" />
            </button>
          </div>
          <button
            onClick={() => {
              setShowAddForm(true);
              setEditingSessionId(null);
              setInitialSessionData(null);
            }}
            className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-full shadow-lg flex items-center transition duration-300 transform hover:scale-105"
          >
            <PlusCircleIcon className="h-6 w-6 ml-2" />
            {t('photography_tab_add_new_session')}
          </button>
          <button
            onClick={() => setShowQuickPassportModal(true)}
            className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-3 px-6 rounded-full shadow-lg flex items-center transition duration-300 transform hover:scale-105"
          >
            <CameraIcon className="h-6 w-6 ml-2" />
            {t('quick_passport_button')}
          </button>
        </div>
      </div>

      {showAddForm && (
        <div className="mb-6 p-4 bg-gray-50 rounded-lg shadow-inner">
          <PhotoSessionForm
            onSessionSaved={handleSessionSaved}
            sessionId={editingSessionId}
            initialData={initialSessionData}
            isManager={hasRole('manager')}
          />
        </div>
      )}

      {loading && (
        <div className="text-center py-10">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="text-gray-700 mt-4">{t('photography_tab_loading')}</p>
        </div>
      )}

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative text-center" role="alert">
          <strong className="font-bold">{t('error_prefix')}</strong>
          <span className="block sm:inline"> {error}</span>
        </div>
      )}

      {!loading && !error && photoSessions.length === 0 && (
        <div className="text-center py-10 text-gray-600">
          <p className="text-lg">{t('photography_tab_no_sessions')}</p>
          <p className="text-md mt-2">{t('photography_tab_add_first_session')}</p>
        </div>
      )}

      {!loading && !error && photoSessions.length > 0 && (
        <>
          {viewMode === 'cards' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {photoSessions.map((session) => (
                <div key={session.id} className="bg-gray-50 rounded-lg shadow-md p-6 border border-gray-200 flex flex-col justify-between">
                  <div>
                    <h3 className="text-xl font-bold text-gray-800 mb-2">
                      {t('session_number', { id: session.receipt_number || session.id })}
                    </h3>
                    <p className="text-gray-700 mb-1">
                      <span className="font-semibold">{t('client_label')}:</span>{' '}
                      <button
                        onClick={() => onViewClientDetails(session.client.id, 'photography')}
                        className="text-blue-600 hover:underline"
                        title={t('view_client_details')}
                      >
                        {session.client.name}
                      </button>
                    </p>
                    <p className="text-gray-700 mb-1">
                      <span className="font-semibold">{t('package_label')}:</span>{' '}
                      {session.package ? session.package.name : t('unspecified')}
                    </p>
                    <p className="text-gray-700 mb-1">
                      <span className="font-semibold">{t('photographer_label')}:</span>{' '}
                      {session.photographer ? session.photographer.name : t('unassigned')}
                    </p>
                    <p className="text-gray-700 mb-1">
                      <span className="font-semibold">{t('date_label')}:</span>{' '}
                      {formatDate(session.session_date)}
                      {session.session_time && ` - ${formatTime(session.session_time)}`}
                    </p>
                    <p className="text-gray-700 mb-1">
                      <span className="font-semibold">{t('total_amount_label')}:</span> {parseFloat(session.total_amount).toFixed(2)}
                      <span className="ml-4 font-semibold">{t('paid_amount_label')}:</span> {parseFloat(session.paid_amount).toFixed(2)}
                      <span className="ml-4 font-semibold text-red-600">{t('remaining_amount_label')}:</span> {parseFloat(session.remaining_amount).toFixed(2)}
                    </p>
                    <p className={`text-lg font-semibold ${getStatusColorClass(session.status)}`}>
                      {t('status_label')}: {session.status_display}
                    </p>
                    {session.event_type_display && (
                      <p className="text-gray-700 text-sm mb-1">
                        <span className="font-semibold">{t('event_type_label')}:</span> {session.event_type_display}
                      </p>
                    )}
                    {session.final_delivery_date && (
                      <p className="text-gray-700 text-sm mb-1">
                        <span className="font-semibold">{t('final_delivery_date_label')}:</span> {formatDate(session.final_delivery_date)}
                      </p>
                    )}
                    {session.num_digital_photos_delivered > 0 && (
                      <p className="text-gray-700 text-sm mb-1">
                        <span className="font-semibold">{t('digital_photos_delivered_label')}:</span> {session.num_digital_photos_delivered}
                      </p>
                    )}
                    {session.num_printed_photos_delivered > 0 && (
                      <p className="text-gray-700 text-sm mb-1">
                        <span className="font-semibold">{t('printed_photos_delivered_label')}:</span> {session.num_printed_photos_delivered}
                      </p>
                    )}
                    {session.photo_serial_number && (
                      <p className="text-gray-700 text-sm mb-1">
                        <span className="font-semibold">{t('photo_serial_number_label')}:</span> {session.photo_serial_number}
                      </p>
                    )}
                    {session.final_gallery_link && (
                      <p className="text-gray-700 text-sm mb-1">
                        <span className="font-semibold">{t('final_gallery_link_label')}:</span>{' '}
                        <a href={session.final_gallery_link} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline truncate">
                          {session.final_gallery_link}
                        </a>
                      </p>
                    )}
                    {session.financial_status && (
                      <p className="text-gray-700 text-sm mb-1">
                        <span className="font-semibold">{t('financial_status_label')}:</span> {session.financial_status}
                      </p>
                    )}
                    {session.agreement_notes && (
                      <p className="text-gray-700 text-sm mb-1">
                        <span className="font-semibold">{t('agreement_notes_label')}:</span> {session.agreement_notes}
                      </p>
                    )}
                    {session.notes && (
                      <p className="text-gray-600 text-sm mt-2">
                        <span className="font-semibold">{t('general_notes_label')}:</span> {session.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex justify-end gap-2 mt-4 border-t pt-4 border-gray-200">
                    {(hasRole('manager') || hasRole('accountant')) && parseFloat(session.remaining_amount) > 0 && (
                      <button
                        onClick={() => handleAddPayment(session)}
                        className="p-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition"
                        title={t('add_payment_title')}
                      >
                        <CurrencyDollarIcon className="h-5 w-5" />
                      </button>
                    )}
                    <button
                      onClick={() => handleViewReceipts(session)}
                      className="p-2 bg-gray-600 text-white rounded-full hover:bg-gray-700 transition"
                      title={t('view_receipts_title')}
                    >
                      <DocumentDuplicateIcon className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => handleGenerateBookingReceipt(session.id)}
                      className="p-2 bg-yellow-500 text-white rounded-full hover:bg-yellow-600 transition"
                      title={t('download_booking_receipt_title')}
                    >
                      <BookOpenIcon className="h-5 w-5" />
                    </button>
                    {hasPermission('print.view_photosession') && parseFloat(session.remaining_amount) === 0 && (
                      <button
                        onClick={() => handleGenerateInvoice(session.id)}
                        className="p-2 bg-purple-600 text-white rounded-full hover:bg-purple-700 transition"
                        title={t('download_final_invoice_title')}
                      >
                        <ReceiptPercentIcon className="h-5 w-5" />
                      </button>
                    )}
                    <button
                      onClick={() => handleEditPhotoSession(session.id)}
                      className="p-2 text-yellow-600 hover:text-yellow-900 transition"
                      title={t('edit_title')}
                    >
                      <PencilIcon className="h-5 w-5" />
                    </button>
                    {hasRole('manager') && (
                      <button
                        onClick={() => confirmDeletePhotoSession(session.id)}
                        className="p-2 text-red-600 hover:text-red-900 transition"
                        title={t('delete_title')}
                      >
                        <TrashIcon className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full bg-white border border-gray-200 rounded-lg shadow-sm">
                <thead className="bg-gray-200">
                  <tr>
                    <th className="py-3 px-4 text-right text-sm font-semibold text-gray-600 uppercase tracking-wider">
                      {t('session_number_header')}
                    </th>
                    <th className="py-3 px-4 text-right text-sm font-semibold text-gray-600 uppercase tracking-wider">
                      {t('client_header')}
                    </th>
                    <th className="py-3 px-4 text-right text-sm font-semibold text-gray-600 uppercase tracking-wider">
                      {t('package_header')}
                    </th>
                    <th className="py-3 px-4 text-right text-sm font-semibold text-gray-600 uppercase tracking-wider">
                      {t('photographer_header')}
                    </th>
                    <th className="py-3 px-4 text-right text-sm font-semibold text-gray-600 uppercase tracking-wider">
                      {t('date_time_header')}
                    </th>
                    <th className="py-3 px-4 text-right text-sm font-semibold text-gray-600 uppercase tracking-wider">
                      {t('event_type_header')}
                    </th>
                    <th className="py-3 px-4 text-right text-sm font-semibold text-gray-600 uppercase tracking-wider">
                      {t('amount_header')}
                    </th>
                    <th className="py-3 px-4 text-right text-sm font-semibold text-gray-600 uppercase tracking-wider">
                      {t('status_header')}
                    </th>
                    <th className="py-3 px-4 text-right text-sm font-semibold text-gray-600 uppercase tracking-wider">
                      {t('financial_status_header')}
                    </th>
                    <th className="py-3 px-4 text-right text-sm font-semibold text-gray-600 uppercase tracking-wider">
                      {t('final_delivery_date_header')}
                    </th>
                    <th className="py-3 px-4 text-right text-sm font-semibold text-gray-600 uppercase tracking-wider">
                      {t('actions_header')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {photoSessions.map((session) => (
                    <tr key={session.id} className="hover:bg-gray-50 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap text-gray-800">
                        {session.receipt_number || session.id}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          onClick={() => onViewClientDetails(session.client.id, 'photography')}
                          className="text-blue-600 hover:underline"
                          title={t('view_client_details')}
                        >
                          {session.client.name}
                        </button>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-gray-700">
                        {session.package ? session.package.name : t('unspecified')}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-gray-700">
                        {session.photographer ? session.photographer.name : t('unassigned')}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-gray-700">
                        {formatDate(session.session_date)}
                        {session.session_time && ` - ${formatTime(session.session_time)}`}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-gray-700">
                        {session.event_type_display || '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-gray-700">
                        {parseFloat(session.total_amount).toFixed(2)} / {parseFloat(session.paid_amount).toFixed(2)} / <span className="text-red-600 font-bold">{parseFloat(session.remaining_amount).toFixed(2)}</span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`font-semibold ${getStatusColorClass(session.status)}`}>
                          {session.status_display}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-gray-700">
                        {session.financial_status || '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-gray-700">
                        {formatDate(session.final_delivery_date) || '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-left">
                        <div className="flex items-center gap-2">
                          {(hasRole('manager') || hasRole('accountant')) && parseFloat(session.remaining_amount) > 0 && (
                            <button
                              onClick={() => handleAddPayment(session)}
                              className="text-blue-600 hover:text-blue-900"
                              title={t('add_payment_title')}
                            >
                              <CurrencyDollarIcon className="h-5 w-5" />
                            </button>
                          )}
                          <button
                            onClick={() => handleViewReceipts(session)}
                            className="text-gray-600 hover:text-gray-900"
                            title={t('view_receipts_title')}
                          >
                            <DocumentDuplicateIcon className="h-5 w-5" />
                          </button>
                          <button
                            onClick={() => handleGenerateBookingReceipt(session.id)}
                            className="text-yellow-500 hover:text-yellow-700"
                            title={t('download_booking_receipt_title')}
                          >
                            <BookOpenIcon className="h-5 w-5" />
                          </button>
                          {hasPermission('print.view_photosession') && parseFloat(session.remaining_amount) === 0 && (
                            <button
                              onClick={() => handleGenerateInvoice(session.id)}
                              className="text-purple-600 hover:text-purple-900"
                              title={t('download_final_invoice_title')}
                            >
                              <ReceiptPercentIcon className="h-5 w-5" />
                            </button>
                          )}
                          <button
                            onClick={() => handleEditPhotoSession(session.id)}
                            className="text-yellow-600 hover:text-yellow-900"
                            title={t('edit_title')}
                          >
                            <PencilIcon className="h-5 w-5" />
                          </button>
                          {hasRole('manager') && (
                            <button
                              onClick={() => confirmDeletePhotoSession(session.id)}
                              className="text-red-600 hover:text-red-900"
                              title={t('delete_title')}
                            >
                              <TrashIcon className="h-5 w-5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex justify-between items-center mt-6">
              <button
                onClick={() => fetchPhotoSessions(currentPage - 1)}
                disabled={!prevPage}
                className="bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-4 rounded-l disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('previous_page')}
              </button>
              <div className="text-center">
                <p className="text-gray-700">
                  {t('page_indicator', { currentPage, totalPages })}
                </p>
                <p className="text-sm text-gray-500">
                  {t('total_sessions_count', { count: totalCount })}
                </p>
              </div>
              <button
                onClick={() => fetchPhotoSessions(currentPage + 1)}
                disabled={!nextPage}
                className="bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-4 rounded-r disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('next_page')}
              </button>
            </div>
          )}
        </>
      )}

      <ConfirmationModal
        isOpen={showConfirmDeleteModal}
        onClose={() => setShowConfirmDeleteModal(false)}
        onConfirm={handleDeletePhotoSession}
        title={t('confirm_delete_title')}
        message={t('photography_tab_confirm_delete_message')}
        confirmButtonText={t('delete_button')}
        confirmButtonColorClass="bg-red-600 hover:bg-red-700"
      />

      {showPaymentModal && selectedSessionForPayment && (
        <PhotoSessionPaymentFormModal
          isOpen={showPaymentModal}
          onClose={handleClosePaymentModal}
          photoSessionId={selectedSessionForPayment.id}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      {showReceiptsListModal && selectedSessionForReceipts && (
        <PaymentReceiptsListModal
          isOpen={showReceiptsListModal}
          onClose={handleCloseReceiptsListModal}
          jobOrSessionId={selectedSessionForReceipts.id}
          type="photo"
        />
      )}

      {showQuickPassportModal && (
        <QuickPassportModal
          isOpen={showQuickPassportModal}
          onClose={() => setShowQuickPassportModal(false)}
          onSave={() => {
              fetchPhotoSessions();
              setShowQuickPassportModal(false);
          }}
        />
      )}
    </div>
  );
}

export default PhotographyTab;
