// src/components/ManagementTab.js
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import UserManagement from './UserManagement';
import PhotographyPackageManagement from './PhotographyPackageManagement';
import PhotographerManagement from './PhotographerManagement';
import RolePermissionManagement from './RolePermissionManagement';
import ImportantNotesManagement from './ImportantNotesManagement';
import ServiceItemManagement from './ServiceItemManagement'; 
import SystemSettings from './SystemSettings'; // NEW
import PrintOptionManagement from './PrintOptionManagement';



const ManagementTab = ({ showToast }) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('users');

  return (
    <div className="p-4">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">{t('management_tab_title')}</h1>

      <div className="border-b border-gray-200 mb-4">
        <nav className="-mb-px flex space-x-8" aria-label="Tabs">
          <button
            onClick={() => setActiveTab('users')}
            className={`whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm ${activeTab === 'users' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          >
            {t('management_users_tab')}
          </button>
          <button
            onClick={() => setActiveTab('packages')}
            className={`whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm ${activeTab === 'packages' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          >
            {t('management_packages_tab')}
          </button>
          <button
            onClick={() => setActiveTab('services')}
            className={`whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm ${activeTab === 'services' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          >
            {t('management_services_tab') || 'خدمات التصوير'}
          </button>

          <button
            onClick={() => setActiveTab('photographers')}
            className={`whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm ${activeTab === 'photographers' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          >
            {t('management_photographers_tab')}
          </button>
          <button
            onClick={() => setActiveTab('roles_permissions')}
            className={`whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm ${activeTab === 'roles_permissions' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          >
            {t('management_roles_permissions_tab')}
          </button>
          {/* NEW Tab for Important Notes */}
          <button
            onClick={() => setActiveTab('important_notes')}
            className={`whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm ${activeTab === 'important_notes' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          >
            {t('management_important_notes_tab')}
          </button>
          <button
            onClick={() => setActiveTab('print_options')}
            className={`whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm ${activeTab === 'print_options' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          >
            {t('management_print_options_tab')}
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm ${activeTab === 'settings' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          >
            {t('management_settings_tab') || 'إعدادات النظام'}
          </button>

        </nav>
      </div>

      <div>
        {activeTab === 'users' && <UserManagement showToast={showToast} />}
        {activeTab === 'packages' && <PhotographyPackageManagement showToast={showToast} />}
        {activeTab === 'services' && <ServiceItemManagement showToast={showToast} />}
        {activeTab === 'photographers' && <PhotographerManagement showToast={showToast} />}

        {activeTab === 'roles_permissions' && <RolePermissionManagement showToast={showToast} />}
        {activeTab === 'important_notes' && <ImportantNotesManagement showToast={showToast} />}{/* NEW */}
        {activeTab === 'settings' && <SystemSettings />}
        {activeTab === 'print_options' && (

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <PrintOptionManagement 
              resourceName={t('print_description_options')} 
              apiUrl="description-options" 
              modelPermissionName="printdescriptionoption"
            />
            <PrintOptionManagement 
              resourceName={t('print_type_options')} 
              apiUrl="type-options" 
              modelPermissionName="printtypeoption"
            />
            <PrintOptionManagement 
              resourceName={t('print_size_options')} 
              apiUrl="size-options" 
              modelPermissionName="printsizeoption"
            />
            <PrintOptionManagement 
              resourceName={t('print_material_options')} 
              apiUrl="material-options" 
              modelPermissionName="printmaterialoption"
            />
          </div>
        )}{/* NEW */}
      </div>
    </div>
  );
};

export default ManagementTab;
