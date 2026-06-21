import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { addGeneric } from '../services/apiService';
import { useToast } from '../contexts/ToastContext';

function ExpenseModal({ isOpen, onClose, onSave }) {
    const { t } = useTranslation();
    const { showToast } = useToast();
    const [formData, setFormData] = useState({ amount: '', reason: '', notes: '', payment_method: 'cash' });
    const [isSaving, setIsSaving] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            await addGeneric('expenses', formData);
            showToast(t('expense_saved_success'), 'success');
            onSave();
            onClose();
        } catch (err) {
            showToast(t('expense_save_error'), 'error');
        } finally {
            setIsSaving(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-sm p-6 text-gray-900">
                <h3 className="text-xl font-bold mb-4 text-gray-800">{t('add_expense_button')}</h3>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-bold text-gray-700">{t('expense_amount_label')}</label>
                        <input type="number" value={formData.amount} onChange={(e) => setFormData({...formData, amount: e.target.value})} className="w-full p-2 border border-gray-300 rounded text-gray-900" required />
                    </div>
                    <div>
                        <label className="block text-sm font-bold text-gray-700">{t('expense_reason_label')}</label>
                        <input type="text" value={formData.reason} onChange={(e) => setFormData({...formData, reason: e.target.value})} className="w-full p-2 border border-gray-300 rounded text-gray-900" required />
                    </div>
                    <div>
                        <label className="block text-sm font-bold text-gray-700">{t('expense_notes_label')}</label>
                        <textarea value={formData.notes} onChange={(e) => setFormData({...formData, notes: e.target.value})} className="w-full p-2 border border-gray-300 rounded text-gray-900" />
                    </div>
                    <div>
                        <label className="block text-sm font-bold text-gray-700">{t('expense_payment_method_label')}</label>
                        <select value={formData.payment_method} onChange={(e) => setFormData({...formData, payment_method: e.target.value})} className="w-full p-2 border border-gray-300 rounded text-gray-900">
                            <option value="cash">كاش</option>
                            <option value="bankak">بنكك</option>
                        </select>
                    </div>
                    <div className="flex justify-end gap-2 mt-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300">{t('cancel_button')}</button>
                        <button type="submit" disabled={isSaving} className="px-4 py-2 bg-red-600 text-white rounded font-bold hover:bg-red-700">{isSaving ? t('saving') : t('add_expense_button')}</button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default ExpenseModal;