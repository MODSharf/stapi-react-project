// src/components/PrintOptionForm.js
import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

function PrintOptionForm({ onSave, onCancel, initialData, resourceName }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
    } else {
      setName('');
    }
  }, [initialData]);

  const validate = () => {
    if (!name.trim()) {
      setError(t('print_option_form_name_required'));
      return false;
    }
    setError('');
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      return;
    }
    setIsSubmitting(true);
    // The actual API call will be handled by the parent component
    // This form just passes the data up.
    try {
        await onSave({ ...initialData, name });
    } catch (e) {
        // Parent is expected to handle and show toast
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
          {t('print_option_form_name_label')} <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          id="name"
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={`mt-1 block w-full p-2 border ${error ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500`}
          required
          disabled={isSubmitting}
        />
        {error && <p className="text-red-500 text-xs mt-1">{t('print_option_form_name_required')}</p>}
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
          {isSubmitting ? t('saving_button_text') : t('save_button_text')}
        </button>
      </div>
    </form>
  );
}

export default PrintOptionForm;