import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Cog6ToothIcon, ShieldCheckIcon, AdjustmentsHorizontalIcon } from '@heroicons/react/24/outline';
import { getSystemSettings, updateSystemSettings } from '../services/apiService';
import { useToast } from '../contexts/ToastContext';

function SystemSettings() {
    const { t } = useTranslation();
    const { showToast } = useToast();
    const [settings, setSettings] = useState({
        packages_enabled: true,
        custom_selection_enabled: true,
        discount_cap: 15
    });
    const [loading, setLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const data = await getSystemSettings();
                setSettings(data);
            } catch (err) {
                console.error("Error fetching settings:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchSettings();
    }, []);

    const handleSave = async () => {
        setIsSaving(true);
        try {
            await updateSystemSettings(settings);
            showToast(t('settings_saved_success') || 'تم حفظ الإعدادات بنجاح', 'success');
        } catch (err) {
            showToast(t('settings_save_error') || 'فشل حفظ الإعدادات', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    if (loading) return <div className="p-10 text-center animate-pulse text-gray-500">{t('loading')}</div>;

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-3 mb-8 border-b pb-4 text-indigo-600">
                    <Cog6ToothIcon className="h-8 w-8" />
                    <h2 className="text-2xl font-bold">{t('system_settings_title') || 'إعدادات النظام'}</h2>
                </div>

                <div className="space-y-8">
                    {/* Mode Control */}
                    <section>
                        <div className="flex items-center gap-2 mb-4 text-gray-800 font-bold">
                            <AdjustmentsHorizontalIcon className="h-5 w-5" />
                            <h3>{t('operation_modes_title') || 'أوضاع التشغيل'}</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <label className="flex items-center justify-between p-4 bg-gray-50 rounded-xl cursor-pointer hover:bg-gray-100 transition-colors">
                                <div>
                                    <p className="font-bold text-gray-700">{t('enable_packages_label') || 'تفعيل نظام الباقات'}</p>
                                    <p className="text-xs text-gray-500">{t('enable_packages_desc') || 'السماح للموظفين باختيار باقات جاهزة'}</p>
                                </div>
                                <input type="checkbox" checked={settings.packages_enabled} onChange={(e) => setSettings({...settings, packages_enabled: e.target.checked})} className="h-6 w-6 text-indigo-600 rounded" />
                            </label>

                            <label className="flex items-center justify-between p-4 bg-gray-50 rounded-xl cursor-pointer hover:bg-gray-100 transition-colors">
                                <div>
                                    <p className="font-bold text-gray-700">{t('enable_custom_items_label') || 'تفعيل بناء الطلب (الأصناف)'}</p>
                                    <p className="text-xs text-gray-500">{t('enable_custom_items_desc') || 'السماح ببناء الطلب يدوياً عبر إضافة خدمات فردية'}</p>
                                </div>
                                <input type="checkbox" checked={settings.custom_selection_enabled} onChange={(e) => setSettings({...settings, custom_selection_enabled: e.target.checked})} className="h-6 w-6 text-indigo-600 rounded" />
                            </label>
                        </div>
                    </section>

                    {/* Financial Control */}
                    <section>
                        <div className="flex items-center gap-2 mb-4 text-gray-800 font-bold border-t pt-6">
                            <ShieldCheckIcon className="h-5 w-5" />
                            <h3>{t('financial_controls_title') || 'الرقابة المالية'}</h3>
                        </div>
                        <div className="max-w-xs">
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                {t('discount_cap_label') || 'أقصى نسبة خصم مسموحة (%)'}
                            </label>
                            <div className="relative">
                                <input 
                                    type="number" 
                                    value={settings.discount_cap} 
                                    onChange={(e) => setSettings({...settings, discount_cap: parseInt(e.target.value)})}
                                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                    min="0" max="100"
                                />
                                <span className="absolute left-4 top-3 text-gray-400">%</span>
                            </div>
                            <p className="mt-2 text-xs text-gray-500">{t('discount_cap_desc') || 'هذا السقف ينطبق على الموظفين، المدير يمكنه تجاوزه.'}</p>
                        </div>
                    </section>
                </div>

                <div className="mt-10 flex justify-end">
                    <button 
                        onClick={handleSave} 
                        disabled={isSaving}
                        className="bg-indigo-600 text-white px-8 py-3 rounded-xl font-bold shadow-lg hover:bg-indigo-700 disabled:opacity-50 transition-all transform hover:scale-105"
                    >
                        {isSaving ? t('saving') : (t('save_settings') || 'حفظ كافة الإعدادات')}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default SystemSettings;
