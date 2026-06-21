import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { PlusCircleIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import { getServices, createService, updateService, deleteService } from '../services/apiService';
import { useToast } from '../contexts/ToastContext';
import ConfirmationModal from './ConfirmationModal';
import ServiceItemForm from './ServiceItemForm'; // NEW

function ServiceItemManagement() {
    const { t } = useTranslation();
    const { showToast } = useToast();
    const [services, setServices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingService, setEditingService] = useState(null);
    const [formData, setFormData] = useState({ name: '', unit_price: '', category: 'photography', is_active: true });
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [serviceToDelete, setServiceToDelete] = useState(null);

    const fetchServices = useCallback(async () => {
        setLoading(true);
        try {
            const data = await getServices();
            setServices(data.results || data);
        } catch (err) {
            showToast(t('error_fetch_services'), 'error');
        } finally {
            setLoading(false);
        }
    }, [showToast, t]);

    useEffect(() => { fetchServices(); }, [fetchServices]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingService) {
                await updateService(editingService.id, formData);
                showToast(t('service_updated_success'), 'success');
            } else {
                await createService(formData);
                showToast(t('service_created_success'), 'success');
            }
            setShowForm(false);
            setEditingService(null);
            setFormData({ name: '', unit_price: '', category: 'photography', is_active: true });
            fetchServices();
        } catch (err) {
            showToast(t('error_save_service'), 'error');
        }
    };

    const handleDelete = async () => {
        try {
            await deleteService(serviceToDelete.id);
            showToast(t('service_deleted_success'), 'success');
            setShowDeleteModal(false);
            fetchServices();
        } catch (err) {
            showToast(t('error_delete_service'), 'error');
        }
    };

    return (
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-gray-800">{t('services_management_title') || 'إدارة الخدمات والأصناف'}</h2>
                <button onClick={() => { setShowForm(true); setEditingService(null); }} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors">
                    <PlusCircleIcon className="h-5 w-5" /> {t('add_service_button') || 'إضافة خدمة جديدة'}
                </button>
            </div>

            {showForm && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6 relative">
                        <button
                            onClick={() => setShowForm(false)}
                            className="absolute top-3 right-3 text-gray-500 hover:text-gray-700 p-1 rounded-full bg-gray-100 hover:bg-gray-200 transition"
                            title={t('cancel_button')}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                        <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">
                            {editingService ? t('edit_service_title') || 'تعديل خدمة/صنف' : t('add_service_button')}
                        </h2>
                        <ServiceItemForm
                            onServiceSaved={() => { fetchServices(); setShowForm(false); setEditingService(null); }}
                            onCancel={() => setShowForm(false)}
                            serviceId={editingService?.id}
                            initialData={editingService}
                        />
                    </div>
                </div>
            )}

            <div className="overflow-x-auto">
                <table className="w-full text-sm text-right">
                    <thead className="bg-gray-50 text-gray-600 uppercase text-xs">
                        <tr>
                            <th className="px-4 py-3">الخدمة</th>
                            <th className="px-4 py-3">السعر</th>
                            <th className="px-4 py-3">النوع</th>
                            <th className="px-4 py-3">الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {services.map(s => (
                            <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                                <td className="px-4 py-3 font-medium">{s.name}</td>
                                <td className="px-4 py-3 font-bold text-blue-600">{s.unit_price}</td>
                                <td className="px-4 py-3 capitalize">{t(`service_type_${s.service_type}`)}</td>
                                <td className="px-4 py-3 flex gap-2">
                                    <button onClick={() => { setEditingService(s); setFormData(s); setShowForm(true); }} className="p-1 text-blue-600 hover:bg-blue-50 rounded"><PencilIcon className="h-4 w-4" /></button>
                                    <button onClick={() => { setServiceToDelete(s); setShowDeleteModal(true); }} className="p-1 text-red-600 hover:bg-red-50 rounded"><TrashIcon className="h-4 w-4" /></button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <ConfirmationModal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} onConfirm={handleDelete} title={t('confirm_delete')} message={t('confirm_delete_service_msg') || 'هل أنت متأكد من حذف هذه الخدمة؟'} />
        </div>
    );
}

export default ServiceItemManagement;
