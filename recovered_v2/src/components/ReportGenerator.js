import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { generateReport, getUsers } from '../services/apiService'; 
import { useToast } from '../contexts/ToastContext';

function ReportGenerator() {
  const { t, i18n } = useTranslation();
  const { authToken } = useAuth();
  const { showToast } = useToast();

  const [reportType, setReportType] = useState('print_jobs_details');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [outputFormat, setOutputFormat] = useState('pdf');
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const data = await getUsers();
        setUsers(data.results || data);
      } catch (err) { console.error('Error fetching users:', err); }
    };
    fetchUsers();
  }, []);

  const handleGenerateReport = async (e) => {
    e.preventDefault();
    setLoading(true);

    const reportParams = {
      report_type: reportType,
      start_date: startDate,
      end_date: endDate,
      output_format: outputFormat,
      language: i18n.language,
    };

    if (selectedUserId) {
        reportParams.user_id = parseInt(selectedUserId);
    }

    try {
      const response = await generateReport(authToken, reportParams);
      // Success message is returned by generateReport, download is already handled
      showToast(response.detail || t('report_download_success') || 'تم تنزيل التقرير بنجاح', 'success');
    } catch (error) {
      showToast(t('report_generation_failed_error'), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 bg-white rounded-xl shadow-md">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">{t('generate_report_title')}</h2>

      <form onSubmit={handleGenerateReport} className="space-y-6">
        {/* Report Type Selection */}
        <div>
          <label className="block text-sm font-medium text-gray-700">{t('report_type_label')}</label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="mt-1 block w-full pl-3 pr-10 py-2 border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
          >
            <option value="print_jobs_details">{t('report_type_print_jobs_details')}</option>
            <option value="photo_sessions_details">{t('report_type_photo_sessions_details')}</option>
            <option value="financial_cashflow">{t('report_type_financial_cashflow') || 'كشف حركة الخزينة والمصروفات'}</option>
          </select>
        </div>

        {/* Date Range */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">{t('start_date_label')}</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1 block w-full border-gray-300 rounded-md" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">{t('end_date_label')}</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1 block w-full border-gray-300 rounded-md" required />
          </div>
        </div>

        {/* User Filter */}
        <div>
          <label className="block text-sm font-medium text-gray-700">{t('filter_by_user_label') || 'الفلترة حسب الموظف'}</label>
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            className="mt-1 block w-full pl-3 pr-10 py-2 border-gray-300 rounded-md shadow-sm focus:ring-indigo-500"
          >
            <option value="">كل الموظفين</option>
            {users.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
          </select>
        </div>

        {/* Output Format */}
        <div>
          <label className="block text-sm font-medium text-gray-700">{t('output_format_label')}</label>
          <select
            value={outputFormat}
            onChange={(e) => setOutputFormat(e.target.value)}
            className="mt-1 block w-full border-gray-300 rounded-md"
          >
            <option value="pdf">PDF</option>
            <option value="excel">Excel</option>
          </select>
        </div>

        <button
          type="submit"
          className="w-full py-2 px-4 bg-indigo-600 text-white rounded-md font-bold hover:bg-indigo-700 shadow-lg disabled:bg-gray-400"
          disabled={loading}
        >
          {loading ? t('generating_report_button') : t('generate_report_button')}
        </button>
      </form>
    </div>
  );
}

export default ReportGenerator;
