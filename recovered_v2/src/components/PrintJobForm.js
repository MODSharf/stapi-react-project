// src/components/PrintJobForm.js
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { getClients, createPrintJob, updatePrintJob, getGeneric } from '../services/apiService';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import ClientForm from './ClientForm';
import { PlusIcon, XMarkIcon, ClipboardDocumentIcon } from '@heroicons/react/24/solid';

function PrintJobForm({ onPrintJobSaved, onCancel, printJobId, initialData, isManager }) {
  const { t } = useTranslation();
  const { authToken } = useAuth();
  const { showToast } = useToast();

  const [usePackages, setUsePackages] = useState(true); // NEW: Toggle mode
  const [availablePackages, setAvailablePackages] = useState([]); // NEW
  const [availableServices, setAvailableServices] = useState([]); // NEW
  
  const [formData, setFormData] = useState({
    client: '',
    package: '',
    delivery_date: '',
    status: 'pending',
    notes: '',
    design_file_info: '',
    items: [],
    discount_amount: '0', // NEW
    initial_paid_amount: '',
    payment_method: 'cash',
  });
  const [discountCap, setDiscountCap] = useState(15); // NEW
  const [showAdvancedItems, setShowAdvancedItems] = useState({}); // NEW: Track which items show advanced options
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showAddClientModal, setShowAddClientModal] = useState(false);

  const clientFormSubmitHandlerRef = useRef(null);

  useEffect(() => {
    if (initialData && initialData.details) {
      const details = initialData.details;
      setUsePackages(!!details.package); // Set mode based on existing data
      setFormData({
        client: details.client?.id || '',
        package: details.package || '', // NEW
        delivery_date: details.delivery_date ? new Date(details.delivery_date).toISOString().slice(0, 10) : '',
        status: details.status || 'pending',
        notes: details.notes || '',
        design_file_info: details.design_file_info || '',
        items: details.items?.map(item => ({
          id: item.id,
          service_item_id: item.service_item || '', // NEW
          description_option_id: item.description_option || '',
          custom_description: item.custom_description || '',
          use_custom_description: !!item.custom_description,
          print_type_option_id: item.print_type_option || '',
          custom_print_type: item.custom_print_type || '',
          use_custom_print_type: !!item.custom_print_type,
          size_option_id: item.size_option || '',
          custom_size: item.custom_size || '',
          use_custom_size: !!item.custom_size,
          material_option_id: item.material_option || '',
          custom_material: item.custom_material || '',
          use_custom_material: !!item.custom_material,
          quantity: item.quantity || '',
          unit_price: item.unit_price || '',
        })) || [],
        initial_paid_amount: '',
        payment_method: 'cash',
      });
    }

    // Fetch extra dependencies (Packages and Services)
    const fetchDependencies = async () => {
        try {
            const [pkgs, svcs, settings] = await Promise.all([
                getGeneric('packages'),
                getGeneric('services'),
                getGeneric('system-settings')
            ]);
            // Filter packages for printing or both
            setAvailablePackages((pkgs.results || pkgs).filter(p => p.package_type === 'printing' || p.package_type === 'both'));
            // Filter services for printing or both (NEW)
            setAvailableServices((svcs.results || svcs).filter(s => s.service_type === 'printing' || s.service_type === 'both'));
            if (settings && settings.discount_cap) {
                setDiscountCap(settings.discount_cap);
            }
        } catch (err) { console.error('Error fetching print dependencies:', err); }
    };
    fetchDependencies();
  }, [initialData]);


  const handleServiceChange = useCallback((index, serviceId) => {
    const service = availableServices.find(s => s.id === parseInt(serviceId));
    if (service) {
        setFormData(prev => {
            const newItems = [...prev.items];
            newItems[index] = {
                ...newItems[index],
                service_item_id: service.id,
                unit_price: service.unit_price,
                custom_description: service.name,
                use_custom_description: true // Use name as description
            };
            return { ...prev, items: newItems };
        });
    }
  }, [availableServices]);

  const handleItemChange = useCallback((index, e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prevData) => {
      const newItems = [...prevData.items];
      if (name.startsWith('use_custom_')) {
        newItems[index] = {
          ...newItems[index],
          [name]: checked,
          // Clear the other field when toggling
          [`${name.replace('use_custom_', '')}_option_id`]: '',
          [`custom_${name.replace('use_custom_', '')}`]: '',
        };
      } else {
        newItems[index] = {
          ...newItems[index],
          [name]: value,
        };
      }
      return { ...prevData, items: newItems };
    });
  }, []);

  const handleAddPrintJobItem = useCallback(() => {
    setFormData((prevData) => ({
      ...prevData,
      items: [...prevData.items, { 
        id: Date.now(),
        description_option_id: '',
        custom_description: '',
        print_type_option_id: '',
        custom_print_type: '',
        size_option_id: '',
        custom_size: '',
        material_option_id: '',
        custom_material: '',
        quantity: '',
        unit_price: '',
        use_custom_description: false,
        use_custom_print_type: false,
        use_custom_size: false,
        use_custom_material: false,
      }],
    }));
  }, []);

  const handleRemovePrintJobItem = useCallback((index) => {
    setFormData((prevData) => {
      const newItems = [...prevData.items];
      newItems.splice(index, 1);
      return { ...prevData, items: newItems };
    });
  }, []);

  const calculateTotalAmount = useCallback(() => {
    let total = 0;
    // Add package price if in package mode
    if (usePackages && formData.package) {
        const pkg = availablePackages.find(p => p.id === parseInt(formData.package));
        if (pkg) total += parseFloat(pkg.price);
    }
    // Add items price
    total += formData.items.reduce((sum, item) => {
      const quantity = parseFloat(item.quantity) || 0;
      const unitPrice = parseFloat(item.unit_price) || 0;
      return sum + (quantity * unitPrice);
    }, 0);
    return total;
  }, [formData.items, formData.package, usePackages, availablePackages]);

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    if (!authToken) {
      showToast(t('error_no_auth_token_login'), 'error');
      return;
    }
    setIsSubmitting(true);
    setError(null);

    try {
      let response;
      const totalAmount = calculateTotalAmount();
      const initialPaidAmount = parseFloat(formData.initial_paid_amount) || 0;
      const discount = parseFloat(formData.discount_amount) || 0;

      // Validate Discount Cap
      if (!isManager && discount > (totalAmount * (discountCap / 100))) {
          showToast(t('validation_discount_exceeds_cap', { cap: discountCap }), 'error');
          setIsSubmitting(false);
          return;
      }

      // Validate initial payment
      if (!printJobId && initialPaidAmount > (totalAmount - discount)) {
        showToast(t('print_job_form_initial_payment_exceeds_total'), 'error');
        setIsSubmitting(false);
        return;
      }

      const dataToSubmit = {
        client_id: parseInt(formData.client, 10),
        package_id: usePackages && formData.package ? parseInt(formData.package, 10) : null,
        discount_amount: discount,
        delivery_date: formData.delivery_date,
        status: formData.status,
        notes: formData.notes,
        design_file_info: formData.design_file_info,
        initial_paid_amount: initialPaidAmount,
        payment_method: formData.payment_method,
        items: formData.items.map(item => {
          const newItem = {
            quantity: parseInt(item.quantity, 10),
            unit_price: parseFloat(item.unit_price),
            service_item: item.service_item_id || null, // Key must match serializer field name
          };
          if (item.use_custom_description) {
            newItem.custom_description = item.custom_description;
          } else if (item.description_option_id) {
            newItem.description_option = item.description_option_id;
          }
          if (item.use_custom_print_type) {
            newItem.custom_print_type = item.custom_print_type;
          } else if (item.print_type_option_id) {
            newItem.print_type_option = item.print_type_option_id;
          }
          if (item.use_custom_size) {
            newItem.custom_size = item.custom_size;
          } else if (item.size_option_id) {
            newItem.size_option = item.size_option_id;
          }
          if (item.use_custom_material) {
            newItem.custom_material = item.custom_material;
          } else if (item.material_option_id) {
            newItem.material_option = item.material_option_id;
          }
          if (item.id && !item.id.toString().startsWith('new-') && typeof item.id === 'number') {
            newItem.id = item.id;
          }
          return newItem;
        }),
      };

      if (printJobId) {
        if (!isManager) {
          response = await updatePrintJob(printJobId, { status: dataToSubmit.status });
          showToast(t('print_job_form_update_status_success'), 'success');
        } else {
          response = await updatePrintJob(printJobId, dataToSubmit);
          showToast(t('print_job_form_update_success'), 'success');
        }
      } else {
        response = await createPrintJob(dataToSubmit);
        showToast(t('print_job_form_create_success'), 'success');
      }

      onPrintJobSaved();
    } catch (err) {
      console.error('Error saving print job:', err);
      let errorMessage = t('print_job_form_unknown_error');
      try {
        const errorData = JSON.parse(err.message);
        if (errorData.client_id) {
          errorMessage = t('print_job_form_client_error', { error: errorData.client_id.join(', ') });
        } else if (errorData.detail) {
          errorMessage = errorData.detail;
        } else if (errorData.items) {
          errorMessage = t('print_job_form_items_error', { error: JSON.stringify(errorData.items) });
        } else {
          errorMessage = err.message;
        }
      } catch (parseErr) {
        errorMessage = err.message;
      }
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setIsSubmitting(false);
    }
  }, [authToken, formData, printJobId, onPrintJobSaved, showToast, isManager, t, calculateTotalAmount]);

  const handleSubmitClientForm = useCallback(async (e) => {
    e.preventDefault();
    if (clientFormSubmitHandlerRef.current) {
      await clientFormSubmitHandlerRef.current();
    }
  }, []);

  const handleCancelClientForm = useCallback(() => {
    setShowAddClientModal(false);
  }, []);

  const handleClientAdded = useCallback(async (newClient) => {
    setShowAddClientModal(false);
    // The parent component is now responsible for fetching clients.
    // We just update the form state with the new client ID.
    if (newClient && newClient.id) {
      setFormData(prevData => ({
        ...prevData,
        client: newClient.id.toString(),
      }));
    }
  }, []);

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData((prevData) => ({
      ...prevData,
      [name]: value,
    }));
  }, []);

  const handleCopyDesignFileLink = useCallback(() => {
    if (formData.design_file_info) {
      navigator.clipboard.writeText(formData.design_file_info).then(() => {
        showToast(t('toast_design_link_copied'), 'success');
      }, (err) => {
        console.error('Failed to copy link:', err);
        showToast(t('toast_failed_to_copy_link'), 'error');
      });
    } else {
      showToast(t('toast_no_design_link'), 'info');
    }
  }, [formData.design_file_info, showToast, t]);

  if (!initialData) {
    return (
      <div className="text-center py-10">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
        <p className="text-gray-700 mt-4">{t('loading_data')}</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 bg-white p-8 rounded-lg shadow-md">
      {error && <div className="text-red-500 bg-red-100 p-3 rounded-md">{error}</div>}

      {/* Mode Selection Toggle */}
      {isManager && !printJobId && (
        <div className="flex bg-gray-100 p-1 rounded-lg w-fit mx-auto mb-6">
          <button
            type="button"
            onClick={() => setUsePackages(true)}
            className={`px-6 py-2 rounded-md font-bold transition ${usePackages ? 'bg-indigo-600 text-white shadow' : 'text-gray-500 hover:text-indigo-600'}`}
          >
            {t('use_packages_mode') || 'نظام الباقات'}
          </button>
          <button
            type="button"
            onClick={() => setUsePackages(false)}
            className={`px-6 py-2 rounded-md font-bold transition ${!usePackages ? 'bg-indigo-600 text-white shadow' : 'text-gray-500 hover:text-indigo-600'}`}
          >
            {t('use_items_mode') || 'بناء يدوي (أصناف)'}
          </button>
        </div>
      )}

      {isManager && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Client Selection */}
            <div className="flex items-end space-x-2">
              <div className="flex-grow">
                <label htmlFor="client" className="block text-sm font-medium text-gray-700">{t('client')}</label>
                <select
                  id="client"
                  name="client"
                  value={formData.client}
                  onChange={handleChange}
                  className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
                  required
                >
                  <option value="">{t('select_a_client')}</option>
                  {initialData.clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name} ({client.phone_number})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setShowAddClientModal(true)}
                className="p-2.5 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                title={t('add_new_client')}
              >
                <PlusIcon className="h-5 w-5" />
              </button>
            </div>

            {/* Package Selection (Conditional) */}
            {usePackages ? (
                <div>
                    <label className="block text-sm font-medium text-gray-700">{t('select_package') || 'اختر باقة الطباعة'}</label>
                    <select
                        name="package"
                        value={formData.package}
                        onChange={handleChange}
                        className="mt-1 block w-full pl-3 pr-10 py-2 border-gray-300 rounded-md focus:ring-indigo-500"
                        required={usePackages}
                    >
                        <option value="">{t('select_a_package') || 'اختر باقة...'}</option>
                        {availablePackages.map(pkg => (
                            <option key={pkg.id} value={pkg.id}>{pkg.name} ({pkg.price})</option>
                        ))}
                    </select>
                </div>
            ) : (
                /* Delivery Date */
                <div>
                  <label htmlFor="delivery_date" className="block text-sm font-medium text-gray-700">{t('delivery_date')}</label>
                  <input
                    type="date"
                    id="delivery_date"
                    name="delivery_date"
                    value={formData.delivery_date}
                    onChange={handleChange}
                    className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                    required
                  />
                </div>
            )}
          </div>

          {/* Delivery Date Row (if in package mode) */}
          {usePackages && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <label htmlFor="delivery_date" className="block text-sm font-medium text-gray-700">{t('delivery_date')}</label>
                    <input
                      type="date"
                      id="delivery_date"
                      name="delivery_date"
                      value={formData.delivery_date}
                      onChange={handleChange}
                      className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                      required
                    />
                </div>
              </div>
          )}

          {/* Notes and Design File Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="notes" className="block text-sm font-medium text-gray-700">{t('notes')}</label>
              <textarea
                id="notes"
                name="notes"
                rows="3"
                value={formData.notes}
                onChange={handleChange}
                className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
              ></textarea>
            </div>
            <div>
              <label htmlFor="design_file_info" className="block text-sm font-medium text-gray-700">{t('design_file_info')}</label>
              <div className="mt-1 flex rounded-md shadow-sm">
                <textarea
                  id="design_file_info"
                  name="design_file_info"
                  rows="3"
                  value={formData.design_file_info}
                  onChange={handleChange}
                  className="flex-1 block w-full rounded-none rounded-l-md sm:text-sm border-gray-300"
                  placeholder={t('design_file_info_placeholder')}
                ></textarea>
                <button
                  type="button"
                  onClick={handleCopyDesignFileLink}
                  className="inline-flex items-center px-3 rounded-r-md border border-l-0 border-gray-300 bg-gray-50 text-gray-500 hover:bg-gray-100"
                  title={t('copy_link_to_clipboard_title')}
                >
                  <ClipboardDocumentIcon className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Status */}
      <div>
        <label htmlFor="status" className="block text-sm font-medium text-gray-700">{t('status')}</label>
        <select
          id="status"
          name="status"
          value={formData.status}
          onChange={handleChange}
          className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
        >
          {initialData.details ? (
            <>
              <option value="pending">{t('print_status_pending')}</option>
              <option value="in_progress">{t('print_status_in_progress')}</option>
              <option value="completed">{t('print_status_completed')}</option>
              <option value="ready_for_delivery">{t('print_status_ready_for_delivery')}</option>
              <option value="delivered">{t('print_status_delivered')}</option>
              <option value="cancelled">{t('print_status_cancelled')}</option>
            </>
          ) : (
            <option value="pending">{t('pending')}</option>
          )}
        </select>
      </div>

      {isManager && (
        <>
          {/* Print Job Items */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">{t('print_items')}</h3>
            {formData.items.map((item, index) => (
              <div key={item.id || index} className="p-4 border border-gray-200 rounded-md space-y-4 relative">
                <button
                  type="button"
                  onClick={() => handleRemovePrintJobItem(index)}
                  className="absolute top-2 right-2 text-gray-400 hover:text-gray-600"
                >
                  <XMarkIcon className="h-5 w-5" />
                </button>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Service Item Selection */}
                  <div className="md:col-span-2">
                    <label className="block text-sm font-bold text-indigo-700 mb-1">{t('select_service')}</label>
                    <select
                        value={item.service_item_id || ''}
                        onChange={(e) => handleServiceChange(index, e.target.value)}
                        className="mt-1 block w-full pl-3 pr-10 py-2 border-indigo-300 bg-indigo-50 rounded-md focus:ring-indigo-500"
                    >
                        <option value="">{t('select_a_service')}</option>
                        {availableServices.map(svc => (
                            <option key={svc.id} value={svc.id}>{svc.name} ({svc.unit_price} ج.س)</option>
                        ))}
                    </select>
                  </div>

                  {/* Basic Item Info (Quantity & Price) */}
                  <div>
                    <label htmlFor={`quantity-${index}`} className="block text-sm font-medium text-gray-700">{t('quantity')}</label>
                    <input
                      type="number"
                      id={`quantity-${index}`}
                      name="quantity"
                      value={item.quantity}
                      onChange={(e) => handleItemChange(index, e)}
                      className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor={`unit_price-${index}`} className="block text-sm font-medium text-gray-700">{t('unit_price')}</label>
                    <input
                      type="number"
                      step="0.01"
                      id={`unit_price-${index}`}
                      name="unit_price"
                      value={item.unit_price}
                      onChange={(e) => handleItemChange(index, e)}
                      className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                      required
                    />
                  </div>

                  {/* Advanced Options Toggle */}
                  <div className="md:col-span-2">
                      <button
                        type="button"
                        onClick={() => setShowAdvancedItems(prev => ({...prev, [index]: !prev[index]}))}
                        className="text-xs text-indigo-600 font-bold hover:underline flex items-center"
                      >
                        {showAdvancedItems[index] ? t('hide_advanced') : t('show_advanced')}
                      </button>
                  </div>

                  {showAdvancedItems[index] && (
                    <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 mt-2 p-3 bg-gray-50 rounded-md border border-gray-200 animate-fadeIn">
                        {/* Description */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">{t('description')}</label>
                            {item.use_custom_description ? (
                            <input
                                type="text"
                                name="custom_description"
                                value={item.custom_description}
                                onChange={(e) => handleItemChange(index, e)}
                                className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                                placeholder={t('enter_custom_description')}
                            />
                            ) : (
                            <select
                                name="description_option_id"
                                value={item.description_option_id}
                                onChange={(e) => handleItemChange(index, e)}
                                className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                            >
                                <option value="">{t('select_description')}</option>
                                {initialData.descriptionOptions.map(option => (
                                <option key={option.id} value={option.id}>{option.name}</option>
                                ))}
                            </select>
                            )}
                            <div className="mt-1 flex items-center">
                            <input
                                type="checkbox"
                                name="use_custom_description"
                                checked={item.use_custom_description}
                                onChange={(e) => handleItemChange(index, e)}
                                className="h-4 w-4 text-indigo-600 border-gray-300 rounded"
                            />
                            <label className="ml-2 text-xs text-gray-600">{t('use_custom_description')}</label>
                            </div>
                        </div>

                        {/* Print Type */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">{t('print_type')}</label>
                            {item.use_custom_print_type ? (
                            <input
                                type="text"
                                name="custom_print_type"
                                value={item.custom_print_type}
                                onChange={(e) => handleItemChange(index, e)}
                                className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                                placeholder={t('enter_custom_print_type')}
                            />
                            ) : (
                            <select
                                name="print_type_option_id"
                                value={item.print_type_option_id}
                                onChange={(e) => handleItemChange(index, e)}
                                className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                            >
                                <option value="">{t('select_print_type')}</option>
                                {initialData.typeOptions.map(option => (
                                <option key={option.id} value={option.id}>{option.name}</option>
                                ))}
                            </select>
                            )}
                            <div className="mt-1 flex items-center">
                            <input
                                type="checkbox"
                                name="use_custom_print_type"
                                checked={item.use_custom_print_type}
                                onChange={(e) => handleItemChange(index, e)}
                                className="h-4 w-4 text-indigo-600 border-gray-300 rounded"
                            />
                            <label className="ml-2 text-xs text-gray-600">{t('use_custom_print_type')}</label>
                            </div>
                        </div>

                        {/* Size */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">{t('size')}</label>
                            {item.use_custom_size ? (
                            <input
                                type="text"
                                name="custom_size"
                                value={item.custom_size}
                                onChange={(e) => handleItemChange(index, e)}
                                className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                                placeholder={t('enter_custom_size')}
                            />
                            ) : (
                            <select
                                name="size_option_id"
                                value={item.size_option_id}
                                onChange={(e) => handleItemChange(index, e)}
                                className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                            >
                                <option value="">{t('select_size')}</option>
                                {initialData.sizeOptions.map(option => (
                                <option key={option.id} value={option.id}>{option.name}</option>
                                ))}
                            </select>
                            )}
                            <div className="mt-1 flex items-center">
                            <input
                                type="checkbox"
                                name="use_custom_size"
                                checked={item.use_custom_size}
                                onChange={(e) => handleItemChange(index, e)}
                                className="h-4 w-4 text-indigo-600 border-gray-300 rounded"
                            />
                            <label className="ml-2 text-xs text-gray-600">{t('use_custom_size')}</label>
                            </div>
                        </div>

                        {/* Material */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700">{t('material')}</label>
                            {item.use_custom_material ? (
                            <input
                                type="text"
                                name="custom_material"
                                value={item.custom_material}
                                onChange={(e) => handleItemChange(index, e)}
                                className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                                placeholder={t('enter_custom_material')}
                            />
                            ) : (
                            <select
                                name="material_option_id"
                                value={item.material_option_id}
                                onChange={(e) => handleItemChange(index, e)}
                                className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                            >
                                <option value="">{t('select_material')}</option>
                                {initialData.materialOptions.map(option => (
                                <option key={option.id} value={option.id}>{option.name}</option>
                                ))}
                            </select>
                            )}
                            <div className="mt-1 flex items-center">
                            <input
                                type="checkbox"
                                name="use_custom_material"
                                checked={item.use_custom_material}
                                onChange={(e) => handleItemChange(index, e)}
                                className="h-4 w-4 text-indigo-600 border-gray-300 rounded"
                            />
                            <label className="ml-2 text-xs text-gray-600">{t('use_custom_material')}</label>
                            </div>
                        </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={handleAddPrintJobItem}
              className="w-full flex justify-center py-2 px-4 border border-dashed border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <PlusIcon className="h-5 w-5 mr-2" />
              {t('add_print_item')}
            </button>
          </div>

          {/* Discount and Total */}
          <div className="border-t pt-4 space-y-2">
            <div className="flex justify-between items-center text-gray-600">
                <span>{t('subtotal') || 'الإجمالي قبل الخصم'}:</span>
                <span className="font-bold">{calculateTotalAmount().toFixed(2)}</span>
            </div>
            
            <div className="flex justify-between items-center">
                <label htmlFor="discount_amount" className="font-medium text-gray-700">
                    {t('discount_amount_label') || 'مبلغ الخصم'}
                </label>
                <div className="w-32">
                    <input
                        type="number"
                        id="discount_amount"
                        name="discount_amount"
                        value={formData.discount_amount}
                        onChange={handleChange}
                        className="block w-full p-2 border border-gray-300 rounded-md text-right text-red-600 font-bold"
                        placeholder="0.00"
                    />
                </div>
            </div>
            <p className="text-[10px] text-gray-400 italic text-right">
                {t('discount_cap_hint', { cap: discountCap })}
            </p>

            <div className="flex justify-between items-center text-xl border-t pt-2 text-indigo-700 font-bold">
                <span>{t('total_amount')}:</span>
                <span>{(calculateTotalAmount() - (parseFloat(formData.discount_amount) || 0)).toFixed(2)}</span>
            </div>
          </div>

          {/* Initial Payment - Only for new jobs */}
          {!printJobId && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="initial_paid_amount" className="block text-sm font-medium text-gray-700">{t('initial_paid_amount')}</label>
                <input
                  type="number"
                  step="0.01"
                  id="initial_paid_amount"
                  name="initial_paid_amount"
                  value={formData.initial_paid_amount}
                  onChange={handleChange}
                  className="mt-1 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md"
                />
              </div>
              <div>
                <label htmlFor="payment_method" className="block text-sm font-medium text-gray-700">{t('payment_method')}</label>
                <select
                  id="payment_method"
                  name="payment_method"
                  value={formData.payment_method}
                  onChange={handleChange}
                  className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
                >
                  <option value="cash">{t('payment_method_cash')}</option>
                  <option value="bankak">{t('payment_method_bankak')}</option>
                  <option value="check">{t('payment_method_check')}</option>
                  <option value="bank_transfer">{t('payment_method_bank_transfer')}</option>
                  <option value="other">{t('payment_method_other')}</option>
                </select>
              </div>
            </div>
          )}
        </>
      )}

      {/* Submit and Cancel Buttons */}
      <div className="flex justify-end gap-4">
        <button
          type="button"
          onClick={onCancel}
          className="py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
        >
          {t('cancel')}
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-300"
        >
          {isSubmitting ? t('saving') : (printJobId ? t('update_print_job') : t('create_print_job'))}
        </button>
      </div>

      {/* Add Client Modal */}
      {showAddClientModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-full max-w-2xl shadow-lg rounded-md bg-white">
            <div className="mt-3 text-center">
              <h3 className="text-lg leading-6 font-medium text-gray-900">{t('add_new_client')}</h3>
              <div className="mt-2 px-7 py-3">
                <ClientForm
                  onClientAdded={handleClientAdded}
                  setSubmitHandler={(handler) => (clientFormSubmitHandlerRef.current = handler)}
                />
              </div>
              <div className="items-center px-4 py-3">
                <button
                  id="cancel-add-client"
                  onClick={handleCancelClientForm}
                  className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md mr-2 hover:bg-gray-300"
                >
                  {t('cancel')}
                </button>
                <button
                  id="confirm-add-client"
                  onClick={handleSubmitClientForm}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
                >
                  {t('add_client')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

export default PrintJobForm;