// src/components/PhotographyPackageManagement.js
import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { getPhotographyPackages, deletePhotographyPackage } from '../services/apiService';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import ConfirmationModal from './ConfirmationModal';
import PhotographyPackageForm from './PhotographyPackageForm';

import {
  PlusCircleIcon,
  PencilIcon,
  TrashIcon,
  PhotoIcon,
  TagIcon,
  DocumentTextIcon
} from '@heroicons/react/24/solid';

function PhotographyPackageManagement() {
  const { t, i18n } = useTranslation();
  const { authToken } = useAuth();
  const { showToast } = useToast();
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showPackageFormModal, setShowPackageFormModal] = useState(false);
  const [editingPackageId, setEditingPackageId] = useState(null);
  const [initialPackageData, setInitialPackageData] = useState(null);

  const [showConfirmDeleteModal, setShowConfirmDeleteModal] = useState(false);
  const [packageToDelete, setPackageToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchPackages = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fetchedPackagesData = await getPhotographyPackages();
      setPackages(fetchedPackagesData.results || fetchedPackagesData);
    } catch (err) {
      const errorMessage = t('photography_package_management_fetch_error', { error: err.message });
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, t]);

  useEffect(() => {
    fetchPackages();
  }, [fetchPackages]);

  const handleAddPackage = () => {
    setEditingPackageId(null);
    setInitialPackageData(null);
    setShowPackageFormModal(true);
  };

  const handleEditPackage = (pkg) => {
    setEditingPackageId(pkg.id);
    setInitialPackageData(pkg);
    setShowPackageFormModal(true);
  };

  const handleClosePackageFormModal = () => {
    setShowPackageFormModal(false);
    setEditingPackageId(null);
    setInitialPackageData(null);
  };

  const handlePackageSaved = () => {
    showToast(t('photography_package_management_save_success'), 'success');
    fetchPackages();
    handleClosePackageFormModal();
  };

  const confirmDeletePackage = (pkg) => {
    setPackageToDelete(pkg);
    setShowConfirmDeleteModal(true);
  };

  const handleDeletePackage = async () => {
    if (!packageToDelete) return;

    setIsDeleting(true);
    try {
      await deletePhotographyPackage(packageToDelete.id);
      showToast(t('photography_package_management_delete_success'), 'success');
      fetchPackages();
    } catch (err) {
      showToast(t('photography_package_management_delete_error', { error: err.message }), 'error');
    } finally {
      setIsDeleting(false);
      setShowConfirmDeleteModal(false);
      setPackageToDelete(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[200px] bg-gray-50 rounded-lg p-4">
        <div className="text-xl font-semibold text-gray-700">{t('photography_package_management_loading')}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[200px] bg-red-100 p-4 text-center rounded-lg">
        <div className="text-xl font-semibold text-red-700">{t('error_prefix')} {error}</div>
        <p className="text-red-600 mt-2">
          {t('photography_package_management_error_message')}
        </p>
      </div>
    );
  }

  return (
    <div className="p-4" dir={i18n.dir()}>
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-2xl font-semibold text-gray-800">{t('photography_package_management_title')}</h3>
        <button
          onClick={handleAddPackage}
          className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full shadow-lg flex items-center transition duration-300 transform hover:scale-105"
          disabled={isDeleting}
        >
          <PlusCircleIcon className="h-5 w-5 ml-2" />
          {t('photography_package_management_add_new')}
        </button>
      </div>

      {packages.length === 0 ? (
        <p className="text-center text-gray-600 text-lg py-10 bg-gray-50 rounded-lg">{t('photography_package_management_no_packages')}</p>
      ) : (
        <div className="overflow-x-auto bg-white rounded-lg shadow">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('photography_package_management_name_header')}
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('photography_package_management_price_header')}
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('photography_package_management_type_header')}
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('photography_package_management_description_header')}
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('photography_package_management_actions_header')}
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {packages.map((pkg) => (
                <tr key={pkg.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    <div className="flex items-center">
                      <PhotoIcon className="h-5 w-5 text-gray-500 ml-2" />
                      {pkg.name}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                    <div className="flex items-center">
                      <TagIcon className="h-4 w-4 text-gray-400 ml-1" />
                      {parseFloat(pkg.price).toFixed(2)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                    <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                      pkg.package_type === 'both' ? 'bg-purple-100 text-purple-700' :
                      pkg.package_type === 'printing' ? 'bg-green-100 text-green-700' :
                      'bg-blue-100 text-blue-700'
                    }`}>
                      {t(`package_type_${pkg.package_type}`)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-700 max-w-xs truncate">
                    <div className="flex items-center">
                      <DocumentTextIcon className="h-4 w-4 text-gray-400 ml-1" />
                      {pkg.description || t('no_description')}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex justify-end space-x-2 space-x-reverse">
                      <button
                        onClick={() => handleEditPackage(pkg)}
                        className="text-indigo-600 hover:text-indigo-900 p-2 rounded-full hover:bg-indigo-100 transition"
                        title={t('photography_package_management_edit_package_title')}
                        disabled={isDeleting}
                      >
                        <PencilIcon className="h-5 w-5" />
                      </button>
                      <button
                        onClick={() => confirmDeletePackage(pkg)}
                        className="text-red-600 hover:text-red-900 p-2 rounded-full hover:bg-red-100 transition"
                        title={t('photography_package_management_delete_package_title')}
                        disabled={isDeleting}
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
      )}

      {showPackageFormModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6 relative">
            <button
              onClick={handleClosePackageFormModal}
              className="absolute top-3 right-3 text-gray-500 hover:text-gray-700 p-1 rounded-full bg-gray-100 hover:bg-gray-200 transition"
              title={t('close_button')}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">
              {editingPackageId ? t('photography_package_management_edit_title') : t('photography_package_management_add_title')}
            </h2>
            <PhotographyPackageForm
              onPackageSaved={handlePackageSaved}
              onCancel={handleClosePackageFormModal}
              packageId={editingPackageId}
              initialData={initialPackageData}
            />
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={showConfirmDeleteModal}
        onClose={() => setShowConfirmDeleteModal(false)}
        onConfirm={handleDeletePackage}
        title={t('confirm_delete_title')}
        message={packageToDelete ? t('photography_package_management_confirm_delete_message', { name: packageToDelete.name }) : t('photography_package_management_confirm_delete_generic_message')}
        confirmButtonText={t('delete_button')}
        confirmButtonColorClass="bg-red-600 hover:bg-red-700"
        isConfirming={isDeleting}
      />
    </div>
  );
}

export default PhotographyPackageManagement;
