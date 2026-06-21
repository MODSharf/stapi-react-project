// src/components/Reports.js
import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { getPrintJobs, getPhotoSessions, getGeneric } from '../services/apiService';
import { useAuth } from '../contexts/AuthContext';
import ReportGenerator from './ReportGenerator';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, LabelList
} from 'recharts';
import colors from 'tailwindcss/colors';

function Reports({ showToast }) {
  const { t, i18n } = useTranslation();
  const { authToken, loadingAuth } = useAuth();
  const [reportData, setReportData] = useState(null);
  const [cashBalance, setCashBalance] = useState(null);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [filterUser, setFilterUser] = useState(''); // MOVED HERE
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeReportTab, setActiveReportTab] = useState('overall');

  const CHART_COLORS = [
    colors.blue[500],
    colors.green[500],
    colors.purple[500],
    colors.yellow[500],
    colors.sky[500],
    colors.indigo[500],
    colors.red[500],
    colors.pink[500],
  ];

  const fetchCashBalance = useCallback(async () => {
    if (!authToken) return;
    try {
      const data = await getGeneric(`daily-cash-balance/?date=${selectedDate}`);
      setCashBalance(data);
    } catch (err) {
      showToast(t('reports_fetch_error'), 'error');
    }
  }, [authToken, selectedDate, t, showToast]);

  useEffect(() => {
    fetchCashBalance();
  }, [fetchCashBalance, selectedDate]);

  const fetchReportData = useCallback(async () => {
    if (!authToken) {
      setError(t('error_no_auth_token'));
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const [printJobsData, photoSessionsData] = await Promise.all([
        getPrintJobs(),
        getPhotoSessions()
      ]);
      
      const printJobs = printJobsData.results || printJobsData;
      const photoSessions = photoSessionsData.results || photoSessionsData;

      // ... (rest of the report logic)
      
      // ... باقي منطق التقارير القديم
      const printJobsStatusSummary = printJobs.reduce((acc, job) => {
        acc[job.status_display] = (acc[job.status_display] || 0) + 1;
        return acc;
      }, {});

      const printJobsTotalAmounts = printJobs.reduce((acc, job) => {
        acc.total = acc.total + parseFloat(job.total_amount);
        acc.paid = acc.paid + parseFloat(job.paid_amount);
        acc.remaining = acc.remaining + parseFloat(job.remaining_amount);
        return acc;
      }, { total: 0, paid: 0, remaining: 0 });

      const printJobsStatusChartData = Object.entries(printJobsStatusSummary).map(([name, value]) => ({ name, value }));
      const printJobsAmountChartData = [
        { name: t('reports_total_amount_label'), value: printJobsTotalAmounts.total },
        { name: t('reports_paid_amount_label'), value: printJobsTotalAmounts.paid },
        { name: t('reports_remaining_amount_label'), value: printJobsTotalAmounts.remaining },
      ];

      const photoSessionsStatusSummary = photoSessions.reduce((acc, session) => {
        acc[session.status_display] = (acc[session.status_display] || 0) + 1;
        return acc;
      }, {});

      const photoSessionsTotalAmounts = photoSessions.reduce((acc, session) => {
        acc.total = acc.total + parseFloat(session.total_amount);
        acc.paid = acc.paid + parseFloat(session.paid_amount);
        acc.remaining = acc.remaining + parseFloat(session.remaining_amount);
        return acc;
      }, { total: 0, paid: 0, remaining: 0 });

      const photoSessionsStatusChartData = Object.entries(photoSessionsStatusSummary).map(([name, value]) => ({ name, value }));
      const photoSessionsAmountChartData = [
        { name: t('reports_total_amount_label'), value: photoSessionsTotalAmounts.total },
        { name: t('reports_paid_amount_label'), value: photoSessionsTotalAmounts.paid },
        { name: t('reports_remaining_amount_label'), value: photoSessionsTotalAmounts.remaining },
      ];

      const overallTotalJobs = printJobs.length + photoSessions.length;
      const overallTotalAmounts = {
        total: printJobsTotalAmounts.total + photoSessionsTotalAmounts.total,
        paid: printJobsTotalAmounts.paid + photoSessionsTotalAmounts.paid,
        remaining: printJobsTotalAmounts.remaining + photoSessionsTotalAmounts.remaining,
      };
      const overallAmountChartData = [
        { name: t('reports_paid_amount_label'), value: overallTotalAmounts.paid },
        { name: t('reports_remaining_amount_label'), value: overallTotalAmounts.remaining },
      ];

      const overallStatusSummary = {};
      for (const status in printJobsStatusSummary) {
        overallStatusSummary[status] = (overallStatusSummary[status] || 0) + printJobsStatusSummary[status];
      }
      for (const status in photoSessionsStatusSummary) {
        overallStatusSummary[status] = (overallStatusSummary[status] || 0) + photoSessionsStatusSummary[status];
      }
      const overallStatusChartData = Object.entries(overallStatusSummary).map(([name, value]) => ({ name, value }));

      setReportData({
        printJobs: {
          total: printJobs.length,
          statusSummary: printJobsStatusSummary,
          totalAmounts: printJobsTotalAmounts,
          statusChartData: printJobsStatusChartData,
          amountChartData: printJobsAmountChartData,
        },
        photoSessions: {
          total: photoSessions.length,
          statusSummary: photoSessionsStatusSummary,
          totalAmounts: photoSessionsTotalAmounts,
          statusChartData: photoSessionsStatusChartData,
          amountChartData: photoSessionsAmountChartData,
        },
        overall: {
          totalJobs: overallTotalJobs,
          totalAmounts: overallTotalAmounts,
          amountChartData: overallAmountChartData,
          statusChartData: overallStatusChartData,
        }
      });
    } catch (err) {
      setError(t('reports_fetch_error', { error: err.message }));
      showToast(t('reports_fetch_error_message', { error: err.message }), 'error');
    } finally {
      setLoading(false);
    }
  }, [authToken, showToast, t]);

  useEffect(() => {
    if (!loadingAuth && authToken) {
      fetchReportData();
    }
  }, [loadingAuth, authToken, fetchReportData]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6 md:p-10">
        <div className="text-xl font-semibold text-gray-700">{t('reports_loading')}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-6 md:p-10 text-center">
        <div className="text-xl font-semibold text-red-700">{t('error_prefix')}: {error}</div>
        <p className="text-red-600 mt-2">
          {t('reports_error_check_server')}
        </p>
      </div>
    );
  }

  if (!reportData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6 md:p-10">
        <div className="text-xl font-semibold text-gray-700">{t('reports_no_data')}</div>
      </div>
    );
  }

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="p-3 bg-white border border-gray-300 rounded-md shadow-lg text-right text-gray-800">
          <p className="font-bold text-lg mb-1">{label}</p>
          {payload.map((entry, index) => (
            <p key={`item-${index}`} style={{ color: entry.color }}>
              {entry.name}: <span className="font-semibold">{entry.value.toLocaleString(i18n.language)}</span> {label === t('reports_amounts_label') ? t('currency') : ''}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  const renderOverallReport = () => (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        <div className="rounded-2xl shadow-md p-6 bg-white flex items-center space-x-4">
          <div className="flex-shrink-0">
            {/* Placeholder for icon: Document/Jobs */}
            <svg className="h-10 w-10 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M17 12h.01" />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-indigo-600 mb-1">{t('reports_total_jobs')}</h3>
            <p className="text-3xl font-extrabold text-gray-900">{reportData.overall.totalJobs}</p>
          </div>
        </div>

        <div className="rounded-2xl shadow-md p-6 bg-white flex items-center space-x-4">
          <div className="flex-shrink-0">
            {/* Placeholder for icon: Currency/Amounts */}
            <svg className="h-10 w-10 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 10v1m0-9.993C14.686 5.64 16.5 3 19 3s4 2.64 4 5c0 2.323-2.086 4.322-4.5 6.419L12 21l-4.5-4.581C2.086 12.322 0 10.323 0 8c0-2 1.814-5 4-5s3.314 2.64 5 3.71V8z" />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-blue-600 mb-1">{t('reports_total_amounts')}</h3>
            <p className="text-xl font-bold text-gray-900">
              {t('reports_total_amount_label')}: {reportData.overall.totalAmounts.total.toFixed(2)} {t('currency')}
            </p>
            <p className="text-xl font-bold text-emerald-500">
              {t('reports_paid_amount_label')}: {reportData.overall.totalAmounts.paid.toFixed(2)} {t('currency')}
            </p>
            <p className="text-xl font-bold text-amber-500">
              {t('reports_remaining_amount_label')}: {reportData.overall.totalAmounts.remaining.toFixed(2)} {t('currency')}
            </p>
          </div>
        </div>

        <div className="rounded-2xl shadow-md p-6 bg-white flex items-center space-x-4">
          <div className="flex-shrink-0">
            {/* Placeholder for icon: Summary/List */}
            <svg className="h-10 w-10 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-indigo-600 mb-1">{t('reports_section_summary')}</h3>
            <p className="text-xl font-bold text-gray-900">
              {t('reports_print_jobs_count', { count: reportData.printJobs.total })}
            </p>
            <p className="text-xl font-bold text-gray-900">
              {t('reports_photo_sessions_count', { count: reportData.photoSessions.total })}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl shadow bg-white p-4">
          <h3 className="font-semibold text-gray-700 mb-4 text-center">{t('reports_status_distribution')}</h3>
          <ResponsiveContainer width="100%" height={350}>
            <BarChart data={reportData.overall.statusChartData} margin={{ top: 20, right: 30, left: 20, bottom: 100 }}>
              <CartesianGrid stroke={colors.slate[200]} strokeDasharray="3 3" />
              <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} interval="preserveStartEnd" />
              <YAxis />
              <Tooltip content={<CustomTooltip />} offset={10} />
              <Legend verticalAlign="top" height={36}/>
              <Bar dataKey="value" name={t('reports_job_session_count')} fill={colors.indigo[600]} barSize={30} >
                <LabelList dataKey="value" position="top" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl shadow bg-white p-4">
          <h3 className="font-semibold text-gray-700 mb-4 text-center">{t('reports_amounts_distribution')}</h3>
          <ResponsiveContainer width="100%" height={350}>
            <PieChart>
              <Pie
                data={reportData.overall.amountChartData}
                cx="50%"
                cy="50%"
                labelLine={false}
                outerRadius={110}
                dataKey="value"
                nameKey="name"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {reportData.overall.amountChartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip label={t('reports_amounts_label')} />} />
              <Legend verticalAlign="top" height={36}/>
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
  );

  const renderPrintJobsReport = () => (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Stat cards are fine */}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="rounded-xl shadow bg-white p-4">
          <h3 className="font-semibold text-gray-700 mb-4 text-center">{t('reports_print_jobs_status_distribution')}</h3>
          <ResponsiveContainer width="100%" height={350}>
            <BarChart data={reportData.printJobs.statusChartData} margin={{ top: 20, right: 30, left: 20, bottom: 100 }}>
              <CartesianGrid stroke={colors.slate[200]} strokeDasharray="3 3" />
              <YAxis />
              <Tooltip content={<CustomTooltip />} />
              <Legend verticalAlign="top" height={36}/>
              <Bar dataKey="value" name={t('reports_print_jobs_count_label')} fill={colors.emerald[500]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl shadow bg-white p-4">
          <h3 className="font-semibold text-gray-700 mb-4 text-center">{t('reports_print_jobs_amounts_distribution')}</h3>
          <ResponsiveContainer width="100%" height={350}>
            <PieChart>
              <Pie
                data={reportData.printJobs.amountChartData}
                cx="50%"
                cy="50%"
                labelLine={false}
                outerRadius={110}
                dataKey="value"
                nameKey="name"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {reportData.printJobs.amountChartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip label={t('reports_amounts_label')} />} />
              <Legend verticalAlign="top" height={36}/>
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
  );

  const renderPhotoSessionsReport = () => (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Stat cards are fine */}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        <div className="rounded-xl shadow bg-white p-4">
          <h3 className="font-semibold text-gray-700 mb-4 text-center">{t('reports_photo_sessions_status_distribution')}</h3>
          <ResponsiveContainer width="100%" height={350}>
            <BarChart data={reportData.photoSessions.statusChartData} margin={{ top: 20, right: 30, left: 20, bottom: 100 }}>
              <CartesianGrid stroke={colors.slate[200]} strokeDasharray="3 3" />
              <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} interval="preserveStartEnd" />
              <YAxis />
              <Tooltip content={<CustomTooltip />} />
              <Legend verticalAlign="top" height={36}/>
              <Bar dataKey="value" name={t('reports_photo_sessions_count_label')} fill={colors.indigo[600]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="rounded-xl shadow bg-white p-4">
          <h3 className="font-semibold text-gray-700 mb-4 text-center">{t('reports_photo_sessions_amounts_distribution')}</h3>
          <ResponsiveContainer width="100%" height={350}>
            <PieChart>
              <Pie
                data={reportData.photoSessions.amountChartData}
                cx="50%"
                cy="50%"
                labelLine={false}
                outerRadius={110}
                dataKey="value"
                nameKey="name"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {reportData.photoSessions.amountChartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip label={t('reports_amounts_label')} />} />
              <Legend verticalAlign="top" height={36}/>
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
  );

  const renderDailyCashReport = () => {
      const filteredReceipts = filterUser ? cashBalance.receipts.filter(r => r.user === filterUser) : cashBalance.receipts;
      const filteredExpenses = filterUser ? cashBalance.expenses.filter(e => e.user === filterUser) : cashBalance.expenses;

      return (
        <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200">
          <div className="flex flex-wrap gap-4 justify-between items-center mb-6">
            <h3 className="text-xl font-bold text-gray-800">{t('daily_cash_report_title')}</h3>
            <div className="flex gap-4">
                <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="p-2 border rounded" />
                <select value={filterUser} onChange={(e) => setFilterUser(e.target.value)} className="p-2 border rounded">
                    <option value="">كل الموظفين</option>
                    {cashBalance.active_users.map(u => <option key={u.id} value={u.username}>{u.username}</option>)}
                </select>
            </div>
          </div>
          {cashBalance ? (
            <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                        <p className="text-sm text-green-700">{t('cash_in')}</p>
                        <p className="text-2xl font-bold">{cashBalance.summary.cash_in.toFixed(2)}</p>
                    </div>
                    <div className="p-4 bg-red-50 rounded-lg border border-red-200">
                        <p className="text-sm text-red-700">{t('cash_out')}</p>
                        <p className="text-2xl font-bold">{cashBalance.summary.cash_out.toFixed(2)}</p>
                    </div>
                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <p className="text-sm text-blue-700">{t('net_cash')}</p>
                        <p className="text-2xl font-bold">{cashBalance.summary.net_cash.toFixed(2)}</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <h4 className="font-bold mb-2">الإيصالات ({filteredReceipts.length})</h4>
                        <table className="w-full border text-sm">
                            <thead className="bg-gray-100"><tr><th>الوقت</th><th>الموظف</th><th>المبلغ</th><th>الطريقة</th></tr></thead>
                            <tbody>{filteredReceipts.map((r, i) => <tr key={i} className="border-b"><td>{r.time}</td><td>{r.user}</td><td>{r.amount}</td><td>{r.method}</td></tr>)}</tbody>
                        </table>
                    </div>
                    <div>
                        <h4 className="font-bold mb-2">المصروفات ({filteredExpenses.length})</h4>
                        <table className="w-full border text-sm">
                            <thead className="bg-gray-100"><tr><th>الوقت</th><th>الموظف</th><th>السبب</th><th>المبلغ</th></tr></thead>
                            <tbody>{filteredExpenses.map((e, i) => <tr key={i} className="border-b"><td>{e.time}</td><td>{e.user}</td><td>{e.reason}</td><td>{e.amount}</td></tr>)}</tbody>
                        </table>
                    </div>
                </div>
            </>
          ) : <p>{t('loading')}</p>}
        </div>
      );
  };

  return (
    <div className="bg-gray-50 min-h-screen p-6 md:p-10 text-gray-700" dir={i18n.dir()}>
      <h2 className="text-3xl font-bold text-gray-800 mb-6 text-center">{t('reports_title')}</h2>

      <div className="flex justify-center mb-6 border-b border-gray-200 flex-wrap">
        <button
          onClick={() => setActiveReportTab('overall')}
          className={`py-2 px-6 text-center font-medium text-lg rounded-t-lg transition-colors duration-200 border-b-4 ${activeReportTab === 'overall' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-blue-600 hover:border-blue-300'}`}>
          {t('reports_overall_tab')}
        </button>
        <button
          onClick={() => setActiveReportTab('print_jobs')}
          className={`py-2 px-6 text-center font-medium text-lg rounded-t-lg transition-colors duration-200 border-b-4 ${activeReportTab === 'print_jobs' ? 'border-green-600 text-green-600' : 'border-transparent text-gray-500 hover:text-green-600 hover:border-green-300'}`}>
          {t('reports_print_jobs_tab')}
        </button>
        <button
          onClick={() => setActiveReportTab('photo_sessions')}
          className={`py-2 px-6 text-center font-medium text-lg rounded-t-lg transition-colors duration-200 border-b-4 ${activeReportTab === 'photo_sessions' ? 'border-purple-600 text-purple-600' : 'border-transparent text-gray-500 hover:text-purple-600 hover:border-purple-300'}`}>
          {t('reports_photo_sessions_tab')}
        </button>
        <button
          onClick={() => setActiveReportTab('cash')}
          className={`py-2 px-6 text-center font-medium text-lg rounded-t-lg transition-colors duration-200 border-b-4 ${activeReportTab === 'cash' ? 'border-red-600 text-red-600' : 'border-transparent text-gray-500 hover:text-red-600 hover:border-red-300'}`}>
          {t('daily_cash_report_title')}
        </button>
        <button
          onClick={() => setActiveReportTab('generate_report')}
          className={`py-2 px-6 text-center font-medium text-lg rounded-t-lg transition-colors duration-200 border-b-4 ${activeReportTab === 'generate_report' ? 'border-cyan-600 text-cyan-600' : 'border-transparent text-gray-500 hover:text-cyan-600 hover:border-cyan-300'}`}>
          {t('reports_generate_report_tab')}
        </button>
      </div>

      {activeReportTab === 'overall' && renderOverallReport()}
      {activeReportTab === 'print_jobs' && renderPrintJobsReport()}
      {activeReportTab === 'photo_sessions' && renderPhotoSessionsReport()}
      {activeReportTab === 'cash' && renderDailyCashReport()}
      {activeReportTab === 'generate_report' && <ReportGenerator />}
    </div>
  );
}

export default Reports;
