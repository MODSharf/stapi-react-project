import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getAlerts, markAlertAsRead, getPhotoSessions, getPrintJobs } from '../services/apiService';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import NotificationDetailsModal from './NotificationDetailsModal';
import { Menu } from '@headlessui/react';
import { CameraIcon, PrinterIcon } from '@heroicons/react/24/outline';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';

const getAlertStyles = (notification) => {
  if (!notification.is_read) return 'bg-blue-50 border-l-4 border-blue-400 text-blue-800';
  switch (notification.derived_status_category) {
    case 'late': return 'bg-red-50 border-l-4 border-red-400 text-red-800';
    case 'upcoming': return 'bg-yellow-50 border-l-4 border-yellow-400 text-yellow-800';
    case 'today': return 'bg-green-50 border-l-4 border-green-400 text-green-800';
    default: return 'bg-gray-50 border-l-4 border-gray-200 text-gray-600';
  }
};

function Alerts() {
  const { t, i18n } = useTranslation();
  const { showToast } = useToast();
  const { authToken, loadingAuth } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [hasPrevPage, setHasPrevPage] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [selectedDate, setSelectedDate] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all');

  const statusColors = {
    scheduled: { bg: '#E0F2FE', text: '#0369A1' },
    processing: { bg: '#E0E7FF', text: '#4338CA' },
    ready: { bg: '#DCFCE7', text: '#15803D' },
    late: { bg: '#FFE4E6', text: '#BE123C' }
  };

  const fetchCalendarData = useCallback(async () => {
    if (!authToken) return;
    try {
      const [sessions, jobs] = await Promise.all([getPhotoSessions({ limit: 1000 }), getPrintJobs({ limit: 1000 })]);
      const events = [];
      (sessions.results || sessions).forEach(s => {
        let color = statusColors.scheduled;
        if (s.derived_status_category === 'late') color = statusColors.late;
        else if (['in_editing', 'in_printing'].includes(s.status)) color = statusColors.processing;
        else if (s.status === 'ready_for_delivery') color = statusColors.ready;
        events.push({
          id: `session-${s.id}`,
          title: s.client?.name || t('client'),
          start: s.session_date,
          backgroundColor: color.bg,
          textColor: color.text,
          borderColor: color.text,
          extendedProps: { type: 'session', data: s, date: s.session_date, category: s.derived_status_category === 'late' ? 'late' : (['in_editing', 'in_printing'].includes(s.status) ? 'processing' : (s.status === 'ready_for_delivery' ? 'ready' : 'scheduled')) }
        });
      });
      setCalendarEvents(events);
    } catch (err) { console.error(err); }
  }, [authToken, t]);

  const fetchAlerts = useCallback(async (statusFilter = 'all', page = 1) => {
    if (!authToken) { setError(t('error_no_auth_token')); setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const params = { page };
      if (statusFilter === 'read') params.is_read = true;
      else if (statusFilter === 'unread') params.is_read = false;
      const fetchedAlertsData = await getAlerts(params);
      
      setAlerts(fetchedAlertsData.results || []);
      setHasNextPage(!!fetchedAlertsData.next);
      setHasPrevPage(!!fetchedAlertsData.previous);
      setTotalCount(fetchedAlertsData.count || 0);
      setCurrentPage(page);
    } catch (err) {
      setError(t('alerts_fetch_error', { error: err.message }));
      showToast(t('alerts_fetch_error', { error: err.message }), 'error');
    } finally { setLoading(false); }
  }, [authToken, t, showToast]);

  const filteredEvents = useMemo(() => {
    if (activeFilter === 'all') return calendarEvents;
    return calendarEvents.filter(e => e.extendedProps.category === activeFilter);
  }, [calendarEvents, activeFilter]);

  const filteredAlerts = useMemo(() => {
    if (!selectedDate) return alerts;
    return alerts.filter(a => {
      const jobDate = a.print_job?.expected_delivery_date;
      const sessionDate = a.photo_session?.session_date;
      return jobDate === selectedDate || sessionDate === selectedDate;
    });
  }, [alerts, selectedDate]);

  useEffect(() => {
    if (!loadingAuth && authToken) {
      fetchAlerts(filterStatus);
      fetchCalendarData();
    }
  }, [loadingAuth, authToken, fetchAlerts, fetchCalendarData]);

  const handleMarkAsRead = async (id) => {
    setIsActionLoading(true);
    try {
      await markAlertAsRead(id);
      setAlerts(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch (err) { showToast(t('alerts_mark_as_read_error'), 'error'); }
    finally { setIsActionLoading(false); }
  };

  return (
    <div className="p-4 bg-gray-50 min-h-screen" dir={i18n.dir()}>
      <div className="flex flex-col lg:flex-row gap-6">
        <div className="lg:w-2/3 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div className="flex flex-wrap gap-3 mb-6 justify-center">
            {[{id: 'all', label: 'الكل', color: '#64748B'}, {id: 'scheduled', label: 'محجوز', color: '#0369A1'}, {id: 'processing', label: 'قيد المعالجة', color: '#4338CA'}, {id: 'ready', label: 'جاهز', color: '#15803D'}, {id: 'late', label: 'متأخر', color: '#BE123C'}].map(filter => (
              <button key={filter.id} onClick={() => setActiveFilter(filter.id)} className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${activeFilter === filter.id ? 'text-white' : 'bg-gray-100'}`} style={{ backgroundColor: activeFilter === filter.id ? filter.color : undefined }}>{filter.label}</button>
            ))}
          </div>
          <FullCalendar plugins={[dayGridPlugin, interactionPlugin]} initialView="dayGridMonth" locale={i18n.language === 'ar' ? 'ar-sa' : 'en'} events={filteredEvents} dateClick={(info) => setSelectedDate(prev => prev === info.dateStr ? null : info.dateStr)} height="auto" />
        </div>
        <div className="lg:w-1/3 bg-white p-6 rounded-xl shadow-lg border border-gray-100 min-h-[600px] flex flex-col">
            <div className="flex justify-between items-center mb-4">
              <h1 className="text-xl font-bold text-gray-900">{t('alerts_title')}</h1>
              <Menu as="div" className="relative">
                <Menu.Button className="p-2 rounded-full hover:bg-gray-100"><svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20"><path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" /></svg></Menu.Button>
                <Menu.Items className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg z-50">
                    {['all', 'unread', 'read'].map(status => <Menu.Item key={status}>{({active}) => <button onClick={() => { setFilterStatus(status); fetchAlerts(status); }} className="block w-full text-left px-4 py-2 text-sm">{t(`status_filter_${status}`)}</button>}</Menu.Item>)}
                </Menu.Items>
              </Menu>
            </div>
            {selectedDate && <div className="mb-4 p-3 bg-blue-100 text-blue-900 rounded-lg text-sm flex justify-between"><span>📅 {selectedDate}</span><button onClick={() => setSelectedDate(null)}>✕</button></div>}
            <ul className="space-y-3 overflow-y-auto flex-1">
                {filteredAlerts.map(n => (
                    <li key={n.id} onClick={() => { setSelectedAlert(n); setIsModalOpen(true); }} className={`p-4 cursor-pointer border-l-4 rounded-r-lg ${getAlertStyles(n)}`}>
                        <div className="flex items-start justify-between space-x-3">
                            <div className="flex-shrink-0 pt-1">
                                {n.print_job ? <PrinterIcon className="h-7 w-7 text-gray-400" /> : <CameraIcon className="h-7 w-7 text-gray-400" />}
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium leading-snug">{n.client_name} - {n.job_type_display}</p>
                                {n.receipt_number && <p className="mt-1 text-xs leading-snug">{t('receipt_number_label')}: {n.receipt_number}</p>}
                                <div className="mt-2 text-xs text-gray-500">{new Date(n.created_at).toLocaleString(i18n.language)}</div>
                            </div>
                            <div className="ml-4 flex flex-col items-end space-y-2">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${n.is_read ? 'bg-gray-200 text-gray-700' : 'bg-blue-200 text-blue-800'}`}>{n.next_action_status}</span>
                                {!n.is_read && <button onClick={(e) => { e.stopPropagation(); handleMarkAsRead(n.id); }} className="text-[10px] font-medium text-gray-500 hover:text-gray-700 underline" disabled={isActionLoading}>{t('mark_as_read')}</button>}
                            </div>
                        </div>
                    </li>
                ))}
            </ul>

            {/* Pagination Controls */}
            <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
              <button
                onClick={() => fetchAlerts(filterStatus, currentPage - 1)}
                disabled={!hasPrevPage || loading}
                className={`px-3 py-1 rounded text-sm font-medium transition-colors ${!hasPrevPage || loading ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-blue-50 text-blue-600 hover:bg-blue-100'}`}
              >
                {t('previous_button') || 'السابق'}
              </button>
              <span className="text-xs text-gray-500">
                {t('page_info', { current: currentPage, total: Math.ceil(totalCount / 10) }) || `صفحة ${currentPage} من ${Math.ceil(totalCount / 10)}`}
              </span>
              <button
                onClick={() => fetchAlerts(filterStatus, currentPage + 1)}
                disabled={!hasNextPage || loading}
                className={`px-3 py-1 rounded text-sm font-medium transition-colors ${!hasNextPage || loading ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-blue-50 text-blue-600 hover:bg-blue-100'}`}
              >
                {t('next_button') || 'التالي'}
              </button>
            </div>
        </div>
      </div>
      <NotificationDetailsModal show={isModalOpen} onClose={() => setIsModalOpen(false)} notification={selectedAlert} onStatusUpdate={fetchAlerts} />
    </div>
  );
}
export default Alerts;