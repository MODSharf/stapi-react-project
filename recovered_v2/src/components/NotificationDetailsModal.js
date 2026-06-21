import React, { useState, useEffect, useCallback } from 'react';
import * as apiService from '../services/apiService';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { Menu } from '@headlessui/react';

const DetailItem = ({ label, value }) => (
    <div className="mb-2">
        <span className="font-semibold text-gray-600">{label}:</span>
        <span className="ml-2 text-gray-800">{value}</span>
    </div>
);

const NotificationDetailsModal = ({ notification, onClose, show, onStatusUpdate }) => {
    const { t, i18n } = useTranslation();
    const { authToken } = useAuth();
    const { showToast } = useToast();
    const [details, setDetails] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

    const PHOTO_SESSION_STATUS_CHOICES = [
        { value: 'scheduled', label: t('photo_status_scheduled') },
        { value: 'in_shooting', label: t('photo_status_in_shooting') },
        { value: 'in_editing', label: t('photo_status_in_editing') },
        { value: 'in_printing', label: t('photo_status_in_printing') },
        { value: 'ready_for_delivery', label: t('photo_status_ready_for_delivery') },
        { value: 'delivered', label: t('photo_status_delivered') },
    ];

    const PRINT_JOB_STATUS_CHOICES = [
        { value: 'pending', label: t('print_status_pending') },
        { value: 'in_printing', label: t('print_status_in_printing') },
        { value: 'in_packaging', label: t('print_status_in_packaging') },
        { value: 'ready_for_delivery', label: t('print_status_ready_for_delivery') },
        { value: 'delivered', label: t('print_status_delivered') },
    ];

    const getTranslatedValue = (key, value) => {
        if (typeof value !== 'string') return value;
        const translationKey = `${key}_${value.toLowerCase().replace(/ /g, '_')}`;
        const translated = t(translationKey, { defaultValue: value });
        return translated;
    };
    
    const formatDate = (dateString) => {
        if (!dateString) return t('not_available_abbr');
        return new Date(dateString).toLocaleDateString(i18n.language === 'ar' ? 'ar-EG' : 'en-US', {
            year: 'numeric', month: 'long', day: 'numeric'
        });
    };

    const formatDateTime = (dateString) => {
        if (!dateString) return t('not_available_abbr');
        return new Date(dateString).toLocaleString(i18n.language === 'ar' ? 'ar-EG' : 'en-US', {
            year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });
    };


    const fetchDetails = useCallback(async () => {
        if (!notification || !authToken) return;

        let type = null;
        let id = null;

        if (notification.photo_session) {
            type = 'photosession';
            id = notification.photo_session;
        } else if (notification.print_job) {
            type = 'printjob';
            id = notification.print_job;
        }

        if (!type || !id) return;

        setLoading(true);
        setError(null);
        try {
            let response;
            if (type === 'printjob') {
                response = await apiService.getPrintJob(id);
            } else if (type === 'photosession') {
                response = await apiService.getPhotoSessionById(id);
            }
            setDetails(response);
        } catch (err) {
            setError(t('notification_details_fetch_error', { error: err.message }));
            console.error('Error fetching notification details:', err);
        }
        setLoading(false);
    }, [notification, authToken, t]);

    useEffect(() => {
        if (show) {
            fetchDetails();
        }
    }, [show, fetchDetails]);

    const handleStatusChange = useCallback(async (newStatus) => {
        if (!details || !authToken) return;

        let type = null;
        if (notification.photo_session) {
            type = 'photosession';
        } else if (notification.print_job) {
            type = 'printjob';
        }

        if (!type) return;

        setIsUpdatingStatus(true);
        try {
            if (type === 'printjob') {
                await apiService.updatePrintJobStatus(details.id, newStatus);
            } else if (type === 'photosession') {
                await apiService.updatePhotoSessionStatus(details.id, newStatus);
            }
            showToast(t('status_update_success'), 'success');
            onClose();
            onStatusUpdate();
        } catch (err) {
            showToast(t('status_update_error', { error: err.message }), 'error');
            console.error('Error updating status:', err);
        } finally {
            setIsUpdatingStatus(false);
        }
    }, [details, notification, authToken, showToast, onClose, onStatusUpdate, t]);

    if (!show) {
        return null;
    }

    const renderDetails = () => {
        if (!details) return null;

        let type = notification.photo_session ? 'photosession' : 'printjob';

        if (type === 'printjob') {
            return (
                <>
                    <h4 className="text-md font-semibold text-gray-700 mt-4 mb-2 border-b pb-1">{t('general_info_title')}</h4>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                        <DetailItem label={t('receipt_number_label')} value={details.receipt_number} />
                        <DetailItem label={t('print_job_status_label')} value={getTranslatedValue('print_status', details.status_display)} />
                        <DetailItem label={t('print_job_delivery_date_label')} value={formatDate(details.delivery_date)} />
                        <DetailItem label={t('print_job_financial_status_label')} value={getTranslatedValue('financial_status', details.financial_status_display)} />
                    </div>

                    <h4 className="text-md font-semibold text-gray-700 mt-4 mb-2 border-b pb-1">{t('client_info_title')}</h4>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                        <DetailItem label={t('client_name_label')} value={details.client?.name} />
                        <DetailItem label={t('client_phone_label')} value={details.client?.phone || t('not_available_abbr')} />
                    </div>

                    <h4 className="text-md font-semibold text-gray-700 mt-4 mb-2 border-b pb-1">{t('financial_info_title')}</h4>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                        <DetailItem label={t('total_amount_label')} value={`${details.total_amount} ${t('currency')}`} />
                        <DetailItem label={t('paid_amount_label')} value={`${details.paid_amount} ${t('currency')}`} />
                        <DetailItem label={t('remaining_amount_label')} value={`${details.remaining_amount} ${t('currency')}`} />
                    </div>
                    
                    <h4 className="text-md font-semibold text-gray-700 mt-4 mb-2 border-b pb-1">{t('audit_info_title')}</h4>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                        <DetailItem label={t('issued_by_label')} value={details.issued_by_username || t('not_available_abbr')} />
                        <DetailItem label={t('client_details_created_at')} value={formatDateTime(details.created_at)} />
                        <DetailItem label={t('client_details_updated_at')} value={formatDateTime(details.updated_at)} />
                    </div>
                </>
            );
        }

        if (type === 'photosession') {
            return (
                <>
                    <h4 className="text-md font-semibold text-gray-700 mt-4 mb-2 border-b pb-1">{t('general_info_title')}</h4>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                        <DetailItem label={t('receipt_number_label')} value={details.receipt_number} />
                        <DetailItem label={t('photo_session_status_label')} value={getTranslatedValue('photo_status', details.status_display)} />
                        <DetailItem label={t('photo_session_event_type_label')} value={details.event_type_display || t('not_available_abbr')} />
                        <DetailItem label={t('photo_session_session_date_label')} value={formatDate(details.session_date)} />
                    </div>

                    <h4 className="text-md font-semibold text-gray-700 mt-4 mb-2 border-b pb-1">{t('client_package_info_title')}</h4>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                        <DetailItem label={t('client_name_label')} value={details.client?.name} />
                        <DetailItem label={t('client_phone_label')} value={details.client?.phone || t('not_available_abbr')} />
                        <DetailItem label={t('photo_session_package_label')} value={details.package?.name || t('undefined')} />
                        <DetailItem label={t('photo_session_photographer_label')} value={details.photographer?.name || t('not_assigned')} />
                    </div>

                    <h4 className="text-md font-semibold text-gray-700 mt-4 mb-2 border-b pb-1">{t('financial_info_title')}</h4>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                        <DetailItem label={t('total_amount_label')} value={`${details.total_amount} ${t('currency')}`} />
                        <DetailItem label={t('paid_amount_label')} value={`${details.paid_amount} ${t('currency')}`} />
                        <DetailItem label={t('remaining_amount_label')} value={`${details.remaining_amount} ${t('currency')}`} />
                        <DetailItem label={t('photo_session_financial_status_label')} value={getTranslatedValue('financial_status', details.financial_status)} />
                    </div>

                    <h4 className="text-md font-semibold text-gray-700 mt-4 mb-2 border-b pb-1">{t('audit_info_title')}</h4>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                        <DetailItem label={t('issued_by_label')} value={details.issued_by_username || t('not_available_abbr')} />
                        <DetailItem label={t('client_details_created_at')} value={formatDateTime(details.created_at)} />
                        <DetailItem label={t('client_details_updated_at')} value={formatDateTime(details.updated_at)} />
                    </div>

                    {details.final_gallery_link && (
                        <>
                            <h4 className="text-md font-semibold text-gray-700 mt-4 mb-2 border-b pb-1">{t('delivery_info_title')}</h4>
                            <div className="mb-2">
                                <span className="font-semibold text-gray-600">{t('final_gallery_link_label')}:</span>
                                <button 
                                    onClick={() => {
                                        navigator.clipboard.writeText(details.final_gallery_link)
                                            .then(() => showToast(t('toast_gallery_link_copied'), 'success'))
                                            .catch(err => showToast(t('toast_failed_to_copy_link'), 'error'));
                                    }}
                                    className="ml-2 text-blue-600 hover:underline focus:outline-none"
                                >
                                    {t('copy_link_button')}
                                </button>
                            </div>
                        </>
                    )}
                </>
            );
        }

        return <p>{t('notification_details_unknown_type')}</p>;
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50" dir={i18n.dir()}>
            <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-4xl mx-4 flex flex-col max-h-[90vh]">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-bold text-gray-800">{t('notification_details_title')}</h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-800 text-2xl">&times;</button>
                </div>
                
                {loading && <div className="text-center p-4">{t('loading')}</div>}
                {error && <div className="text-center p-4 text-red-500">{error}</div>}
                
                {details && (
                    <div className="flex-1 overflow-y-auto pr-2 -mr-2">
                        <div className="mb-4 border-b pb-2">
                            <h3 className="text-lg font-semibold text-blue-600">{details.client?.name}</h3>
                            <p className="text-sm text-gray-500">{details.client?.phone}</p>
                        </div>
                        {renderDetails()}
                    </div>
                )}

                {details && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                        <h3 className="text-lg font-semibold text-gray-800 mb-2">{t('update_status_title')}</h3>
                        <div className="flex items-center justify-between">
                            <span className="text-gray-700">{t('current_status_label')}: <span className="font-medium">{getTranslatedValue(notification.photo_session ? 'photo_status' : 'print_status', details.status_display)}</span></span>
                            <Menu as="div" className="relative inline-block text-left">
                                <div>
                                    <Menu.Button className="inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-100 focus:ring-indigo-500"
                                        disabled={isUpdatingStatus}>
                                        {t('change_status_button')}
                                        <svg className="-mr-1 ml-2 h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                                            <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                                        </svg>
                                    </Menu.Button>
                                </div>
                                <Menu.Items className="origin-bottom-right absolute right-0 bottom-12 w-56 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 focus:outline-none z-10">
                                    <div className="py-1">
                                        {(notification.print_job ? PRINT_JOB_STATUS_CHOICES : PHOTO_SESSION_STATUS_CHOICES).map((statusOption) => (
                                            <Menu.Item key={statusOption.value}>
                                                {({ active }) => (
                                                    <button
                                                        onClick={() => handleStatusChange(statusOption.value)}
                                                        className={`${
                                                            active ? 'bg-gray-100 text-gray-900' : 'text-gray-700'
                                                        } block px-4 py-2 text-sm w-full text-left`}
                                                        disabled={isUpdatingStatus}
                                                    >
                                                        {statusOption.label}
                                                    </button>
                                                )}
                                            </Menu.Item>
                                        ))}
                                    </div>
                                </Menu.Items>
                            </Menu>
                        </div>
                    </div>
                )}

                <div className="mt-6 text-right">
                    <button 
                        onClick={onClose} 
                        className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300"
                        disabled={isUpdatingStatus}
                    >
                        {t('close_button')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default NotificationDetailsModal;