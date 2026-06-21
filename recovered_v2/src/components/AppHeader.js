import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  UsersIcon,
  PrinterIcon,
  ChartBarIcon,
  BellIcon,
  ArrowRightOnRectangleIcon,
  CameraIcon,
  Cog6ToothIcon,
  BanknotesIcon,
} from '@heroicons/react/24/solid';
import ExpenseModal from './ExpenseModal';

const AppHeader = ({
  isAuthenticated,
  user,
  logout,
  isManager,
  activeTab,
  setActiveTab,
  changeLanguage,
  i18n,
}) => {
  const { t } = useTranslation();
  const [showExpenseModal, setShowExpenseModal] = useState(false);

  return (
    <header className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white shadow-lg p-4">
      <div className="container mx-auto flex flex-col md:flex-row justify-between items-center">
        <h1 className="text-3xl font-bold mb-3 md:mb-0">
          {t('app_title')}
        </h1>
        {isAuthenticated && user && (
          <div className="text-right text-sm md:text-base">
            <p className="font-semibold">{t('welcome_message', { username: user.username })}</p>
            {user.userRoles && user.userRoles.length > 0 && (
              <p className="text-xs opacity-80">{t('roles_label')}: {user.userRoles.join(', ')}</p>
            )}
          </div>
        )}
        <nav className="flex flex-wrap justify-center md:justify-end gap-3 md:gap-4">
          <button
            onClick={() => setShowExpenseModal(true)}
            className="flex items-center px-4 py-2 rounded-full text-lg font-medium bg-red-500 hover:bg-red-600 transition-all duration-300 text-white shadow-md"
          >
            <BanknotesIcon className="h-6 w-6 ml-2" />
            {t('add_expense_button')}
          </button>
          <button
            onClick={() => setActiveTab('print_jobs')}
            className={`flex items-center px-4 py-2 rounded-full text-lg font-medium transition-all duration-300
              ${activeTab === 'print_jobs' ? 'bg-white text-blue-700 shadow-md' : 'text-white hover:bg-blue-500 hover:bg-opacity-75'}`}
          >
            <PrinterIcon className="h-6 w-6 ml-2" />
            {t('print_jobs_tab')}
          </button>
          <button
            onClick={() => setActiveTab('photography')}
            className={`flex items-center px-4 py-2 rounded-full text-lg font-medium transition-all duration-300
              ${activeTab === 'photography' ? 'bg-white text-blue-700 shadow-md' : 'text-white hover:bg-blue-500 hover:bg-opacity-75'}`}
          >
            <CameraIcon className="h-6 w-6 ml-2" />
            {t('photography_tab')}
          </button>
          <button
            onClick={() => setActiveTab('clients')}
            className={`flex items-center px-4 py-2 rounded-full text-lg font-medium transition-all duration-300
              ${activeTab === 'clients' ? 'bg-white text-blue-700 shadow-md' : 'text-white hover:bg-blue-500 hover:bg-opacity-75'}`}
          >
            <UsersIcon className="h-6 w-6 ml-2" />
            {t('clients_tab')}
          </button>
          {isManager && (
            <button
              onClick={() => setActiveTab('reports')}
              className={`flex items-center px-4 py-2 rounded-full text-lg font-medium transition-all duration-300
                ${activeTab === 'reports' ? 'bg-white text-blue-700 shadow-md' : 'text-white hover:bg-blue-500 hover:bg-opacity-75'}`}
            >
              <ChartBarIcon className="h-6 w-6 ml-2" />
              {t('reports_tab')}
            </button>
          )}
          {isManager && (
            <button
              onClick={() => setActiveTab('management')}
              className={`flex items-center px-4 py-2 rounded-full text-lg font-medium transition-all duration-300
                ${activeTab === 'management' ? 'bg-white text-blue-700 shadow-md' : 'text-white hover:bg-blue-500 hover:bg-opacity-75'}`}
            >
              <Cog6ToothIcon className="h-6 w-6 ml-2" />
              {t('management_tab')}
            </button>
          )}
          <button
            onClick={() => setActiveTab('alerts')}
            className={`flex items-center px-4 py-2 rounded-full text-lg font-medium transition-all duration-300
              ${activeTab === 'alerts' ? 'bg-white text-blue-700 shadow-md' : 'text-white hover:bg-blue-500 hover:bg-opacity-75'}`}
          >
            <BellIcon className="h-6 w-6 ml-2" />
            {t('alerts_tab')}
          </button>
          <button
            onClick={logout}
            className="flex items-center px-4 py-2 rounded-full text-lg font-medium bg-red-500 hover:bg-red-600 transition-all duration-300 text-white shadow-md"
          >
            <ArrowRightOnRectangleIcon className="h-6 w-6 ml-2" />
            {t('logout_button')}
          </button>
          {/* Language Switcher */}
          <div className="relative inline-block text-left">
            <select
              onChange={(e) => changeLanguage(e.target.value)}
              value={i18n.language}
              className="block appearance-none w-full bg-white border border-gray-300 text-gray-700 py-2 px-4 pr-8 rounded-full shadow leading-tight focus:outline-none focus:bg-white focus:border-blue-500"
            >
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-700">
              <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
            </div>
          </div>
        </nav>
      </div>
      <ExpenseModal isOpen={showExpenseModal} onClose={() => setShowExpenseModal(false)} onSave={() => {}} />
    </header>
  );
};

export default AppHeader;
