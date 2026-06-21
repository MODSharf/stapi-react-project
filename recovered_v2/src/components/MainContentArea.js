import React from 'react';
import { useTranslation } from 'react-i18next';
import ClientList from './ClientList';
import ClientForm from './ClientForm';
import Reports from './Reports';
import Alerts from './Alerts';
import PrintJobsTab from './PrintJobsTab';
import PhotographyTab from './PhotographyTab';
import ManagementTab from './ManagementTab';

const MainContentArea = ({
  activeTab,
  isManager,
  showToast,
  onViewClientDetails,
  selectedClientForDetails,
  setSelectedClientForDetails,
  setClientDetailsInitialTab,
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex-grow container mx-auto p-6">
      {/* Conditional Rendering for Clients Tab */}
      {activeTab === 'clients' && (
        <ClientList
          onViewClientDetails={onViewClientDetails}
        />
      )}

      {/* Conditional Rendering for Print Jobs Tab */}
      {activeTab === 'print_jobs' && (
        <PrintJobsTab onViewClientDetails={(clientId) => onViewClientDetails(clientId, 'printing')} />
      )}

      {/* Conditional Rendering for Photography Tab */}
      {activeTab === 'photography' && (
        <PhotographyTab onViewClientDetails={(clientId) => onViewClientDetails(clientId, 'photography')} />
      )}

      {/* Reports Tab Content (Manager Only) */}
      {activeTab === 'reports' && isManager && (
        <Reports showToast={showToast} />
      )}
      {activeTab === 'reports' && !isManager && (
        <div className="text-center text-red-600 text-2xl font-semibold p-10">
          {t('no_permission_reports')}
        </div>
      )}

      {/* Alerts Tab Content (Manager and Employee) */}
      {activeTab === 'alerts' && (
        <Alerts showToast={showToast} />
      )}

      {/* NEW: Conditional Rendering for Management Tab (Manager Only) */}
      {activeTab === 'management' && isManager && (
        <ManagementTab showToast={showToast} />
      )}
      {activeTab === 'management' && !isManager && (
        <div className="text-center text-red-600 text-2xl font-semibold p-10">
          {t('no_permission_management')}
        </div>
      )}
    </div>
  );
};

export default MainContentArea;
