// src/components/PrintOptionManagement.js
import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getGeneric, addGeneric, updateGeneric, deleteGeneric } from '../services/apiService';
import ConfirmationModal from './ConfirmationModal';
import PrintOptionForm from './PrintOptionForm';
import { PlusCircleIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/solid';

function PrintOptionManagement({ resourceName, apiUrl, modelPermissionName }) {
  const { t, i18n } = useTranslation();
  const { user, userPermissions } = useAuth();
  const { showToast } = useToast();

  console.log('PrintOptionManagement: userPermissions from useAuth:', userPermissions);

  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingOption, setEditingOption] = useState(null);

  const [showConfirmDeleteModal, setShowConfirmDeleteModal] = useState(false);
  const [optionToDelete, setOptionToDelete] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const modelName = modelPermissionName; // Use the prop directly
  console.log('PrintOptionManagement: modelName:', modelName);

  const canAdd = Array.isArray(userPermissions) && userPermissions.includes(`print.add_${modelName}`);
  const canEdit = Array.isArray(userPermissions) && userPermissions.includes(`print.change_${modelName}`);
  const canDelete = Array.isArray(userPermissions) && userPermissions.includes(`print.delete_${modelName}`);

  console.log(`PrintOptionManagement: Permissions for ${modelName}:`);
  console.log(`  - Add: print.add_${modelName} (canAdd: ${canAdd})`);
  console.log(`  - Edit: print.change_${modelName} (canEdit: ${canEdit})`);
  console.log(`  - Delete: print.delete_${modelName} (canDelete: ${canDelete})`);

  const fetchOptions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getGeneric(apiUrl);
      setOptions(data.results || data);
    } catch (err) {
      const errorMsg = t('print_option_management_fetch_error', { resource: resourceName, error: err.message });
      setError(errorMsg);
      showToast(errorMsg, 'error');
    } finally {
      setLoading(false);
    }
  }, [apiUrl, resourceName, showToast, t]);

  useEffect(() => {
    fetchOptions();
  }, [fetchOptions]);

  const handleAdd = () => {
    setEditingOption(null);
    setShowFormModal(true);
  };

  const handleEdit = (option) => {
    setEditingOption(option);
    setShowFormModal(true);
  };

  const handleCloseModal = () => {
    setShowFormModal(false);
    setEditingOption(null);
  };

  const handleSave = async (formData) => {
    setIsSubmitting(true);
    try {
      if (editingOption) {
        await updateGeneric(apiUrl, editingOption.id, formData);
      } else {
        await addGeneric(apiUrl, formData);
      }
      showToast(t('print_option_management_save_success', { resource: resourceName }), 'success');
      fetchOptions();
      handleCloseModal();
    } catch (err) {
      showToast(t('print_option_management_save_error', { resource: resourceName, error: err.message }), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = (option) => {
    setOptionToDelete(option);
    setShowConfirmDeleteModal(true);
  };

  const handleDelete = async () => {
    if (!optionToDelete) return;
    setIsSubmitting(true);
    try {
      await deleteGeneric(apiUrl, optionToDelete.id);
      showToast(t('print_option_management_delete_success', { resource: resourceName }), 'success');
      fetchOptions();
    } catch (err) {
      showToast(t('print_option_management_delete_error', { resource: resourceName, error: err.message }), 'error');
    } finally {
      setIsSubmitting(false);
      setShowConfirmDeleteModal(false);
      setOptionToDelete(null);
    }
  };

  if (loading) {
    return <div className="text-center p-4">{t('loading')}...</div>;
  }

  if (error) {
    return <div className="text-center p-4 text-red-600">{t('error_prefix')} {error}</div>;
  }

  return (
    <div className="p-4" dir={i18n.dir()}>
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-xl font-semibold text-gray-800">{resourceName}</h3>
        {canAdd && (
          <button onClick={handleAdd} className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full shadow-lg flex items-center transition duration-300">
            <PlusCircleIcon className="h-5 w-5 me-2" />
            {t('print_option_management_add_new')}
          </button>
        )}
      </div>

      <div className="overflow-x-auto bg-white rounded-lg shadow">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-start text-xs font-medium text-gray-500 uppercase tracking-wider">{t('print_option_form_name_label')}</th>
              {(canEdit || canDelete) && <th className="px-6 py-3 text-end text-xs font-medium text-gray-500 uppercase tracking-wider">{t('actions')}</th>}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {options.map((option) => (
              <tr key={option.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{option.name}</td>
                {(canEdit || canDelete) && (
                  <td className="px-6 py-4 whitespace-nowrap text-end text-sm font-medium">
                    <div className="flex justify-end space-x-2 space-x-reverse">
                      {canEdit && (
                        <button onClick={() => handleEdit(option)} className="text-indigo-600 hover:text-indigo-900 p-2 rounded-full hover:bg-indigo-100">
                          <PencilIcon className="h-5 w-5" />
                        </button>
                      )}
                      {canDelete && (
                        <button onClick={() => confirmDelete(option)} className="text-red-600 hover:text-red-900 p-2 rounded-full hover:bg-red-100">
                          <TrashIcon className="h-5 w-5" />
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showFormModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6 relative">
            <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">
              {editingOption ? t('print_option_management_edit_title', { resource: resourceName }) : t('print_option_management_add_title', { resource: resourceName })}
            </h2>
            <PrintOptionForm
              onSave={handleSave}
              onCancel={handleCloseModal}
              initialData={editingOption}
              resourceName={resourceName}
            />
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={showConfirmDeleteModal}
        onClose={() => setShowConfirmDeleteModal(false)}
        onConfirm={handleDelete}
        title={t('confirm_delete_title')}
        message={optionToDelete ? t('print_option_management_confirm_delete_message', { name: optionToDelete.name, resource: resourceName }) : ''}
        isConfirming={isSubmitting}
      />
    </div>
  );
}

export default PrintOptionManagement;
