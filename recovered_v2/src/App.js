// src/App.js
import React, { useState, useCallback } from 'react';


import Login from './components/Login';


import ClientDetailsModal from './components/ClientDetailsModal';
import AppHeader from './components/AppHeader';
import MainContentArea from './components/MainContentArea';




import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider, useToast } from './contexts/ToastContext';

import { getClientById } from './services/apiService';
import { useTranslation } from 'react-i18next'; // NEW: Import useTranslation



function AppContent() {
  const { isAuthenticated, user, loadingAuth, logout, isManager, authToken } = useAuth();
  const { showToast } = useToast();
  const { t, i18n } = useTranslation(); // NEW: Initialize useTranslation

  const [activeTab, setActiveTab] = useState('alerts');
  const [selectedClientForDetails, setSelectedClientForDetails] = useState(null);
  const [clientDetailsInitialTab, setClientDetailsInitialTab] = useState('printing');






  const handleViewClientDetails = useCallback(async (clientId, initialTab = 'printing') => {
    if (!authToken) {
      showToast(t('error_no_auth_token'), 'error'); // Use translation
      return;
    }
    try {
      const data = await getClientById(clientId);
      setSelectedClientForDetails(data);
      setClientDetailsInitialTab(initialTab);
    } catch (error) {
      console.error('Error fetching client details:', error);
      showToast(t('api_error_fetching_client_details', { error: error.message }), 'error'); // Use translation
    }
  }, [authToken, showToast, t]);

  const handleCloseClientDetailsModal = useCallback(() => {
    setSelectedClientForDetails(null);
    setClientDetailsInitialTab('printing');
  }, []);







  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
  };

  if (loadingAuth) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-700">{t('loading_auth')}</p> {/* Use translation */}
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
            <AppHeader
              isAuthenticated={isAuthenticated}
              user={user}
              logout={logout}
              isManager={isManager}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              changeLanguage={changeLanguage}
              i18n={i18n}
            />
      <MainContentArea
        activeTab={activeTab}
        isManager={isManager}
        showToast={showToast}
        onViewClientDetails={handleViewClientDetails}
        selectedClientForDetails={selectedClientForDetails}
        setSelectedClientForDetails={setSelectedClientForDetails}
        setClientDetailsInitialTab={setClientDetailsInitialTab}
      />

      {/* Client Details Modal */}
      {selectedClientForDetails && (
        <ClientDetailsModal
          isOpen={!!selectedClientForDetails}
          onClose={handleCloseClientDetailsModal}
          clientId={selectedClientForDetails.id}
          initialTab={clientDetailsInitialTab}
        />
      )}
    </div>
  );
}

// المكون الرئيسي الذي يوفر الـ Contexts
function App() {
  return (
    <ToastProvider>
      <AuthWrapper />
    </ToastProvider>
  );
}

// مكون مساعد لتمرير showToast إلى AuthProvider
function AuthWrapper() {
  const { showToast } = useToast();
  return (
    <AuthProvider showToast={showToast}>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
