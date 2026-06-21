// src/components/PrintJobsTab.js
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import PrintJobForm from './PrintJobForm';
import PaymentFormModal from './PaymentFormModal';
import PaymentReceiptsListModal from './PaymentReceiptsListModal';
import ConfirmationModal from './ConfirmationModal';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getPrintJobs, getPrintJob, deletePrintJob, generatePrintInvoicePdf, generatePrintDeliveryLabelPdf, getClients, getGeneric } from '../services/apiService';

import {
  PlusCircleIcon,  TableCellsIcon,
  ListBulletIcon,
  CurrencyDollarIcon,
  ReceiptPercentIcon,
  DocumentDuplicateIcon,
  PencilIcon,
  TrashIcon,
  TruckIcon,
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

function PrintJobsTab({ onViewClientDetails }) {
  const { t, i18n } = useTranslation();
  const { authToken, isManager, loadingAuth, userRoles, userPermissions } = useAuth();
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

  const [printJobs, setPrintJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebounce(searchTerm, 500); // Debounce for 500ms
  const prevSearchTermRef = useRef(debouncedSearchTerm);
  const [viewMode, setViewMode] = useState('list');

  const [formState, setFormState] = useState({ 
    isOpen: false, 
    jobId: null, 
    initialData: null 
  });

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedJobForPayment, setSelectedJobForPayment] = useState(null);

  const [showReceiptsListModal, setShowReceiptsListModal] = useState(false);
  const [selectedJobForReceipts, setSelectedJobForReceipts] = useState(null);

  const [showConfirmDeleteModal, setShowConfirmDeleteModal] = useState(false);
  const [jobToDeleteId, setJobToDeleteId] = useState(null);

  const [selectedPrintJobForReceipts, setSelectedPrintJobForReceipts] = useState(null);
  const [selectedPrintJobForPayment, setSelectedPrintJobForPayment] = useState(null);

  const [showDeliveryLabelModal, setShowDeliveryLabelModal] = useState(false);
  const [selectedJobForLabel, setSelectedJobForLabel] = useState(null);
  const [labelData, setLabelData] = useState({
    recipient_name: '',
    recipient_phone: '',
    delivery_method: '',
    is_fragile: false
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [nextPage, setNextPage] = useState(null);
  const [prevPage, setPrevPage] = useState(null);
  const [totalCount, setTotalCount] = useState(0);

  const hasRole = (role) => userRoles.includes(role);

  const hasPermission = (permission) => userPermissions.includes(permission);

  const getStatusBadgeClasses = useCallback((status) => {
    switch (status) {
      case 'completed':
      case 'delivered':
        return 'bg-green-100 text-green-800';
      case 'in_progress':
      case 'in_printing':
      case 'in_packaging':
        return 'bg-blue-100 text-blue-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'ready_for_delivery':
        return 'bg-teal-100 text-teal-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  }, []);

  const getFinancialStatusDisplay = useCallback((status) => {
    const statusMap = {
      paid: t('financial_status_paid'),
      unpaid: t('financial_status_unpaid'),
      partially_paid: t('financial_status_partially_paid'),
      overpaid: t('financial_status_overpaid')
    };
    return statusMap[status] || status;
  }, [t]);

  const fetchPrintJobs = useCallback(async (page = 1) => {
    if (!authToken) {
      setError(t('error_no_auth_token'));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await getPrintJobs({ search: debouncedSearchTerm, page });
      const jobs = data.results || data;
      const jobsWithStatus = jobs.map(job => ({...job, financial_status: getFinancialStatusDisplay(job.financial_status)}))
      setPrintJobs(jobsWithStatus);
      setTotalCount(data.count || jobs.length);
      setNextPage(data.next);
      setPrevPage(data.previous);
      setCurrentPage(page);
      setTotalPages(data.count ? Math.ceil(data.count / 10) : 1); // Assuming 10 items per page
    } catch (err) {
      setError(t('print_jobs_tab_fetch_error', { error: err.message }));
      showToast(t('print_jobs_tab_fetch_error', { error: err.message }), 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearchTerm, showToast, t, getFinancialStatusDisplay, authToken]);

  useEffect(() => {
    const isNewSearch = prevSearchTermRef.current !== debouncedSearchTerm;
    const pageToFetch = isNewSearch ? 1 : currentPage;

    if (isNewSearch && currentPage !== 1) {
        setCurrentPage(1);
    } else {
        if (!loadingAuth && authToken) {
            fetchPrintJobs(pageToFetch);
        }
    }

    prevSearchTermRef.current = debouncedSearchTerm;

}, [loadingAuth, authToken, fetchPrintJobs, debouncedSearchTerm, currentPage]);

  const handleAddPrintJobClick = useCallback(async () => {
    setLoading(true);
    try {
        const [clientsData, descriptions, types, sizes, materials] = await Promise.all([
            getClients(),
            getGeneric('description-options'),
            getGeneric('type-options'),
            getGeneric('size-options'),
            getGeneric('material-options'),
        ]);

        const formInitialData = {
            details: null, // No details for a new job
            clients: clientsData.results || clientsData || [],
            descriptionOptions: descriptions.results || descriptions || [],
            typeOptions: types.results || types || [],
            sizeOptions: sizes.results || sizes || [],
            materialOptions: materials.results || materials || [],
        };

        setFormState({ isOpen: true, jobId: null, initialData: formInitialData });

    } catch (err) {
        showToast(t('print_jobs_tab_fetch_edit_error', { error: err.message }), 'error');
    } finally {
        setLoading(false);
    }
}, [authToken, showToast, t]);

  const handlePrintJobSaved = () => {
    setFormState({ isOpen: false, jobId: null, initialData: null });
    fetchPrintJobs(); // Refetches page 1
  };

  const handleCancel = () => {
    setFormState({ isOpen: false, jobId: null, initialData: null });
  };

  const handleEditPrintJob = useCallback(async (jobId) => {
    if (!authToken) {
        showToast(t('error_no_auth_token_login'), 'error');
        return;
    }
    setLoading(true);
    try {
        const [jobDetails, clientsData, descriptions, types, sizes, materials] = await Promise.all([
            jobId ? getPrintJob(jobId) : Promise.resolve(null),
            getClients(),
            getGeneric('description-options'),
            getGeneric('type-options'),
            getGeneric('size-options'),
            getGeneric('material-options'),
        ]);

        const formInitialData = {
            details: jobDetails,
            clients: clientsData.results || clientsData || [],
            descriptionOptions: descriptions.results || descriptions || [],
            typeOptions: types.results || types || [],
            sizeOptions: sizes.results || sizes || [],
            materialOptions: materials.results || materials || [],
        };

        setFormState({ isOpen: true, jobId: jobId, initialData: formInitialData });

    } catch (err) {
        showToast(t('print_jobs_tab_fetch_edit_error', { error: err.message }), 'error');
    } finally {
        setLoading(false);
    }
}, [authToken, showToast, t]);

  const confirmDelete = useCallback((jobId) => {
    setJobToDeleteId(jobId);
    setShowConfirmDeleteModal(true);
  }, []);

  const handleDeletePrintJob = useCallback(async () => {
    if (!jobToDeleteId) return;

    if (!authToken) {
      showToast(t('error_no_auth_token_login'), 'error');
      setShowConfirmDeleteModal(false);
      return;
    }
    setLoading(true);
    try {
      await deletePrintJob(jobToDeleteId);
      showToast(t('print_jobs_tab_delete_success'), 'success');
      fetchPrintJobs();
    } catch (err) {
      showToast(t('print_jobs_tab_delete_error', { error: err.message }), 'error');
    } finally {
      setLoading(false);
      setShowConfirmDeleteModal(false);
      setJobToDeleteId(null);
    }
  }, [jobToDeleteId, fetchPrintJobs, showToast, t, authToken]);

  const handleGenerateFinalInvoice = useCallback(async (printJobId) => {
    if (!authToken) {
      showToast(t('error_no_auth_token_login'), 'error');
      return;
    }
    try {
      const response = await generatePrintInvoicePdf(printJobId);
      const contentDisposition = response.headers.get('Content-Disposition');
      console.log('DEBUG: handleGenerateFinalInvoice - Content-Disposition header:', contentDisposition);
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
      console.log('DEBUG: handleGenerateFinalInvoice - Extracted filename:', filename);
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

      showToast(t('print_jobs_tab_invoice_success'), 'success');
    } catch (err) {
      showToast(t('print_jobs_tab_download_booking_receipt_error', { error: err.message }), 'error');
    }
  }, [showToast, t, decodeRFC2047, authToken]);

  const handleOpenDeliveryLabelModal = useCallback((job) => {
    setSelectedJobForLabel(job);
    setLabelData({
      recipient_name: job.client?.name || '',
      recipient_phone: job.client?.phone || '',
      delivery_method: '',
      is_fragile: false
    });
    setShowDeliveryLabelModal(true);
  }, []);

  const handleGenerateDeliveryLabel = useCallback(async () => {
    if (!authToken || !selectedJobForLabel) return;
    try {
      const response = await generatePrintDeliveryLabelPdf(selectedJobForLabel.id, labelData);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DeliveryLabel_${selectedJobForLabel.receipt_number}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      showToast(t('delivery_label_generated_success') || 'تم إنشاء بطاقة التسليم بنجاح', 'success');
      setShowDeliveryLabelModal(false);
    } catch (err) {
      showToast(t('delivery_label_generated_error', { error: err.message }) || 'فشل إنشاء بطاقة التسليم', 'error');
    }
  }, [authToken, selectedJobForLabel, labelData, showToast, t]);

  const handleViewReceiptsList = useCallback((job) => {
    setSelectedPrintJobForReceipts(job);
    setShowReceiptsListModal(true);
  }, []);

  const handleCloseReceiptsListModal = useCallback(() => {
    setShowReceiptsListModal(false);
    setSelectedPrintJobForReceipts(null);
  }, []);


  const handleSearchChange = useCallback((e) => {
    setSearchTerm(e.target.value);
  }, []);

  const handleAddPaymentClick = useCallback((job) => {
    setSelectedPrintJobForPayment(job);
    setShowPaymentModal(true);
  }, []);

  const handleClosePaymentModal = useCallback(() => {
    setShowPaymentModal(false);
    setSelectedPrintJobForPayment(null);
  }, []);

  const handlePaymentSuccess = useCallback(() => {
    fetchPrintJobs();
    handleClosePaymentModal();
  }, [fetchPrintJobs, handleClosePaymentModal]);

  const formatDate = (dateString) => {
    if (!dateString) return t('unspecified');
    try {
      return new Date(dateString).toLocaleDateString(i18n.language, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch (e) {
      return dateString;
    }
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen" dir={i18n.dir()}>
      {formState.isOpen ? (
        <PrintJobForm
          onPrintJobSaved={handlePrintJobSaved}
          onCancel={handleCancel}
          printJobId={formState.jobId}
          initialData={formState.initialData}
          isManager={isManager}
        />
      ) : (
        <>
          <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
            <h2 className="text-3xl font-extrabold text-gray-900">{t('print_jobs_tab_title')}</h2>
            <div className="flex flex-col md:flex-row gap-3 w-full md:w-auto">
              <input
                type="text"
                placeholder={t('print_jobs_tab_search_placeholder')}
                value={searchTerm}
                onChange={handleSearchChange}
                className="p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 w-full md:w-64"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-3 rounded-md shadow-sm transition duration-200 ${
                    viewMode === 'grid' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                  title={t('view_as_cards')}
                >
                  <TableCellsIcon className="h-5 w-5" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-3 rounded-md shadow-sm transition duration-200 ${
                    viewMode === 'list' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                  title={t('view_as_list')}
                >
                  <ListBulletIcon className="h-5 w-5" />
                </button>
              </div>
              <button
                onClick={handleAddPrintJobClick}
                className="flex items-center justify-center px-6 py-3 bg-blue-600 text-white font-semibold rounded-md shadow-md hover:bg-blue-700 transition duration-300 ease-in-out transform hover:scale-105"
              >
                <PlusCircleIcon className="h-5 w-5 ml-2" />
                {t('print_jobs_tab_add_new')}
              </button>
            </div>
          </div>

          {loading && (
            <div className="text-center py-10">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
              <p className="text-gray-700 mt-4">{t('print_jobs_tab_loading')}</p>
            </div>
          )}

          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative text-center" role="alert">
              <strong className="font-bold">{t('error_prefix')}</strong>
              <span className="block sm:inline"> {error}</span>
            </div>
          )}

          {!loading && !error && printJobs.length === 0 && (
            <div className="text-center py-10 text-gray-600">
              <p className="text-xl">{t('print_jobs_tab_no_jobs')}</p>
              <p className="mt-2">{t('print_jobs_tab_add_first')}</p>
            </div>
          )}

          {!loading && !error && printJobs.length > 0 && (
            viewMode === 'grid' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {printJobs.map((job) => (
                  <div key={job.id} className="bg-white rounded-lg shadow-lg hover:shadow-xl transition-shadow duration-300 overflow-hidden">
                    <div className="p-6">
                      <h3 className="text-xl font-bold text-gray-800 mb-2 truncate">
                        {t('job_number', { id: job.receipt_number || job.id })}
                      </h3>
                      <p className="text-gray-700 mb-1">
                        <span className="font-semibold">{t('client_label')}:</span>{' '}
                        {job.client ? (
                          <button
                            onClick={() => onViewClientDetails(job.client.id)}
                            className="text-blue-600 hover:text-blue-800 font-semibold underline focus:outline-none"
                            title={t('view_client_details_for', { name: job.client.name })}
                          >
                            {job.client.name}
                          </button>
                        ) : (
                          t('unknown')
                        )}
                      </p>
                      {job.items && job.items.length > 0 && (
                        <div className="mb-2">
                          <span className="font-semibold">{t('items_label')}:</span>
                          <ul className="list-disc list-inside text-sm ml-2">
                            {job.items.map((item, itemIndex) => (
                              <li key={itemIndex} className="text-gray-600">
                                {item.quantity} x {item.description} ({item.print_type_display}, {item.size_display}{item.material_display ? `, ${item.material_display}` : ''}) - {parseFloat(item.total_price).toFixed(2)}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      <p className="text-gray-700 mb-1">
                        <span className="font-semibold">{t('total_amount_label')}:</span> {parseFloat(job.total_amount).toFixed(2)}
                      </p>
                      <p className="text-gray-700 mb-1">
                        <span className="font-semibold">{t('paid_amount_label')}:</span> {parseFloat(job.paid_amount).toFixed(2)}
                      </p>
                      <p className="text-gray-700 mb-1">
                        <span className="font-semibold">{t('remaining_amount_label')}:</span> {parseFloat(job.remaining_amount).toFixed(2)}
                      </p>
                      <p className="text-gray-700 mb-1">
                        <span className="font-semibold">{t('delivery_date_label')}:</span> {formatDate(job.delivery_date)}
                      </p>
                      <p className="text-gray-700 mb-1">
                        <span className="font-semibold">{t('status_label')}:</span>{' '}
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusBadgeClasses(job.status)}`}>
                          {job.status_display}
                        </span>
                      </p>
                      {job.notes && (
                        <p className="text-gray-700 mb-1">
                          <span className="font-semibold">{t('notes_label')}:</span> {job.notes}
                        </p>
                      )}
                      {job.design_file_info && (
                        <p className="text-gray-700 mb-1">
                          <span className="font-semibold">{t('design_file_info_label')}:</span> {job.design_file_info}
                        </p>
                      )}
                    </div>
                    <div className="bg-gray-100 p-4 flex justify-end gap-3 border-t border-gray-200">
                      {parseFloat(job.remaining_amount) > 0 && (
                        <button
                          onClick={() => handleAddPaymentClick(job)}
                          className="flex items-center px-3 py-1.5 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition duration-200 text-sm"
                          title={t('add_payment_title')}
                        >
                          <CurrencyDollarIcon className="h-4 w-4 ml-1" />
                          {t('payment_button')}
                        </button>
                      )}
                      <button
                        onClick={() => handleViewReceiptsList(job)}
                        className="flex items-center px-3 py-1.5 bg-indigo-500 text-white rounded-md hover:bg-indigo-600 transition duration-200 text-sm"
                        title={t('view_receipts_title')}
                      >
                        <DocumentDuplicateIcon className="h-4 w-4 ml-1" />
                        {t('receipts_button')}
                      </button>
                      <button
                        onClick={() => handleOpenDeliveryLabelModal(job)}
                        className="flex items-center px-3 py-1.5 bg-green-600 text-white rounded-md hover:bg-green-700 transition duration-200 text-sm"
                        title={t('delivery_label_button') || 'بطاقة تسليم'}
                      >
                        <TruckIcon className="h-4 w-4 ml-1" />
                        {t('delivery_label_button') || 'بطاقة تسليم'}
                      </button>                      {hasPermission('print.view_printjob') && parseFloat(job.remaining_amount) === 0 && (
                        <button
                          onClick={() => handleGenerateFinalInvoice(job.id)}
                          className="flex items-center px-3 py-1.5 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition duration-200 text-sm"
                          title={t('final_invoice_title')}
                        >
                          <ReceiptPercentIcon className="h-4 w-4 ml-1" />
                          {t('invoice_button')}
                        </button>
                      )}
                      <button
                        onClick={() => handleEditPrintJob(job.id)}
                        className="flex items-center px-3 py-1.5 bg-yellow-500 text-white rounded-md hover:bg-yellow-600 transition duration-200 text-sm"
                        title={t('edit_title')}
                      >
                        <PencilIcon className="h-4 w-4 ml-1" />
                        {t('edit_button')}
                      </button>
                      <button
                        onClick={() => confirmDelete(job.id)}
                        className="flex items-center px-3 py-1.5 bg-red-500 text-white rounded-md hover:bg-red-600 transition duration-200 text-sm"
                        title={t('delete_title')}
                      >
                        <TrashIcon className="h-4 w-4 ml-1" />
                        {t('delete_button')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white shadow-lg rounded-lg overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('job_number_header')}
                      </th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('client_header')}
                      </th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('items_header')}
                      </th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('total_amount_header')}
                      </th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('paid_amount_header')}
                      </th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('remaining_amount_header')}
                      </th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('delivery_date_header')}
                      </th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('status_header')}
                      </th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('design_file_info_header')}
                      </th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('actions_header')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {printJobs.map((job) => (
                      <tr key={job.id} className="even:bg-gray-50 hover:bg-gray-100">
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {job.receipt_number || job.id}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {job.client ? (
                            <button
                              onClick={() => onViewClientDetails(job.client.id)}
                              className="text-blue-600 hover:text-blue-800 font-semibold underline focus:outline-none"
                              title={t('view_client_details_for', { name: job.client.name })}
                            >
                              {job.client.name}
                            </button>
                          ) : (
                            t('unknown')
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {job.items && job.items.length > 0 ? (
                            <ul className="list-disc list-inside text-xs">
                              {job.items.map((item, itemIndex) => (
                                <li key={itemIndex}>
                                  {item.quantity} x {item.description} ({item.print_type_display})
                                </li>
                              ))}
                            </ul>
                          ) : (
                            t('no_items')
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {parseFloat(job.total_amount).toFixed(2)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {parseFloat(job.paid_amount).toFixed(2)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {parseFloat(job.remaining_amount).toFixed(2)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {formatDate(job.delivery_date)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusBadgeClasses(job.status)}`}>
                            {job.status_display}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {job.design_file_info || '--'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <div className="flex items-center gap-2">
                            {parseFloat(job.remaining_amount) > 0 && (
                              <button
                                onClick={() => handleAddPaymentClick(job)}
                                className="p-1 rounded-full hover:bg-blue-100 text-blue-600 transition-colors"
                                title={t('add_payment_title')}
                              >
                                <CurrencyDollarIcon className="h-5 w-5" />
                              </button>
                            )}
                            <button
                              onClick={() => handleViewReceiptsList(job)}
                              className="p-1 rounded-full hover:bg-indigo-100 text-indigo-600 transition-colors"
                              title={t('view_receipts_title')}
                            >
                              <DocumentDuplicateIcon className="h-5 w-5" />
                            </button>
                            <button
                              onClick={() => handleOpenDeliveryLabelModal(job)}
                              className="p-1 rounded-full hover:bg-green-100 text-green-600 transition-colors"
                              title={t('delivery_label_button') || 'بطاقة تسليم'}
                            >
                              <TruckIcon className="h-5 w-5" />
                            </button>
                            {hasPermission('print.view_printjob') && parseFloat(job.remaining_amount) === 0 && (
                              <button
                                onClick={() => handleGenerateFinalInvoice(job.id)}
                                className="p-1 rounded-full hover:bg-purple-100 text-purple-600 transition-colors"
                                title={t('final_invoice_title')}
                              >
                                <ReceiptPercentIcon className="h-5 w-5" />
                              </button>
                            )}
                            <button
                              onClick={() => handleEditPrintJob(job.id)}
                              className="p-1 rounded-full hover:bg-yellow-100 text-yellow-600 transition-colors"
                              title={t('edit_title')}
                            >
                              <PencilIcon className="h-5 w-5" />
                            </button>
                            <button
                              onClick={() => confirmDelete(job.id)}
                              className="p-1 rounded-full hover:bg-red-100 text-red-600 transition-colors"
                              title={t('delete_title')}
                            >
                              <TrashIcon className="h-5 w-5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex justify-between items-center mt-6">
              <button
                onClick={() => fetchPrintJobs(currentPage - 1)}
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
                  {t('total_jobs_count', { count: totalCount })}
                </p>
              </div>
              <button
                onClick={() => fetchPrintJobs(currentPage + 1)}
                disabled={!nextPage}
                className="bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-4 rounded-r disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('next_page')}
              </button>
            </div>
          )}
        </>
      )}

      {showPaymentModal && selectedPrintJobForPayment && (
        <PaymentFormModal
          isOpen={showPaymentModal}
          onClose={handleClosePaymentModal}
          printJobId={selectedPrintJobForPayment.id}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      {showReceiptsListModal && selectedPrintJobForReceipts && (
        <PaymentReceiptsListModal
          isOpen={showReceiptsListModal}
          onClose={handleCloseReceiptsListModal}
          jobOrSessionId={selectedPrintJobForReceipts.id}
          type="print"
        />
      )}

      <ConfirmationModal
        isOpen={showConfirmDeleteModal}
        onClose={() => setShowConfirmDeleteModal(false)}
        onConfirm={handleDeletePrintJob}
        title={t('confirm_delete_title')}
        message={t('print_jobs_tab_confirm_delete_message')}
        confirmButtonText={t('delete_button')}
        confirmButtonColorClass="bg-red-600 hover:bg-red-700"
      />

      {/* Delivery Label Modal */}
      {showDeliveryLabelModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
            <h3 className="text-xl font-bold mb-4 border-b pb-2">{t('delivery_label_setup_title') || 'تجهيز بطاقة التسليم'}</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">{t('recipient_name_label') || 'اسم المستلم'}</label>
                <input
                  type="text"
                  value={labelData.recipient_name}
                  onChange={(e) => setLabelData({...labelData, recipient_name: e.target.value})}
                  className="mt-1 block w-full border border-gray-300 rounded-md p-2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">{t('recipient_phone_label') || 'رقم هاتف المستلم'}</label>
                <input
                  type="text"
                  value={labelData.recipient_phone}
                  onChange={(e) => setLabelData({...labelData, recipient_phone: e.target.value})}
                  className="mt-1 block w-full border border-gray-300 rounded-md p-2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">{t('delivery_method_label') || 'جهة النقل / العنوان'}</label>
                <input
                  type="text"
                  placeholder="مثال: بص شندي، شركة البريد، الخ..."
                  value={labelData.delivery_method}
                  onChange={(e) => setLabelData({...labelData, delivery_method: e.target.value})}
                  className="mt-1 block w-full border border-gray-300 rounded-md p-2"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_fragile"
                  checked={labelData.is_fragile}
                  onChange={(e) => setLabelData({...labelData, is_fragile: e.target.checked})}
                  className="h-5 w-5 text-red-600"
                />
                <label htmlFor="is_fragile" className="text-sm font-bold text-red-600 cursor-pointer">
                  {t('is_fragile_label') || 'محتوى قابل للكسر (Fragile)'}
                </label>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowDeliveryLabelModal(false)}
                className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300"
              >
                {t('cancel_button')}
              </button>
              <button
                onClick={handleGenerateDeliveryLabel}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 font-bold"
              >
                {t('print_label_button') || 'طباعة البطاقة'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PrintJobsTab;
