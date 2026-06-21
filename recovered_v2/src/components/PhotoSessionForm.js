// src/components/PhotoSessionForm.js
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  getClients,
  getPhotographyPackages,
  getPhotographers,
  getServices, // NEW
  getSystemSettings, // NEW
  createPhotoSession,

  updatePhotoSession
} from '../services/apiService';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import ClientForm from './ClientForm';
import { PlusIcon, XMarkIcon, ClipboardDocumentIcon } from '@heroicons/react/24/solid'; // Added ClipboardDocumentIcon
import { useTranslation } from 'react-i18next';

/**
 * PhotoSessionForm Component
 * A form for adding new photo sessions or editing existing ones.
 * It fetches clients, photography packages, and photographers to populate dropdowns.
 * Now includes the ability to add a new client directly from the form.
 *
 * Props:
 * - onSessionSaved: Callback function to execute after a photo session is successfully saved.
 * - sessionId: The ID of the photo session to edit (if in edit mode).
 * - initialData: Initial data to pre-fill the form (for editing).
 * - isManager: Boolean indicating if the current user has manager privileges.
 */
function PhotoSessionForm({ onSessionSaved, sessionId, initialData, isManager }) {
  console.log("--- PhotoSessionForm.js LOADED ---");
  const { authToken } = useAuth();
  const { showToast } = useToast();
  const { t } = useTranslation();

  const [formData, setFormData] = useState({
    client_id: '',
    package_id: '',
    photographer_id: '',
    session_date: '',
    // MODIFIED: Replaced session_time with start and end times
    session_start_time: '',
    session_end_time: '',
    location: '',
    total_amount: '',
    status: 'scheduled', // Default status
    notes: '',
    digital_photos_delivered: false,
    printed_photos_delivered: false,
    album_delivered: false,
    frame_delivered: false,
    event_type: '',
    final_delivery_date: '',
    num_digital_photos_delivered: 0,
    num_printed_photos_delivered: 0,
    photo_serial_number: '',
    final_gallery_link: '',
    agreement_notes: '',
    payment_method: 'cash', // Add payment_method to state
    initial_payment: '', // Add initial_payment for initial payment
    discount_amount: 0, // NEW
  });

  const [clients, setClients] = useState([]);
  const [packages, setPackages] = useState([]);
  const [photographers, setPhotographers] = useState([]);
  const [availableServices, setAvailableServices] = useState([]); // NEW
  const [selectedItems, setSelectedItems] = useState([]); // NEW
  const [usePackages, setUsePackages] = useState(true); // NEW: Toggle mode
  const [discountCap, setDiscountCap] = useState(15); // NEW: System setting for discount cap
  const [loading, setLoading] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [showAddClientModal, setShowAddClientModal] = useState(false);

  const clientFormSubmitHandlerRef = useRef(null);

  const fetchDependencies = useCallback(async () => {
    if (!authToken) {
      showToast(t('error_no_auth_token_login'), 'error');
      setLoading(false);
      return;
    }
    try {
      const [clientsData, packagesData, photographersData, servicesData, settingsData] = await Promise.all([
        getClients(authToken),
        getPhotographyPackages(authToken),
        getPhotographers(authToken),
        getServices(authToken), // NEW
        getSystemSettings(authToken), // NEW: Fetch discount cap
      ]);
      setClients(clientsData.results || []);
      setPackages(packagesData.results || []);
      setPhotographers(photographersData.results || []);
      setAvailableServices(servicesData.results || []); // NEW
      if (settingsData && settingsData.discount_cap !== undefined) {
        setDiscountCap(settingsData.discount_cap);
      }
    } catch (err) {

      console.error('Error fetching form dependencies:', err);
      showToast(t('photo_session_form_fetch_dependencies_error', { error: err.message }), 'error');
      setErrors({ general: t('photo_session_form_fetch_dependencies_error', { error: err.message }) });
    } finally {
      setLoading(false);
    }
  }, [authToken, showToast, t]);

  useEffect(() => {
    fetchDependencies();
  }, [fetchDependencies]);

  // Populate form data when initialData or sessionId changes (for edit mode)
  useEffect(() => {
    if (initialData) {
      // Parse session_time into start and end times for existing data
      let start_time = '';
      let end_time = '';
      if (initialData.session_time && initialData.session_time.includes('-')) {
        [start_time, end_time] = initialData.session_time.split('-');
      } else if (initialData.session_time) {
        start_time = initialData.session_time.substring(0, 5); // Fallback if not a range
      }

      setFormData({
        client_id: initialData.client?.id || '',
        package_id: initialData.package?.id || '',
        photographer_id: initialData.photographer?.id || '',
        session_date: initialData.session_date || '',
        session_start_time: start_time, // Set parsed start time
        session_end_time: end_time,     // Set parsed end time
        location: initialData.location || '',
        total_amount: initialData.total_amount || '',
        status: initialData.status || 'scheduled',
        notes: initialData.notes || '',
        digital_photos_delivered: initialData.digital_photos_delivered || false,
        printed_photos_delivered: initialData.printed_photos_delivered || false,
        album_delivered: initialData.album_delivered || false,
        frame_delivered: initialData.frame_delivered || false,
        event_type: initialData.event_type || '',
        final_delivery_date: initialData.final_delivery_date || '',
        num_digital_photos_delivered: initialData.num_digital_photos_delivered || 0,
        num_printed_photos_delivered: initialData.num_printed_photos_delivered || 0,
        photo_serial_number: initialData.photo_serial_number || '',
        final_gallery_link: initialData.final_gallery_link || '',
        agreement_notes: initialData.agreement_notes || '',
      });
    } else {
      // Reset form for new entry if initialData is null
      setFormData({
        client_id: '',
        package_id: '',
        photographer_id: '',
        session_date: '',
        session_start_time: '', // Reset start time
        session_end_time: '',   // Reset end time
        location: '',
        total_amount: '',
        status: 'scheduled',
        notes: '',
        digital_photos_delivered: false,
        printed_photos_delivered: false,
        album_delivered: false,
        frame_delivered: false,
        event_type: '',
        final_delivery_date: '',
        num_digital_photos_delivered: 0,
        num_printed_photos_delivered: 0,
        photo_serial_number: '',
        final_gallery_link: '',
        financial_status: 'incomplete',
        agreement_notes: '',
      });
    }
    setErrors({}); // Clear errors on initial data change
  }, [initialData, sessionId]);

  // useEffect for auto-filling final_delivery_date
  useEffect(() => {
    // Only auto-fill for new sessions AND if session_date is set AND final_delivery_date is empty (or not a valid date)
    if (formData.session_date && !sessionId && !formData.final_delivery_date) {
      const sessionDate = new Date(formData.session_date);
      if (!isNaN(sessionDate.getTime())) { // Check if it's a valid date
        sessionDate.setDate(sessionDate.getDate() + 15); // Add 15 days
        const year = sessionDate.getFullYear();
        const month = String(sessionDate.getMonth() + 1).padStart(2, '0'); // Months are 0-indexed
        const day = String(sessionDate.getDate()).padStart(2, '0');
        setFormData(prevData => ({
          ...prevData,
          final_delivery_date: `${year}-${month}-${day}`
        }));
      }
    }
  }, [formData.session_date, sessionId, formData.final_delivery_date]); // Added final_delivery_date to dependency

  const handleChange = useCallback((e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prevData) => {
      let newData = {
        ...prevData,
        [name]: type === 'checkbox' ? checked : value,
      };

      // Logic for package selection: auto-fill total_amount
      if (name === 'package_id') {
        const selectedPackage = packages.find(pkg => pkg.id === parseInt(value));
        if (selectedPackage) {
          newData.total_amount = parseFloat(selectedPackage.price).toFixed(2); 
        } else {
          newData.total_amount = ''; 
        }
        // Also update initial_payment if it's empty
        // Removed auto-fill of initial_payment with total_amount to default to 0
        // if (!prevData.initial_payment) { 
        //   newData.initial_payment = newData.total_amount;
        // }
      }

      // Logic for auto-filling initial_payment when total_amount changes
      // Removed auto-fill of initial_payment with total_amount to default to 0
      // if (name === 'total_amount') {
      //   if (!prevData.initial_payment) { 
      //     newData.initial_payment = value;
      //   }
      // }
      return newData;
    });
    setErrors((prevErrors) => ({ ...prevErrors, [name]: '' })); // Clear specific error on change
  }, [packages]);

  // NEW: Handle Discount Blur Warning
  const handleDiscountBlur = useCallback(() => {
    if (formData.discount_amount && parseFloat(formData.discount_amount) > 0) {
      const discount = parseFloat(formData.discount_amount);
      const total = parseFloat(formData.total_amount);
      const capAmount = total * (discountCap / 100);
      
      if (discount > capAmount) {
        showToast(t('warning_discount_exceeds_cap', { amount: discount, cap: discountCap }), 'warning');
      }
    }
  }, [formData.discount_amount, formData.total_amount, discountCap, showToast, t]);

  // NEW: Handle Item Management
  const handleAddItem = (serviceId) => {
    const service = availableServices.find(s => s.id === parseInt(serviceId));
    if (service) {
      setSelectedItems(prev => [...prev, { service: service.id, service_name: service.name, quantity: 1, price_at_sale: service.unit_price }]);
    }
  };

  const handleRemoveItem = (index) => {
    setSelectedItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleItemQuantityChange = (index, newQty) => {
    setSelectedItems(prev => prev.map((item, i) => i === index ? { ...item, quantity: parseInt(newQty) } : item));
  };

  // NEW: Calculate Total Dynamically
  useEffect(() => {
    let total = 0;
    if (usePackages && formData.package_id) {
      const pkg = packages.find(p => p.id === parseInt(formData.package_id));
      if (pkg) total += parseFloat(pkg.price);
    }
    // Add items total
    total += selectedItems.reduce((sum, item) => sum + (parseFloat(item.price_at_sale) * item.quantity), 0);
    
    setFormData(prev => ({ ...prev, total_amount: total.toFixed(2) }));
  }, [selectedItems, formData.package_id, usePackages, packages]);

  const validateForm = useCallback(() => {

    const newErrors = {};
    if (!formData.client_id) newErrors.client_id = t('validation_client_required');
    if (!formData.session_date) newErrors.session_date = t('validation_session_date_required');
    if (!formData.total_amount || parseFloat(formData.total_amount) <= 0) {
      newErrors.total_amount = t('validation_total_amount_positive');
    }

    // NEW: Validate initial payment amount
    if (formData.initial_payment && parseFloat(formData.initial_payment) > parseFloat(formData.total_amount)) {
      newErrors.initial_payment = t('validation_paid_amount_not_exceed_total');
    }

    // NEW: Validate session time range
    if (formData.session_start_time && formData.session_end_time) {
      if (formData.session_start_time >= formData.session_end_time) {
        newErrors.session_time_range = t('validation_end_time_after_start_time');
      }
    }

    // NEW: Mandatory Discount Cap Validation
    if (formData.discount_amount && parseFloat(formData.discount_amount) > 0) {
      const discount = parseFloat(formData.discount_amount);
      const total = parseFloat(formData.total_amount);
      
      if (discount > total) {
        newErrors.discount_amount = t('validation_discount_too_high');
      } else if (!isManager) {
        // If not manager, check against cap percentage
        const capAmount = total * (discountCap / 100);
        if (discount > capAmount) {
          newErrors.discount_amount = t('validation_discount_exceeds_cap', { cap: discountCap });
        }
      }
      // If user IS a manager, they can override the cap, but we still validate it's not > total.
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [formData, t]);

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    setErrors({});
    if (!validateForm()) {
      showToast(t('toast_correct_form_errors'), 'error');
      return;
    }

    if (!authToken) {
      showToast(t('error_no_auth_token_login'), 'error');
      setIsSubmitting(false); // Ensure button is re-enabled
      return;
    }

    setIsSubmitting(true);
    try {
      let response;
      // Combine start and end times into session_time string
      const sessionTimeCombined = (formData.session_start_time && formData.session_end_time)
        ? `${formData.session_start_time}-${formData.session_end_time}`
        : null;

      const dataToSubmit = {
        ...formData,
        items: selectedItems, // NEW
        total_amount: parseFloat(formData.total_amount),
        discount_amount: parseFloat(formData.discount_amount) || 0, // NEW
        initial_payment: parseFloat(formData.initial_payment) || 0,

        session_date: formData.session_date,
        session_time: sessionTimeCombined, // Use the combined time string
        location: formData.location || null,
        notes: formData.notes || null,
        package_id: formData.package_id || null,
        photographer_id: formData.photographer_id || null,
        event_type: formData.event_type || null,
        final_delivery_date: formData.final_delivery_date || null,
        num_digital_photos_delivered: formData.num_digital_photos_delivered || 0,
        num_printed_photos_delivered: formData.num_printed_photos_delivered || 0,
        photo_serial_number: formData.photo_serial_number || null,
        final_gallery_link: formData.final_gallery_link || null,
        agreement_notes: formData.agreement_notes || null,
      };

      // Remove individual time fields as they are combined into session_time
      delete dataToSubmit.session_start_time;
      delete dataToSubmit.session_end_time;

      if (sessionId) {
        response = await updatePhotoSession(sessionId, dataToSubmit);
      } else {
        response = await createPhotoSession(dataToSubmit);
      }
      onSessionSaved(response);
    } catch (err) {
      console.error('Error saving photo session:', err);
      const errorMessage = err.message || t('photo_session_form_unexpected_error');
      setErrors({ general: errorMessage });
      showToast(t('toast_save_photo_session_failed', { error: errorMessage }), 'error');
    } finally {
      setIsSubmitting(false);
    }
  }, [authToken, formData, sessionId, onSessionSaved, showToast, validateForm, t]);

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

    if (newClient) {
      showToast(t('client_added_success'), 'success');
      await fetchDependencies();

      setFormData(prevData => ({
        ...prevData,
        client_id: newClient.id,
      }));
    }
  }, [showToast, fetchDependencies, t]);

  // Function to copy final_gallery_link to clipboard
  const handleCopyLinkToClipboard = useCallback(() => {
    if (formData.final_gallery_link) {
      const textarea = document.createElement('textarea');
      textarea.value = formData.final_gallery_link;
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        showToast(t('toast_gallery_link_copied'), 'success');
      } catch (err) {
        console.error('Failed to copy link:', err);
        showToast(t('toast_failed_to_copy_link'), 'error');
      }
      document.body.removeChild(textarea);
    } else {
      showToast(t('toast_no_gallery_link'), 'info');
    }
  }, [formData.final_gallery_link, showToast, t]);


  if (loading) {
    return (
      <div className="text-center py-10">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
        <p className="text-gray-700 mt-4">{t('loading_data')}</p>
      </div>
    );
  }

  const EVENT_TYPE_OPTIONS = [
    { value: '', label: t('event_type_select_optional') },
    { value: 'wedding', label: t('event_type_wedding') },
    { value: 'portrait', label: t('event_type_portrait') },
    { value: 'product', label: t('event_type_product') },
    { value: 'event', label: t('event_type_event') },
    { value: 'other', label: t('event_type_other') },
  ];

  const PHOTO_SESSION_STATUS_OPTIONS = [
    { value: 'scheduled', label: t('photo_session_status_scheduled') },
    { value: 'in_shooting', label: t('photo_session_status_in_shooting') },
    { value: 'in_editing', label: t('photo_session_status_in_editing') },
    { value: 'in_printing', label: t('photo_session_status_in_printing') },
    { value: 'ready_for_delivery', label: t('photo_session_status_ready_for_delivery') },
    { value: 'delivered', label: t('photo_session_status_delivered') },
  ];

  const PAYMENT_METHOD_OPTIONS = [
    { value: 'cash', label: t('payment_method_cash') },
    { value: 'bankak', label: t('payment_method_bankak') },
    { value: 'check', label: t('payment_method_check') },
    { value: 'bank_transfer', label: t('payment_method_bank_transfer') },
    { value: 'other', label: t('payment_method_other') },
  ];

  const FINANCIAL_STATUS_OPTIONS = [
    { value: 'incomplete', label: t('financial_status_incomplete') },
    { value: 'partially_paid', label: t('financial_status_partially_paid') },
    { value: 'fully_paid', label: t('financial_status_fully_paid') },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-6 p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">
        {sessionId ? t('photo_session_form_edit_title') : t('photo_session_form_add_title')}
      </h2>

      {errors.general && (
        <p className="text-red-600 text-center bg-red-100 p-3 rounded-md border border-red-200">
          {errors.general}
        </p>
      )}

      {/* Client Select with Add New Client Button */}
      <div>
        <label htmlFor="client_id" className="block text-sm font-medium text-gray-700 mb-1">
          {t('client_label')} <span className="text-red-500">*</span>
        </label>
        <div className="flex items-center gap-2">
          <select
            id="client_id"
            name="client_id"
            value={formData.client_id}
            onChange={handleChange}
            className={`mt-1 block w-full p-3 border ${errors.client_id ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500`}
            required
          >
            <option value="">{t('photo_session_form_select_client')}</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {t('client_display_format', { name: client.name, phone: client.phone })}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowAddClientModal(true)}
            className="p-2 bg-green-500 text-white rounded-full hover:bg-green-600 transition duration-300 transform hover:scale-105"
            title={t('photo_session_form_add_client_title')}
          >
            <PlusIcon className="h-5 w-5" />
          </button>
        </div>
        {errors.client_id && <p className="mt-1 text-sm text-red-600">{errors.client_id}</p>}
      </div>

      {/* Mode Toggle */}
      <div className="flex gap-4 p-4 bg-gray-50 rounded-lg justify-center mb-6">
          <button type="button" onClick={() => setUsePackages(true)} className={`px-4 py-2 rounded-md font-bold transition-all ${usePackages ? 'bg-blue-600 text-white shadow-md' : 'text-gray-600'}`}>
              {t('use_packages_mode') || 'نظام الباقات'}
          </button>
          <button type="button" onClick={() => setUsePackages(false)} className={`px-4 py-2 rounded-md font-bold transition-all ${!usePackages ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-600'}`}>
              {t('use_items_mode') || 'بناء يدوي (أصناف)'}
          </button>
      </div>

      {/* Dynamic Builder Section */}
      <div className="p-4 border border-gray-200 rounded-lg">
          {usePackages && (
            <div className="mb-4">
              <label htmlFor="package_id" className="block text-sm font-medium text-gray-700 mb-1">
                {t('package_label')}
              </label>
              <select
                id="package_id"
                name="package_id"
                value={formData.package_id}
                onChange={handleChange}
                className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">{t('photo_session_form_select_package')}</option>
                {packages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {t('package_display_format', { name: pkg.name, price: parseFloat(pkg.price).toFixed(2) })}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="mt-4">
            <h4 className="text-sm font-bold text-gray-600 mb-3">{t('add_extra_services') || 'إضافة خدمات/أصناف'}</h4>
            <div className="flex gap-2 mb-4">
                <select onChange={(e) => { if(e.target.value) { handleAddItem(e.target.value); e.target.value = ''; } }} className="block w-full p-2 border border-gray-300 rounded-md">
                    <option value="">{t('select_service_to_add') || 'اختر خدمة لإضافتها...'}</option>
                    {availableServices.map(s => <option key={s.id} value={s.id}>{s.name} ({s.unit_price} ج.س)</option>)}
                </select>
            </div>

            {selectedItems.length > 0 && (
                <div className="space-y-2">
                    {selectedItems.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between p-2 bg-white border rounded shadow-sm">
                            <span className="text-sm font-medium">{item.service_name}</span>
                            <div className="flex items-center gap-3">
                                <input type="number" min="1" value={item.quantity} onChange={(e) => handleItemQuantityChange(idx, e.target.value)} className="w-16 p-1 border rounded text-center text-xs" />
                                <span className="text-xs font-bold">{(item.price_at_sale * item.quantity).toFixed(2)}</span>
                                <button type="button" onClick={() => handleRemoveItem(idx)} className="text-red-500 hover:text-red-700"><XMarkIcon className="h-4 w-4" /></button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
          </div>
      </div>

      {/* Photographer Select */}

      <div>
        <label htmlFor="photographer_id" className="block text-sm font-medium text-gray-700 mb-1">
          {t('photographer_label')}
        </label>
        <select
          id="photographer_id"
          name="photographer_id"
          value={formData.photographer_id}
          onChange={handleChange}
          className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
        >
          <option value="">{t('photo_session_form_select_photographer')}</option>
          {photographers.map((photographer) => (
            <option key={photographer.id} value={photographer.id}>
              {photographer.name}
            </option>
          ))}
        </select>
      </div>

      {/* Session Date */}
      <div>
        <label htmlFor="session_date" className="block text-sm font-medium text-gray-700 mb-1">
          {t('photo_session_session_date_label')} <span className="text-red-500">*</span>
        </label>
        <input
          type="date"
          id="session_date"
          name="session_date"
          value={formData.session_date}
          onChange={handleChange}
          className={`mt-1 block w-full p-3 border ${errors.session_date ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500`}
          required
        />
        {errors.session_date && <p className="mt-1 text-sm text-red-600">{errors.session_date}</p>}
      </div>

      {/* MODIFIED: Session Time Range */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="session_start_time" className="block text-sm font-medium text-gray-700 mb-1">
            {t('session_start_time_label')}
          </label>
          <input
            type="time"
            id="session_start_time"
            name="session_start_time"
            value={formData.session_start_time}
            onChange={handleChange}
            className={`mt-1 block w-full p-3 border ${errors.session_time_range ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500`}
          />
        </div>
        <div>
          <label htmlFor="session_end_time" className="block text-sm font-medium text-gray-700 mb-1">
            {t('session_end_time_label')}
          </label>
          <input
            type="time"
            id="session_end_time"
            name="session_end_time"
            value={formData.session_end_time}
            onChange={handleChange}
            className={`mt-1 block w-full p-3 border ${errors.session_time_range ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500`}
          />
        </div>
        {errors.session_time_range && <p className="mt-1 text-sm text-red-600 col-span-2">{errors.session_time_range}</p>}
      </div>

      {/* Location */}
      <div>
        <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-1">
          {t('location_label')}
        </label>
        <input
          type="text"
          id="location"
          name="location"
          value={formData.location}
          onChange={handleChange}
          className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          placeholder={t('location_placeholder')}
        />
      </div>

      {/* Total Amount & Discount */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="total_amount" className="block text-sm font-medium text-gray-700 mb-1">
            {t('total_amount_label')} <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            id="total_amount"
            name="total_amount"
            value={formData.total_amount}
            className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm bg-gray-100 font-bold text-blue-700"
            readOnly
          />
          <p className="mt-1 text-xs text-gray-500 font-medium italic">
            {t('discount_cap_hint', { cap: discountCap })}
          </p>
        </div>

        {isManager && (
          <div>
            <label htmlFor="discount_amount" className="block text-sm font-medium text-gray-700 mb-1">
              {t('discount_amount_label') || 'مبلغ الخصم (مبلغ مقطوع)'}
            </label>
            <input
              type="number"
              id="discount_amount"
              name="discount_amount"
              value={formData.discount_amount}
              onChange={handleChange}
              onBlur={handleDiscountBlur}
              className={`mt-1 block w-full p-3 border ${errors.discount_amount ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500`}
              placeholder="0.00"
            />
            {errors.discount_amount && <p className="mt-1 text-sm text-red-600">{errors.discount_amount}</p>}
          </div>
        )}
      </div>


      {/* Initial Payment Amount */}
      <div>
        <label htmlFor="initial_payment" className="block text-sm font-medium text-gray-700 mb-1">
          {t('initial_payment_label')}
        </label>
        <input
          type="number"
          id="initial_payment"
          name="initial_payment"
          value={formData.initial_payment}
          onChange={handleChange}
          className={`mt-1 block w-full p-3 border ${errors.initial_payment ? 'border-red-500' : 'border-gray-300'} rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500`}
          step="0.01"
          min="0"
          placeholder={t('initial_payment_placeholder')}
        />
        {errors.initial_payment && <p className="mt-1 text-sm text-red-600">{errors.initial_payment}</p>}
      </div>

      {/* Status - UPDATED OPTIONS */}
      <div>
        <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-1">
          {t('status_label')}
        </label>
        <select
          id="status"
          name="status"
          value={formData.status}
          onChange={handleChange}
          className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
        >
          {PHOTO_SESSION_STATUS_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      {/* Payment Method */}

      {/* Payment Method */}
      <div>
        <label htmlFor="payment_method" className="block text-sm font-medium text-gray-700 mb-1">
          {t('payment_method_label')}
        </label>
        <select
          id="payment_method"
          name="payment_method"
          value={formData.payment_method}
          onChange={handleChange}
          className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
        >
          {PAYMENT_METHOD_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      {/* Notes */}
      <div>
        <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-1">
          {t('notes_label')}
        </label>
        <textarea
          id="notes"
          name="notes"
          value={formData.notes}
          onChange={handleChange}
          rows="3"
          className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          placeholder={t('general_notes_placeholder')}
        ></textarea>
      </div>

      {/* --- NEW FIELDS SECTION --- */}
      <div className="border-t border-gray-200 pt-6 mt-6">
        <h3 className="text-xl font-semibold text-gray-700 mb-4">{t('additional_session_details_title')}</h3>

        {/* Event Type */}
        <div>
          <label htmlFor="event_type" className="block text-sm font-medium text-gray-700 mb-1">
            {t('event_type_label')}
          </label>
          <select
            id="event_type"
            name="event_type"
            value={formData.event_type}
            onChange={handleChange}
            className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          >
            {EVENT_TYPE_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>

        {/* Final Delivery Date - Auto-filled but editable */}
        <div>
          <label htmlFor="final_delivery_date" className="block text-sm font-medium text-gray-700 mb-1">
            {t('final_delivery_date_label')}
          </label>
          <input
            type="date"
            id="final_delivery_date"
            name="final_delivery_date"
            value={formData.final_delivery_date}
            onChange={handleChange}
            className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          />
          <p className="mt-1 text-sm text-gray-500">
            {t('final_delivery_date_autofill_hint')}
          </p>
        </div>

        {/* Number of Digital Photos Delivered */}
        <div>
          <label htmlFor="num_digital_photos_delivered" className="block text-sm font-medium text-gray-700 mb-1">
            {t('photo_session_details_num_digital_photos')}
          </label>
          <input
            type="number"
            id="num_digital_photos_delivered"
            name="num_digital_photos_delivered"
            value={formData.num_digital_photos_delivered}
            onChange={handleChange}
            className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            min="0"
          />
        </div>

        {/* Number of Printed Photos Delivered */}
        <div>
          <label htmlFor="num_printed_photos_delivered" className="block text-sm font-medium text-gray-700 mb-1">
            {t('printed_photos_delivered_label')}
          </label>
          <input
            type="number"
            id="num_printed_photos_delivered"
            name="num_printed_photos_delivered"
            value={formData.num_printed_photos_delivered}
            onChange={handleChange}
            className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            min="0"
          />
        </div>

        {/* Photo Serial Number */}
        <div>
          <label htmlFor="photo_serial_number" className="block text-sm font-medium text-gray-700 mb-1">
            {t('photo_serial_number_label')}
          </label>
          <input
            type="text"
            id="photo_serial_number"
            name="photo_serial_number"
            value={formData.photo_serial_number}
            onChange={handleChange}
            className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            placeholder={t('photo_serial_number_placeholder')}
          />
        </div>

        {/* Final Gallery Link with Copy Button */}
        <div>
          <label htmlFor="final_gallery_link" className="block text-sm font-medium text-gray-700 mb-1">
            {t('final_gallery_link_label')}
          </label>
          <div className="flex items-center gap-2">
          <textarea
              id="final_gallery_link"
              name="final_gallery_link"
              value={formData.final_gallery_link}
              onChange={handleChange}
              rows="3"
              className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder={t('final_gallery_link_placeholder')}
            ></textarea>
            <button
              type="button"
              onClick={handleCopyLinkToClipboard}
              className="p-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition duration-300 transform hover:scale-105"
              title={t('copy_link_to_clipboard_title')}
              disabled={!formData.final_gallery_link}
            >
              <ClipboardDocumentIcon className="h-5 w-5" />
            </button>
          </div>
          <p className="mt-1 text-sm text-gray-500">
            {t('final_gallery_link_label2')}
          </p>
        </div>

        

        {/* Agreement Notes */}
        <div>
          <label htmlFor="agreement_notes" className="block text-sm font-medium text-gray-700 mb-1">
            {t('agreement_notes_label')}
          </label>
          <textarea
            id="agreement_notes"
            name="agreement_notes"
            value={formData.agreement_notes}
            onChange={handleChange}
            rows="3"
            className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            placeholder={t('agreement_notes_placeholder')}
          ></textarea>
        </div>
      </div>
      {/* --- END NEW FIELDS SECTION --- */}


      {/* Delivery Status Checkboxes (Existing) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex items-center">
          <input
            id="digital_photos_delivered"
            name="digital_photos_delivered"
            type="checkbox"
            checked={formData.digital_photos_delivered}
            onChange={handleChange}
            className="h-5 w-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
          />
          <label htmlFor="digital_photos_delivered" className="ml-2 block text-sm font-medium text-gray-700">
            {t('digital_photos_delivered_checkbox')}
          </label>
        </div>
        <div className="flex items-center">
          <input
            id="printed_photos_delivered"
            name="printed_photos_delivered"
            type="checkbox"
            checked={formData.printed_photos_delivered}
            onChange={handleChange}
            className="h-5 w-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
          />
          <label htmlFor="printed_photos_delivered" className="ml-2 block text-sm font-medium text-gray-700">
            {t('printed_photos_delivered_checkbox')}
          </label>
        </div>
        <div className="flex items-center">
          <input
            id="album_delivered"
            name="album_delivered"
            type="checkbox"
            checked={formData.album_delivered}
            onChange={handleChange}
            className="h-5 w-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
          />
          <label htmlFor="album_delivered" className="ml-2 block text-sm font-medium text-gray-700">
            {t('album_delivered_checkbox')}
          </label>
        </div>
        <div className="flex items-center">
          <input
            id="frame_delivered"
            name="frame_delivered"
            type="checkbox"
            checked={formData.frame_delivered}
            onChange={handleChange}
            className="h-5 w-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
          />
          <label htmlFor="frame_delivered" className="ml-2 block text-sm font-medium text-gray-700">
            {t('frame_delivered_checkbox')}
          </label>
        </div>
      </div>

      <div className="flex justify-end gap-4 mt-6">
        <button
          type="button"
          onClick={() => onSessionSaved()}
          className="px-6 py-3 bg-gray-300 text-gray-800 font-semibold rounded-md shadow-md hover:bg-gray-400 transition duration-300 ease-in-out"
          disabled={isSubmitting}
        >
          {t('cancel_button')}
        </button>
        <button
          type="submit"
          className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-md shadow-md hover:bg-blue-700 transition duration-300 ease-in-out transform hover:scale-105"
          disabled={isSubmitting}
        >
          {isSubmitting ? t('saving_button') : (sessionId ? t('save_changes_button') : t('add_session_button'))}
        </button>
      </div>

      {/* Modal for adding a new client */}
      {showAddClientModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6 relative">
            <button
              onClick={handleCancelClientForm}
              className="absolute top-3 right-3 text-gray-500 hover:text-gray-700 p-1 rounded-full bg-gray-100 hover:bg-gray-200 transition"
              title={t('close_button')}
            >
              <XMarkIcon className="h-6 w-6" />
            </button>
            <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">
              {t('add_new_client_title')}
            </h2>
            <form onSubmit={handleSubmitClientForm} className="space-y-6">
              <ClientForm
                onClientSaved={handleClientAdded}
                wrapInForm={false}
                onSubmit={(submitFn) => (clientFormSubmitHandlerRef.current = submitFn)}
                onCancel={handleCancelClientForm}
              />
            </form>
          </div>
        </div>
      )}
    </form>
  );
}

export default PhotoSessionForm;
