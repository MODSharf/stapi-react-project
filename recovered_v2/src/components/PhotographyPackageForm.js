// src/components/PhotographyPackageForm.js
import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { createPhotographyPackage, updatePhotographyPackage } from '../services/apiService';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

function PhotographyPackageForm({ onPackageSaved, onCancel, packageId, initialData }) {
  const { t } = useTranslation();
  const { authToken } = useAuth();
  const { showToast } = useToast();

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    package_type: 'photography', // NEW: Default to photography
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || '',
        description: initialData.description || '',
        price: initialData.price !== undefined ? String(initialData.price) : '',
        package_type: initialData.package_type || 'photography', // NEW
      });
    }
  }, [initialData]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prevData => ({
      ...prevData,
      [name]: value
    }));
    if (formErrors[name]) {
      setFormErrors(prevErrors => ({ ...prevErrors, [name]: '' }));
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.name.trim()) {
      errors.name = t('photography_package_form_name_required');
    }
    if (!formData.price.trim()) {
      errors.price = t('photography_package_form_price_required');
    } else if (isNaN(parseFloat(formData.price)) || parseFloat(formData.price) <= 0) {
      errors.price = t('photography_package_form_price_invalid');
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      showToast(t('correct_form_errors'), 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      let response;
      const dataToSubmit = {
        ...formData,
        price: parseFloat(formData.price)
      };

      if (packageId) {
        response = await updatePhotographyPackage(packageId, dataToSubmit);
      } else {
        response = await createPhotographyPackage(dataToSubmit);
      }
      onPackageSaved(response);
    } catch (err) {
      console.error('Error saving package:', err);
      let errorMessage = err.message;
      try {
        const errorJson = JSON.parse(err.message);
        if (errorJson.name) errorMessage = t('photography_package_form_name_error', { error: errorJson.name.join(', ') });
        else if (errorJson.price) errorMessage = t('photography_package_form_price_error', { error: errorJson.price.join(', ') });
        else if (errorJson.detail) errorMessage = errorJson.detail;
        else errorMessage = JSON.stringify(errorJson);
      } catch (parseError) {
        // If not JSON, use raw error message
      }
      showToast(t('photography_package_form_save_error', { error: errorMessage }), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">{t('photography_package_form_name_label')} <span className="text-red-500">*</span></label>
        <input
          type="text"
          id="name"
          name="name"
          value={formData.name}
          onChange={handleChange}
          className={`mt-1 block w-full p-2 border ${formErrors.name ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500`}
          required
          disabled={isSubmitting}
        />
        {formErrors.name && <p className="text-red-500 text-xs mt-1">{formErrors.name}</p>}
      </div>

      <div>
        <label htmlFor="price" className="block text-sm font-medium text-gray-700 mb-1">{t('photography_package_form_price_label')} <span className="text-red-500">*</span></label>
        <input
          type="number"
          id="price"
          name="price"
          value={formData.price}
          onChange={handleChange}
          step="0.01"
          min="0"
          className={`mt-1 block w-full p-2 border ${formErrors.price ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500`}
          required
          disabled={isSubmitting}
        />
        {formErrors.price && <p className="text-red-500 text-xs mt-1">{formErrors.price}</p>}
      </div>

      <div>
        <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">{t('photography_package_form_description_label')}</label>
        <textarea
          id="description"
          name="description"
          value={formData.description}
          onChange={handleChange}
          rows="3"
          className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
          disabled={isSubmitting}
        ></textarea>
      </div>

      <div>
        <label htmlFor="package_type" className="block text-sm font-medium text-gray-700 mb-1">{t('package_type_label') || 'نوع الباقة'} <span className="text-red-500">*</span></label>
        <select
          id="package_type"
          name="package_type"
          value={formData.package_type}
          onChange={handleChange}
          className={`mt-1 block w-full p-2 border ${formErrors.package_type ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500`}
          required
          disabled={isSubmitting}
        >
          <option value="photography">{t('package_type_photography')}</option>
          <option value="printing">{t('package_type_printing')}</option>
          <option value="both">{t('package_type_both')}</option>
        </select>
        {formErrors.package_type && <p className="text-red-500 text-xs mt-1">{formErrors.package_type}</p>}
      </div>

      <div className="flex justify-end space-x-3 space-x-reverse mt-6">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          disabled={isSubmitting}
        >
          {t('cancel_button')}
        </button>
        <button
          type="submit"
          className="px-4 py-2 bg-blue-600 border border-transparent rounded-md shadow-sm text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          disabled={isSubmitting}
        >
          {isSubmitting ? t('photography_package_form_saving') : (packageId ? t('photography_package_form_save_changes') : t('photography_package_form_add_package'))}
        </button>
      </div>
    </form>
  );
}

export default PhotographyPackageForm;
