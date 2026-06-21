import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { createService, updateService } from '../services/apiService';
import { useToast } from '../contexts/ToastContext';

function ServiceItemForm({ onServiceSaved, onCancel, serviceId, initialData }) {
    const { t } = useTranslation();
    const { showToast } = useToast();

    const [formData, setFormData] = useState({
        name: '',
        unit_price: '',
        service_type: 'photography', // Default value
        is_active: true,
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formErrors, setFormErrors] = useState({});

    useEffect(() => {
        if (initialData) {
            setFormData({
                name: initialData.name || '',
                unit_price: initialData.unit_price !== undefined ? String(initialData.unit_price) : '',
                service_type: initialData.service_type || 'photography',
                is_active: initialData.is_active || false,
            });
        }
    }, [initialData]);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prevData => ({
            ...prevData,
            [name]: type === 'checkbox' ? checked : value
        }));
        if (formErrors[name]) {
            setFormErrors(prevErrors => ({ ...prevErrors, [name]: '' }));
        }
    };

    const validateForm = () => {
        const errors = {};
        if (!formData.name.trim()) {
            errors.name = t('service_name_required');
        }
        if (!formData.unit_price.trim()) {
            errors.unit_price = t('service_price_required');
        } else if (isNaN(parseFloat(formData.unit_price)) || parseFloat(formData.unit_price) <= 0) {
            errors.unit_price = t('service_price_invalid');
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
                unit_price: parseFloat(formData.unit_price),
            };

            if (serviceId) {
                response = await updateService(serviceId, dataToSubmit);
            } else {
                response = await createService(dataToSubmit);
            }
            onServiceSaved(response);
        } catch (err) {
            console.error('Error saving service:', err);
            let errorMessage = err.message;
            try {
                const errorJson = JSON.parse(err.message);
                if (errorJson.name) errorMessage = t('service_name_error', { error: errorJson.name.join(', ') });
                else if (errorJson.unit_price) errorMessage = t('service_price_error', { error: errorJson.unit_price.join(', ') });
                else if (errorJson.detail) errorMessage = errorJson.detail;
                else errorMessage = JSON.stringify(errorJson);
            } catch (parseError) {
                // If not JSON, use raw error message
            }
            showToast(t('service_save_error', { error: errorMessage }), 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">{t('service_name_label')} <span className="text-red-500">*</span></label>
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
                <label htmlFor="unit_price" className="block text-sm font-medium text-gray-700 mb-1">{t('service_price_label')} <span className="text-red-500">*</span></label>
                <input
                    type="number"
                    id="unit_price"
                    name="unit_price"
                    value={formData.unit_price}
                    onChange={handleChange}
                    step="0.01"
                    min="0"
                    className={`mt-1 block w-full p-2 border ${formErrors.unit_price ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500`}
                    required
                    disabled={isSubmitting}
                />
                {formErrors.unit_price && <p className="text-red-500 text-xs mt-1">{formErrors.unit_price}</p>}
            </div>

            <div>
                <label htmlFor="service_type" className="block text-sm font-medium text-gray-700 mb-1">{t('service_type_label')} <span className="text-red-500">*</span></label>
                <select
                    id="service_type"
                    name="service_type"
                    value={formData.service_type}
                    onChange={handleChange}
                    className={`mt-1 block w-full p-2 border ${formErrors.service_type ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500`}
                    required
                    disabled={isSubmitting}
                >
                    <option value="photography">{t('service_type_photography')}</option>
                    <option value="printing">{t('service_type_printing')}</option>
                    <option value="both">{t('service_type_both')}</option>
                </select>
                {formErrors.service_type && <p className="text-red-500 text-xs mt-1">{formErrors.service_type}</p>}
            </div>

            <div>
                <label htmlFor="is_active" className="block text-sm font-medium text-gray-700 mb-1">{t('service_is_active_label') || 'مفعل'}</label>
                <input
                    type="checkbox"
                    id="is_active"
                    name="is_active"
                    checked={formData.is_active}
                    onChange={handleChange}
                    className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                    disabled={isSubmitting}
                />
            </div>

            <div className="flex justify-end gap-3 mt-6">
                <button
                    type="button"
                    onClick={onCancel}
                    className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                    disabled={isSubmitting}
                >
                    {t('cancel_button')}
                </button>
                <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 border border-transparent rounded-md shadow-sm text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    disabled={isSubmitting}
                >
                    {isSubmitting ? t('saving') : (serviceId ? t('save_changes') : t('add_service_button'))}
                </button>
            </div>
        </form>
    );
}

export default ServiceItemForm;