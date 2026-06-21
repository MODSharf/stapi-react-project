// src/components/ClientDetailsModal.js
import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  XMarkIcon, PhoneIcon, EnvelopeIcon, MapPinIcon, DocumentTextIcon,
  CurrencyDollarIcon, PrinterIcon, CameraIcon, ReceiptPercentIcon, BookOpenIcon,
  CalendarDaysIcon, ClockIcon, MapIcon, TagIcon, UserIcon, PhotoIcon,
  CubeIcon, LinkIcon, ClipboardDocumentListIcon, ChatBubbleBottomCenterTextIcon,
  CheckCircleIcon, XCircleIcon, ChatBubbleOvalLeftIcon // For delivered status and WhatsApp
} from '@heroicons/react/24/solid';
import {
  getClientById,
  getClientPrintJobs,
  getClientPaymentReceipts,
  getClientTotalRemainingAmountCombined,
  getClientPhotoSessions,
  downloadPaymentReceiptPdf,
  generatePrintInvoicePdf,
  generatePhotoBookingReceiptPdf,
  generatePhotoInvoicePdf,
  updatePrintJob, // NEW: Import updatePrintJob
  updatePhotoSession, // NEW: Import updatePhotoSession
} from '../services/apiService';
import { useAuth } from '../contexts/AuthContext'; // NEW: Import useAuth
import { useToast } from '../contexts/ToastContext';
import { ChevronDownIcon } from '@heroicons/react/24/solid'; // NEW: For collapsible sections

/**
 * ClientDetailsModal Component
 * Displays detailed information about a specific client,
 * including their print jobs, photo sessions, payment receipts, and total remaining amount.
 * Allows managers to change the status of print jobs and photo sessions directly.
 *
 * Props:
 * - isOpen: Boolean to control modal visibility.
 * - onClose: Function to call when the modal should be closed.
 * - clientId: The ID of the client whose details are to be displayed.
 * - initialTab: (Optional) String, specifies which tab to open initially ('printing' or 'photography'). Defaults to 'printing'.
 */
function ClientDetailsModal({ isOpen, onClose, clientId, initialTab = 'printing' }) {
  const { t } = useTranslation(); // Add this line
  const { authToken, isManager } = useAuth(); // NEW: Get isManager from AuthContext
  const { showToast } = useToast();
  const [clientDetails, setClientDetails] = useState(null);
  const [clientPrintJobs, setClientPrintJobs] = useState([]);
  const [clientPhotoSessions, setClientPhotoSessions] = useState([]);
  const [clientPaymentReceipts, setClientPaymentReceipts] = useState([]);
  const [totalRemainingAmount, setTotalRemainingAmount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [expandedSessions, setExpandedSessions] = useState({}); // NEW: State to manage expanded photo sessions
  const [expandedPrintJobs, setExpandedPrintJobs] = useState({}); // NEW: State to manage expanded print jobs

  // Define status choices (must match backend models.py for values, display names can be custom)
  const PRINT_JOB_STATUS_CHOICES = {
    'pending': t('print_status_pending'),
    'in_progress': t('print_status_in_progress'),
    'completed': t('print_status_completed'),
    'ready_for_delivery': t('print_status_ready_for_delivery'),
    'delivered': t('print_status_delivered'),
    'cancelled': t('print_status_cancelled'),
    'partially_paid': t('print_status_partially_paid'),
  };

  const PHOTO_SESSION_STATUS_CHOICES = {
    'scheduled': t('photo_status_scheduled'),
    'in_progress': t('photo_status_in_progress'),
    'completed': t('photo_status_completed'),
    'delivered': t('photo_status_delivered'),
    'cancelled': t('photo_status_cancelled'),
    'processing': t('photo_status_processing'),
    'ready_for_delivery': t('photo_status_ready_for_delivery'),
    'partially_paid': t('photo_status_partially_paid'),
  };

  const fetchData = useCallback(async () => {
    if (!authToken || !clientId) {
      setError(t('client_details_missing_auth_or_id'));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const details = await getClientById(clientId);
      setClientDetails(details);

      const printJobs = await getClientPrintJobs(clientId);
      setClientPrintJobs(printJobs);

      const photoSessions = await getClientPhotoSessions(clientId);
      setClientPhotoSessions(photoSessions);

      const receipts = await getClientPaymentReceipts(clientId);
      setClientPaymentReceipts(receipts);

      const remainingAmountData = await getClientTotalRemainingAmountCombined(clientId);
      setTotalRemainingAmount(remainingAmountData.total_remaining_amount);

    } catch (err) {
      console.error('Error fetching client details and related data:', err);
      const errorMessage = t('client_details_fetch_error', { error: err.message });
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setLoading(false);
    }
  }, [clientId, showToast, t, authToken]);

  useEffect(() => {
    if (isOpen) {
      fetchData();
      setActiveTab(initialTab);
      setExpandedSessions({}); // Reset expanded state when modal opens
      setExpandedPrintJobs({}); // Reset print jobs expanded state
    } else {
      // Reset state when modal closes
      setClientDetails(null);
      setClientPrintJobs([]);
      setClientPhotoSessions([]);
      setClientPaymentReceipts([]);
      setTotalRemainingAmount(null);
      setError(null);
      setLoading(true);
      setActiveTab('printing'); // Reset to default tab
      setExpandedSessions({}); // Reset expanded state when modal closes
      setExpandedPrintJobs({}); // Reset print jobs expanded state
    }
  }, [isOpen, fetchData, initialTab]);


  

  // NEW: Function to toggle expansion of a photo session
  const toggleSessionExpansion = useCallback((sessionId) => {
    setExpandedSessions(prev => ({
      ...prev,
      [sessionId]: !prev[sessionId]
    }));
  }, []);

  // NEW: Function to toggle expansion of a print job
  const togglePrintJobExpansion = useCallback((jobId) => {
    setExpandedPrintJobs(prev => ({
      ...prev,
      [jobId]: !prev[jobId]
    }));
  }, []);

  const handleDownloadReceipt = useCallback(async (receiptId) => {
    if (!authToken) {
      showToast(t('error_no_auth_token'), 'error');
      return;
    }
    try {
      const response = await downloadPaymentReceiptPdf(receiptId);
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = 'receipt.pdf';
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="(.+)"/);
        if (filenameMatch && filenameMatch.length > 1) {
          filename = filenameMatch[1];
        }
      }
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

      showToast(t('client_details_download_receipt_success'), 'success');
    } catch (err) {
      console.error('Error downloading receipt:', err);
      showToast(t('client_details_download_receipt_error', { error: err.message }), 'error');
    }
  }, [authToken, showToast, t]);

  const handleGeneratePrintFinalInvoice = useCallback(async (printJobId) => {
    if (!authToken) {
      showToast(t('error_no_auth_token'), 'error');
      return;
    }
    try {
      const response = await generatePrintInvoicePdf(printJobId);
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = 'invoice.pdf';
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="(.+)"/);
        if (filenameMatch && filenameMatch.length > 1) {
          filename = filenameMatch[1];
        }
      }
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

      showToast(t('client_details_download_print_invoice_success'), 'success');
    } catch (err) {
      console.error('Error generating final print invoice:', err);
      showToast(t('client_details_download_print_invoice_error', { error: err.message }), 'error');
    }
  }, [authToken, showToast, t]);

  const handleGeneratePhotoBookingReceipt = useCallback(async (sessionId) => {
    if (!authToken) {
      showToast(t('error_no_auth_token'), 'error');
      return;
    }
    try {
      showToast(t('client_details_download_booking_receipt_info'), 'info');
      const response = await generatePhotoBookingReceiptPdf(sessionId);
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = 'booking_receipt.pdf';
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="(.+)"/);
        if (filenameMatch && filenameMatch.length > 1) {
          filename = filenameMatch[1];
        }
      }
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

      showToast(t('client_details_download_booking_receipt_success'), 'success');
    } catch (err) {
      console.error('Error generating photo booking receipt:', err);
      showToast(t('client_details_download_booking_receipt_error', { error: err.message }), 'error');
    }
  }, [authToken, showToast, t]);

  const handleGeneratePhotoFinalInvoice = useCallback(async (sessionId) => {
    if (!authToken) {
      showToast(t('error_no_auth_token'), 'error');
      return;
    }
    try {
      const response = await generatePhotoInvoicePdf(sessionId);
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = 'invoice.pdf';
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="(.+)"/);
        if (filenameMatch && filenameMatch.length > 1) {
          filename = filenameMatch[1];
        }
      }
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

      showToast(t('client_details_download_photo_invoice_success'), 'success');
    } catch (err) {
      console.error('Error generating photo final invoice:', err);
      showToast(t('client_details_download_photo_invoice_error', { error: err.message }), 'error');
    }
  }, [authToken, showToast, t]);

  // NEW: Handle status change for Print Jobs
  const handlePrintJobStatusChange = useCallback(async (jobId, newStatus) => {
    if (!authToken) {
      showToast(t('error_no_auth_token'), 'error');
      return;
    }
    try {
      await updatePrintJob(jobId, { status: newStatus });
      showToast(t('client_details_update_print_status_success'), 'success');
      fetchData(); // Re-fetch all data to update the UI
    } catch (err) {
      console.error('Error updating print job status:', err);
      showToast(t('client_details_update_print_status_error', { error: err.message }), 'error');
    }
  }, [authToken, showToast, fetchData, t]);

  // NEW: Handle status change for Photo Sessions
  const handlePhotoSessionStatusChange = useCallback(async (sessionId, newStatus) => {
    if (!authToken) {
      showToast(t('error_no_auth_token'), 'error');
      return;
    }
    try {
      await updatePhotoSession(sessionId, { status: newStatus });
      showToast(t('client_details_update_photo_status_success'), 'success');
      fetchData(); // Re-fetch all data to update the UI
    } catch (err) {
      console.error('Error updating photo session status:', err);
      showToast(t('client_details_update_photo_status_error', { error: err.message }), 'error');
    }
  }, [authToken, showToast, fetchData, t]);


  // Helper function to get badge classes based on status
  const getStatusBadgeClass = useCallback((status) => {
    switch (status) {
      case 'completed':
      case 'delivered':
        return 'bg-green-100 text-green-800';
      case 'in_progress':
      case 'processing':
      case 'in_shooting':
      case 'raw_material_uploaded':
      case 'in_editing':
      case 'ready_for_review':
      case 'ready_for_printing':
        return 'bg-blue-100 text-blue-800';
      case 'pending':
      case 'scheduled':
        return 'bg-orange-100 text-orange-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      case 'partially_paid':
        return 'bg-purple-100 text-purple-800';
      case 'ready_for_delivery':
        return 'bg-teal-100 text-teal-800';
      case 'not_started':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  }, []);

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        return '-';
      }
      return date.toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch (e) {
      console.error("Error formatting date:", e);
      return '-';
    }
  };

  const formatTime = (timeString) => {
    if (!timeString) return '-';
    return timeString.substring(0, 5);
  };

  const formatPhoneNumberForWhatsApp = (phoneNumber) => {
    // Remove any non-digit characters and ensure it starts with a country code
    // Assuming numbers are stored with country code, e.g., +9665xxxxxxxx
    const digitsOnly = phoneNumber.replace(/\D/g, '');
    // If it starts with 00, replace with +, if it starts with 0, remove it (for local numbers)
    if (digitsOnly.startsWith('00')) {
      return '+' + digitsOnly.substring(2);
    } else if (digitsOnly.startsWith('0') && digitsOnly.length > 9) { // Heuristic for local numbers starting with 0
      // This is a tricky part without knowing the exact country code. Assuming +966 for Saudi Arabia if 05... is used
      // For now, let's just remove leading 0 if it's a long number, assuming country code is handled by user input
      return digitsOnly.substring(1);
    }
    return digitsOnly;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-5xl max-h-[90vh] overflow-y-auto p-6 relative">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-gray-500 hover:text-gray-700 p-1 rounded-full bg-gray-100 hover:bg-gray-200 transition"
          title={t('close_button')}
        >
          <XMarkIcon className="h-6 w-6" />
        </button>
        <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center border-b pb-3">
          {t('client_details_title')}
        </h2>

        {loading && (
          <div className="text-center py-10">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
            <p className="text-gray-700 mt-4">{t('client_details_loading')}</p>
          </div>
        )}

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative text-center" role="alert">
            <strong className="font-bold">{t('error_prefix')}</strong>
            <span className="block sm:inline"> {error}</span>
          </div>
        )}

        {!loading && !error && clientDetails && (
          <div className="space-y-6">
            {/* Client Basic Info */}
            <div className="bg-gray-50 p-4 rounded-md shadow-sm border border-gray-200">
              <p className="text-gray-800 font-semibold text-lg mb-2">{clientDetails.name}</p>
              {clientDetails.phone && (
                <div className="flex items-center text-gray-700 mb-1">
                  <PhoneIcon className="h-5 w-5 text-gray-500 ml-2" />
                  <span>{clientDetails.phone}</span>
                  <a href={`tel:${clientDetails.phone}`} className="mr-2 text-blue-600 hover:underline" title={t('client_details_call_link')}>
                    ({t('client_details_call')})
                  </a>
                  <a 
                    href={`https://wa.me/${formatPhoneNumberForWhatsApp(clientDetails.phone)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 p-1 rounded-full bg-green-500 text-white hover:bg-green-600 transition"
                    title={t('client_details_whatsapp_chat')}
                  >
                    <ChatBubbleOvalLeftIcon className="h-5 w-5" />
                  </a>
                </div>
              )}
              {clientDetails.email && (
                <div className="flex items-center text-gray-700 mb-1">
                  <EnvelopeIcon className="h-5 w-5 text-gray-500 ml-2" />
                  <span>{clientDetails.email}</span>
                  <a href={`mailto:${clientDetails.email}`} className="mr-2 text-blue-600 hover:underline" title={t('client_details_email_link')}>
                    ({t('client_details_email')})
                  </a>
                </div>
              )}
              {clientDetails.address && (
                <div className="flex items-start text-gray-700">
                  <MapPinIcon className="h-5 w-5 text-gray-500 ml-2 mt-1" />
                  <span>{clientDetails.address}</span>
                </div>
              )}
              <div className="border-t border-gray-200 pt-3 mt-3">
                <p className="text-gray-600 text-sm">
                  {t('client_details_created_at')}: {new Date(clientDetails.created_at).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })}
                </p>
              </div>
            </div>

            {/* Total Remaining Amount */}
            {totalRemainingAmount !== null && (
              <div className="bg-yellow-50 p-4 rounded-md shadow-sm border border-yellow-200 flex items-center justify-between">
                <p className="text-yellow-800 font-bold text-lg">
                  {t('client_details_total_remaining')}:
                </p>
                <span className="text-yellow-900 font-extrabold text-xl">
                  {parseFloat(totalRemainingAmount).toFixed(2)} {t('currency_symbol')}
                </span>
              </div>
            )}

            {/* Tabs for Printing and Photography */}
            <div className="flex border-b border-gray-200 mb-4">
              <button
                onClick={() => setActiveTab('printing')}
                className={`py-2 px-4 text-center text-lg font-medium ${activeTab === 'printing' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
              >
                {t('client_details_print_jobs_tab')} ({clientPrintJobs.length})
              </button>
              <button
                onClick={() => setActiveTab('photography')}
                className={`py-2 px-4 text-center text-lg font-medium ${activeTab === 'photography' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
              >
                {t('client_details_photo_sessions_tab')} ({clientPhotoSessions.length})
              </button>
              <button
                onClick={() => setActiveTab('receipts')}
                className={`py-2 px-4 text-center text-lg font-medium ${activeTab === 'receipts' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
              >
                {t('client_details_receipts_tab')} ({clientPaymentReceipts.length})
              </button>
            </div>

            {/* Content based on active tab */}
            {activeTab === 'printing' && (
              <div className="bg-white p-4 rounded-md shadow-md border border-gray-200">
                <h3 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2 flex items-center">
                  <PrinterIcon className="h-6 w-6 ml-2 text-blue-600" />
                  {t('client_details_print_jobs_title')}
                </h3>
                {clientPrintJobs.length === 0 ? (
                  <p className="text-gray-600 text-center py-4">{t('client_details_no_print_jobs')}</p>
                ) : (
                  <div className="max-h-80 overflow-y-auto">
                    {clientPrintJobs.map((job) => {
                      const isExpanded = expandedPrintJobs[job.id];
                      return (
                        <div key={job.id} className="bg-gray-50 p-3 rounded-md mb-3 border border-gray-100">
                          <div 
                            className="flex justify-between items-center cursor-pointer"
                            onClick={() => togglePrintJobExpansion(job.id)}
                          >
                            <h4 className="font-semibold text-gray-800">
                              {t('client_details_job_receipt_number')}: {job.receipt_number || job.id}
                            </h4>
                            <ChevronDownIcon className={`h-5 w-5 text-gray-500 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                          </div>
                          {isExpanded && (
                            <div className="mt-3 space-y-3">
                                {/* Job Details */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3 bg-white rounded-lg border">
                                    <p className="text-gray-700 flex items-center"><CalendarDaysIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_job_delivery_date')}: {formatDate(job.delivery_date)}</p>
                                    <p className="text-gray-700 flex items-center"><UserIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_job_issued_by')}: {job.issued_by_username}</p>
                                    {job.notes && <p className="text-gray-700 flex items-center col-span-2"><ChatBubbleBottomCenterTextIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_job_notes')}: {job.notes}</p>}
                                    {job.design_file_info && <p className="text-gray-700 flex items-center col-span-2"><LinkIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_job_design_file_info')}: {job.design_file_info}</p>}
                                </div>

                                {/* Items List */}
                                <div className="p-3 bg-blue-50 rounded-lg border border-blue-100">
                                    <p className="font-semibold text-gray-700 mb-2">{t('client_details_job_items_title')}:</p>
                                    <ul className="list-disc list-inside text-sm text-gray-700 pl-4">
                                        {job.items.map(item => (
                                            <li key={item.id}>
                                                {item.quantity} x {item.description} ({item.print_type}, {item.size}{item.material ? `, ${item.material}` : ''}) - {parseFloat(item.unit_price).toFixed(2)} {t('currency_symbol')} / {t('unit')}
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                {/* Financial Details */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-3 bg-green-50 rounded-lg border border-green-100">
                                    <p className="text-gray-700 font-semibold flex items-center"><CurrencyDollarIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_job_total')}: {parseFloat(job.total_amount).toFixed(2)} {t('currency_symbol')}</p>
                                    <p className="text-gray-700 font-semibold flex items-center"><CurrencyDollarIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_job_paid')}: {parseFloat(job.paid_amount).toFixed(2)} {t('currency_symbol')}</p>
                                    <p className="text-red-600 font-bold text-lg flex items-center"><CurrencyDollarIcon className="h-5 w-5 text-red-600 ml-2" />{t('client_details_job_remaining')}: {parseFloat(job.remaining_amount).toFixed(2)} {t('currency_symbol')}</p>
                                </div>

                                {/* Status and Actions */}
                                <div className="p-3 bg-yellow-50 rounded-lg border border-yellow-100 flex justify-between items-center">
                                    <div>
                                        <span className="font-semibold text-gray-700 ml-2">{t('client_details_job_status')}:</span>
                                        {isManager ? (
                                            <select
                                                value={job.status}
                                                onChange={(e) => handlePrintJobStatusChange(job.id, e.target.value)}
                                                className="block w-40 mt-1 rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50 text-sm"
                                            >
                                                {Object.entries(PRINT_JOB_STATUS_CHOICES).map(([key, value]) => (
                                                    <option key={key} value={key}>{value}</option>
                                                ))}
                                            </select>
                                        ) : (
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeClass(job.status)}`}>
                                                {job.status_display}
                                            </span>
                                        )}
                                    </div>
                                    {parseFloat(job.remaining_amount) === 0 && (
                                        <button
                                            onClick={() => handleGeneratePrintFinalInvoice(job.id)}
                                            className="p-2 bg-purple-600 text-white rounded-full hover:bg-purple-700 transition"
                                            title={t('client_details_download_print_invoice_title')}
                                        >
                                            <DocumentTextIcon className="h-5 w-5" />
                                        </button>
                                    )}
                                </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'photography' && (
              <div className="bg-white p-4 rounded-md shadow-md border border-gray-200">
                <h3 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2 flex items-center">
                  <CameraIcon className="h-6 w-6 ml-2 text-red-600" />
                  {t('client_details_photo_sessions_title')}
                </h3>
                {clientPhotoSessions.length === 0 ? (
                  <p className="text-gray-600 text-center py-4">{t('client_details_no_photo_sessions')}</p>
                ) : (
                  <div className="max-h-80 overflow-y-auto">
                    {clientPhotoSessions.map((session) => {
                      const isExpanded = expandedSessions[session.id];
                      return (
                        <div key={session.id} className="bg-gray-50 p-3 rounded-md mb-3 border border-gray-100">
                          <div 
                            className="flex justify-between items-center cursor-pointer"
                            onClick={() => toggleSessionExpansion(session.id)}
                          >
                            <h4 className="font-semibold text-gray-800">
                              {t('client_details_session_receipt_number')}: {session.receipt_number || session.id}
                            </h4>
                            <ChevronDownIcon className={`h-5 w-5 text-gray-500 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                          </div>
                          {isExpanded && (
                            <div className="mt-3 space-y-3">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3 bg-white rounded-lg border">
                                    {/* Basic Info */}
                                    <p className="text-gray-700 flex items-center"><UserIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_session_photographer')}: {session.photographer?.name || t('unassigned')}</p>
                                    <p className="text-gray-700 flex items-center"><CalendarDaysIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_session_date')}: {formatDate(session.session_date)}</p>
                                    <p className="text-gray-700 flex items-center"><ClockIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_session_time')}: {formatTime(session.session_time) || '-'}</p>
                                    <p className="text-gray-700 flex items-center"><PhotoIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_session_serial')}: {session.photo_serial_number}</p>
                                    <p className="text-gray-700 flex items-center"><MapIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_session_location')}: {session.location || '-'}</p>
                                    <p className="text-gray-700 flex items-center"><CubeIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_session_package')}: {session.package?.name || t('undefined')}</p>
                                    <p className="text-gray-700 flex items-center col-span-2"><TagIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_session_event_type')}: {session.event_type_display || t('undefined')}</p>
                                </div>

                                {/* Financial Details */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-3 bg-blue-50 rounded-lg border border-blue-100">
                                    <p className="text-gray-700 font-semibold flex items-center"><CurrencyDollarIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_session_total')}: {parseFloat(session.total_amount).toFixed(2)}</p>
                                    <p className="text-gray-700 font-semibold flex items-center"><CurrencyDollarIcon className="h-5 w-5 text-gray-500 ml-2" />{t('client_details_session_paid')}: {parseFloat(session.paid_amount).toFixed(2)}</p>
                                    <p className="text-red-600 font-bold text-lg flex items-center"><CurrencyDollarIcon className="h-5 w-5 text-red-600 ml-2" />{t('client_details_session_remaining')}: {parseFloat(session.remaining_amount).toFixed(2)}</p>
                                </div>

                                {/* Status and Progress */}
                                <div className="p-3 bg-green-50 rounded-lg border border-green-100">
                                    <p className="mb-2">
                                        <span className="font-semibold text-gray-700 ml-2">{t('client_details_session_status')}:</span>
                                        {isManager ? (
                                            <select
                                                value={session.status}
                                                onChange={(e) => handlePhotoSessionStatusChange(session.id, e.target.value)}
                                                className="block w-full mt-1 rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50 text-sm"
                                            >
                                                {Object.entries(PHOTO_SESSION_STATUS_CHOICES).map(([key, value]) => (
                                                    <option key={key} value={key}>{value}</option>
                                                ))}
                                            </select>
                                        ) : (
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeClass(session.status)}`}>
                                                {session.status_display}
                                            </span>
                                        )}
                                    </p>
                                </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'receipts' && (
              <div className="bg-white p-4 rounded-md shadow-md border border-gray-200">
                <h3 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2 flex items-center">
                  <CurrencyDollarIcon className="h-6 w-6 ml-2 text-green-600" />
                  {t('client_details_receipts_title')} ({clientPaymentReceipts.length})
                </h3>
                {clientPaymentReceipts.length === 0 ? (
                  <p className="text-gray-600 text-center py-4">{t('client_details_no_receipts')}</p>
                ) : (
                  <div className="max-h-60 overflow-y-auto">
                    {clientPaymentReceipts.map((receipt) => (
                      <div key={receipt.id} className="border-b border-gray-100 last:border-b-0 py-3 flex justify-between items-center">
                        <div>
                          <p className="font-semibold text-gray-800">
                            {t('client_details_receipt_number')}: {receipt.receipt_number || receipt.id}
                          </p>
                          <p className="text-gray-600 text-sm">
                            {t('client_details_receipt_type')}: {receipt.receipt_type_display}
                          </p>
                          <p className="text-gray-600 text-sm">
                            {t('client_details_receipt_paid')}: {parseFloat(receipt.paid_amount).toFixed(2)}
                          </p>
                          <p className="text-gray-600 text-sm">
                            {t('client_details_receipt_date')}: {new Date(receipt.date_issued).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </p>
                          {receipt.notes && (
                            <p className="text-gray-600 text-sm">
                              {t('client_details_receipt_notes')}: {receipt.notes}
                            </p>
                          )}
                        </div>
                        <button
                          onClick={() => handleDownloadReceipt(receipt.id)}
                          className="p-2 bg-green-600 text-white rounded-full hover:bg-green-700 transition"
                          title={t('client_details_download_receipt_title')}
                        >
                          <DocumentTextIcon className="h-5 w-5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {!loading && !error && !clientDetails && (
          <div className="text-center py-10 text-gray-600">
            <p className="text-lg">{t('client_details_not_found')}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default ClientDetailsModal;
