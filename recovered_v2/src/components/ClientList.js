// src/components/ClientList.js
import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { PlusCircleIcon, EyeIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/solid';
import ClientForm from './ClientForm';
import ClientDetailsModal from './ClientDetailsModal';
import { getClients, deleteClient, getClientById } from '../services/apiService';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import ConfirmationModal from './ConfirmationModal'; // Import ConfirmationModal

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

/**
 * ClientList Component
 * Manages the display, search, addition, editing, and deletion of clients.
 */
function ClientList({ onViewClientDetails }) {
  const { t, i18n } = useTranslation();
  const { authToken, isManager } = useAuth();
  const { showToast } = useToast();

  const [clients, setClients] = useState([]);
  const [isFetchingClients, setIsFetchingClients] = useState(true); // Renamed from loading
  const [processingClientId, setProcessingClientId] = useState(null);
  const [error, setError] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingClientId, setEditingClientId] = useState(null);
  const [initialClientFormData, setInitialClientFormData] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebounce(searchTerm, 500); // Debounce for 500ms

  const [showConfirmDeleteModal, setShowConfirmDeleteModal] = useState(false);
  const [clientToDeleteId, setClientToDeleteId] = useState(null);


  const fetchClients = useCallback(async () => {
    if (!authToken) {
      setError(t('error_no_auth_token'));
      setIsFetchingClients(false);
      return;
    }
    setIsFetchingClients(true);
    setError(null);
    try {
      const data = await getClients({ search: debouncedSearchTerm });
      setClients(data.results || data); // Handle paginated response
    } catch (err) {
      setError(t('client_list_fetch_error', { error: err.message }));
    } finally {
      setIsFetchingClients(false);
    }
  }, [debouncedSearchTerm, t, authToken]); // Dependency on debouncedSearchTerm and authToken

  useEffect(() => {
    if (authToken) { // Only fetch if token is available
        fetchClients();
    }
  }, [authToken, fetchClients, debouncedSearchTerm]); // Dependency on debouncedSearchTerm

  const handleAddClientClick = () => {
    setShowAddForm(true);
    setEditingClientId(null);
    setInitialClientFormData(null);
  };

  const handleClientSaved = () => {
    setShowAddForm(false);
    setEditingClientId(null);
    setInitialClientFormData(null);
    fetchClients();
  };

  const handleEditClient = useCallback(async (clientId) => {
    if (!authToken) {
      showToast(t('error_no_auth_token_login'), 'error');
      return;
    }
    setProcessingClientId(clientId);
    try {
      const clientDetails = await getClientById(clientId);
      setInitialClientFormData(clientDetails);
      setEditingClientId(clientId);
      setShowAddForm(true);
    } catch (err) {
      showToast(t('client_list_fetch_edit_error', { error: err.message }), 'error');
      setError(t('client_list_fetch_edit_error', { error: err.message }));
    } finally {
      setProcessingClientId(null);
    }
  }, [t, showToast, authToken]);

  // Confirmation for deletion
  const confirmDelete = useCallback((clientId) => {
    setClientToDeleteId(clientId);
    setShowConfirmDeleteModal(true);
  }, []);

  const handleDeleteClient = useCallback(async () => {
    if (!clientToDeleteId) return;

    if (!authToken) {
      showToast(t('error_no_auth_token_login'), 'error');
      setShowConfirmDeleteModal(false);
      return;
    }
    setProcessingClientId(clientToDeleteId);
    try {
      await deleteClient(clientToDeleteId);
      showToast(t('client_list_delete_success'), 'success');
      fetchClients();
    } catch (err) {
      showToast(t('client_list_delete_error', { error: err.message }), 'error');
      setError(t('client_list_delete_error', { error: err.message }));
    } finally {
      setProcessingClientId(null);
      setShowConfirmDeleteModal(false);
      setClientToDeleteId(null);
    }
  }, [clientToDeleteId, fetchClients, t, showToast, authToken]);

  const handleSearchChange = useCallback((e) => {
    setSearchTerm(e.target.value);
  }, []);

  const handleViewClientDetails = useCallback((clientId) => {
    onViewClientDetails(clientId);
  }, [onViewClientDetails]);




  return (
    <div className="p-6 bg-gray-50 min-h-screen" dir={i18n.dir()}>
      {/* Conditional rendering for ClientForm */}
      {(showAddForm || editingClientId) ? (
        <ClientForm
          onClientSaved={handleClientSaved}
          clientId={editingClientId}
          initialData={initialClientFormData}
          isManager={isManager}
        />
      ) : (
        <>
          <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
            <h2 className="text-3xl font-extrabold text-gray-900">{t('client_management_title')}</h2>
            <div className="flex flex-col md:flex-row gap-3 w-full md:w-auto">
              <input
                type="text"
                placeholder={t('search_client_placeholder')}
                value={searchTerm}
                onChange={handleSearchChange}
                className="p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 w-full md:w-64"
                disabled={isFetchingClients || processingClientId}
              />
              <button
                onClick={handleAddClientClick}
                className="flex items-center justify-center px-6 py-3 bg-blue-600 text-white font-semibold rounded-md shadow-md hover:bg-blue-700 transition duration-300 ease-in-out transform hover:scale-105"
                disabled={isFetchingClients || processingClientId}
              >
                <PlusCircleIcon className="h-5 w-5 ml-2" />
                {t('add_new_client_button')}
              </button>
            </div>
          </div>

          {isFetchingClients && (
            <div className="text-center py-10">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
              <p className="text-gray-700 mt-4">{t('client_list_loading')}</p>
            </div>
          )}

          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative text-center" role="alert">
              <strong className="font-bold">{t('error_prefix')}</strong>
              <span className="block sm:inline"> {error}</span>
            </div>
          )}

          {!isFetchingClients && !error && clients.length === 0 && (
            <div className="text-center py-10 text-gray-600">
              <p className="text-xl">{t('client_list_no_clients')}</p>
              <p className="mt-2">{t('client_list_add_first_client')}</p>
            </div>
          )}

          {!isFetchingClients && !error && clients.length > 0 && (
            <div className="bg-white shadow-lg rounded-lg overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('client_name_label')}
                    </th>
                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('client_phone_label')}
                    </th>
                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('client_email_label')}
                    </th>
                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('client_created_at_label')}
                    </th>
                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('actions_label')}
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {clients.map((client) => (
                    <tr key={client.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {client.name}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                        {client.phone || t('not_available_abbr')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                        {client.email || t('not_available_abbr')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                        {new Date(client.created_at).toLocaleDateString(i18n.language, { year: 'numeric', month: 'long', day: 'numeric' })}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => handleViewClientDetails(client.id)}
                            className="text-blue-600 hover:text-blue-900"
                            title={t('view_details')}
                            disabled={processingClientId === client.id}
                          >
                            <EyeIcon className="h-5 w-5" />
                          </button>
                          {isManager && (
                            <>
                              <button
                                onClick={() => handleEditClient(client.id)}
                                className="text-yellow-600 hover:text-yellow-900"
                                title={t('edit_button')}
                                disabled={processingClientId === client.id}
                              >
                                <PencilIcon className="h-5 w-5" />
                              </button>
                              <button
                                onClick={() => confirmDelete(client.id)}
                                className="text-red-600 hover:text-red-900"
                                title={t('delete_button')}
                                disabled={processingClientId === client.id}
                              >
                                <TrashIcon className="h-5 w-5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Confirmation Modal for Deletion */}
      <ConfirmationModal
        isOpen={showConfirmDeleteModal}
        onClose={() => setShowConfirmDeleteModal(false)}
        onConfirm={handleDeleteClient}
        title={t('confirm_delete_title')}
        message={t('client_list_confirm_delete_message')}
        confirmButtonText={t('delete_button')}
        confirmButtonColorClass="bg-red-600 hover:bg-red-700"
      />
    </div>
  );
}

export default ClientList;
