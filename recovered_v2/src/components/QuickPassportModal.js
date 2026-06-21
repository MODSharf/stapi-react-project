import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../contexts/ToastContext';
import { addGeneric } from '../services/apiService';

function QuickPassportModal({ isOpen, onClose, onSave }) {
    const { t } = useTranslation();
    const { showToast } = useToast();
    const [formData, setFormData] = useState({ 
        amount: '50', 
        payment_method: 'cash',
        client_name: '',
        client_phone: '',
        gender: 'male'
    });
    const [isSaving, setIsSaving] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            await addGeneric('photosessions/quick-passport-sale', formData);
            showToast(t('quick_passport_success') || 'تم تسجيل الباسبورت بنجاح', 'success');
            onSave();
            onClose();
        } catch (err) {
            showToast(t('quick_passport_error') || 'فشل تسجيل الباسبورت', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-sm p-6">
                <h3 className="text-xl font-bold mb-4">{t('quick_passport_title')}</h3>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium">{t('client_name_label') || 'اسم العميل'}</label>
                        <input type="text" value={formData.client_name} onChange={(e) => setFormData({...formData, client_name: e.target.value})} className="w-full p-2 border rounded" required />
                    </div>
                    <div>
                        <label className="block text-sm font-medium">{t('client_phone_label') || 'رقم الهاتف'}</label>
                        <input type="text" value={formData.client_phone} onChange={(e) => setFormData({...formData, client_phone: e.target.value})} className="w-full p-2 border rounded" required />
                    </div>
                    <div className="flex gap-4">
                        <label className="flex items-center"><input type="radio" value="male" checked={formData.gender === 'male'} onChange={(e) => setFormData({...formData, gender: e.target.value})} className="mr-2" /> ذكر</label>
                        <label className="flex items-center"><input type="radio" value="female" checked={formData.gender === 'female'} onChange={(e) => setFormData({...formData, gender: e.target.value})} className="mr-2" /> أنثى</label>
                    </div>
                    <div>
                        <label className="block text-sm font-medium">{t('amount_label')}</label>
                        <input type="number" value={formData.amount} onChange={(e) => setFormData({...formData, amount: e.target.value})} className="w-full p-2 border rounded" required />
                    </div>
                    <div>
                        <label className="block text-sm font-medium">{t('expense_payment_method_label')}</label>
                        <select value={formData.payment_method} onChange={(e) => setFormData({...formData, payment_method: e.target.value})} className="w-full p-2 border rounded">
                            <option value="cash">كاش</option>
                            <option value="bankak">بنكك</option>
                        </select>
                    </div>
                    <div className="flex justify-end gap-2 mt-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-200 rounded">{t('cancel_button')}</button>
                        <button type="submit" disabled={isSaving} className="px-4 py-2 bg-yellow-500 text-white rounded font-bold">{isSaving ? t('saving') : t('quick_passport_button')}</button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default QuickPassportModal;