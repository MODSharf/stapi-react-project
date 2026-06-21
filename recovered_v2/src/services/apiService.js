// src/services/apiService.js
import i18n from '../i18n';
import { refreshToken } from './tokenService';

import { API_BASE_URL } from './config';
async function authenticatedRequest(url, options = {}) {
  let token = localStorage.getItem('authToken');
  console.log('authenticatedRequest: Using token:', token ? 'present' : 'absent');
  console.log('authenticatedRequest: Requesting URL:', url);

  if (!token) {
    throw new Error(i18n.t('error_no_auth_token'));
  }

  const makeRequest = async (currentToken) => {
    const headers = {
      ...options.headers,
      'Authorization': `Bearer ${currentToken}`,
    };

    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    let requestBody = options.body;
    if (typeof options.body === 'object' && options.body !== null) {
      requestBody = JSON.stringify(options.body);
    }

    console.log('authenticatedRequest: Final options before fetch:', { url, options, headers, body: requestBody });
    return fetch(url, { ...options, headers, body: requestBody });
  };

  let response = await makeRequest(token);

  if (response.status === 401) {
    console.log('authenticatedRequest: 401 Unauthorized. Attempting to refresh token...');
    try {
      const newAuthToken = await refreshToken(localStorage.getItem('refreshToken'));
      localStorage.setItem('authToken', newAuthToken);
      console.log('authenticatedRequest: Token refreshed successfully. Retrying original request...');
      response = await makeRequest(newAuthToken); // Retry the request with the new token
    } catch (refreshError) {
      console.error('authenticatedRequest: Failed to refresh token:', refreshError);
      // If refresh fails, logout the user
      localStorage.removeItem('authToken');
      localStorage.removeItem('refreshToken');
      window.location.href = '/login'; // Force a reload to the login page
      throw new Error('Session expired. Please log in again.');
    }
  }

  if (!response.ok) {
    const errorData = await response.json();
    console.log('authenticatedRequest: Error response data:', errorData);
    throw new Error(errorData.detail || i18n.t('error_request_failed'));
  }

  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    const data = await response.json();
    console.log('authenticatedRequest: Parsed successful response data:', data);
    return data;
  } else if (contentType && contentType.includes('application/pdf')) {
    console.log('authenticatedRequest: Received PDF response.');
    return response;
  } else {
    const textData = await response.text();
    console.log('authenticatedRequest: Received non-JSON/PDF response:', textData);
    return textData;
  }
};


// ===========================================================================
// Generic CRUD factory
// ===========================================================================
const resource = (resourceName) => ({
  getList: (params = {}) => {
    const urlParams = new URLSearchParams(params).toString();
    return authenticatedRequest(`${API_BASE_URL}/${resourceName}/?${urlParams}`, {
      method: 'GET',
    });
  },
  getById: (id) => authenticatedRequest(`${API_BASE_URL}/${resourceName}/${id}/`, { method: 'GET' }),
  create: (data) => authenticatedRequest(`${API_BASE_URL}/${resourceName}/`, { method: 'POST', body: data }),
  update: (id, data) => authenticatedRequest(`${API_BASE_URL}/${resourceName}/${id}/`, { method: 'PUT', body: data }),
  delete: (id) => authenticatedRequest(`${API_BASE_URL}/${resourceName}/${id}/`, { method: 'DELETE' }),
  performAction: (id, action, data = null, method = 'POST') => {
    const options = { method };
    if (data) {
      options.body = data;
    }
    return authenticatedRequest(`${API_BASE_URL}/${resourceName}/${id}/${action}/`, options);
  }
});

// ===========================================================================
// Authentication
// ===========================================================================
export async function login(username, password) {
  const response = await fetch(`${API_BASE_URL}/token/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, password }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(JSON.stringify(errorData));
  }

  const data = await response.json();
  console.log('apiLogin: Received access token:', data.access ? 'present' : 'absent');
  return data;
}

export const logout = (refreshToken) => {
    return authenticatedRequest(`${API_BASE_URL}/token/blacklist/`, {
        method: 'POST',
        body: { refresh: refreshToken },
    });
};

export async function getCurrentUser() {
  console.log('getCurrentUser: Fetching current user...');
  const data = await authenticatedRequest(`${API_BASE_URL}/current-user/`, {
    method: 'GET',
  });
  console.log('getCurrentUser: Parsed user data:', data);
  return data;
}


// ===========================================================================
// API Service Definitions
// ===========================================================================
const clientService = resource('clients');
const printJobService = resource('printjobs');
const photoSessionService = resource('photosessions');
const photographerService = resource('photographers');
const packageService = resource('packages');
const userService = resource('users');
const roleService = resource('roles');
const alertService = resource('alerts');
const permissionService = resource('permissions');
const paymentReceiptService = resource('paymentreceipts');
const importantNoteService = resource('important-notes');
const serviceItemService = resource('services');
const systemSettingsService = {
  get: () => authenticatedRequest(`${API_BASE_URL}/system-settings/`, { method: 'GET' }),
  update: (data) => authenticatedRequest(`${API_BASE_URL}/system-settings/`, { method: 'POST', body: data }),
};



// Export functions with clear names

// Clients
export const getClients = clientService.getList;
export const getClientById = clientService.getById;
export const createClient = clientService.create;
export const updateClient = clientService.update;
export const deleteClient = clientService.delete;
export const getClientPrintJobs = (clientId) => clientService.performAction(clientId, 'printjobs', null, 'GET');
export const getClientPhotoSessions = (clientId) => clientService.performAction(clientId, 'photosessions', null, 'GET');
export const getClientPaymentReceipts = (clientId) => clientService.performAction(clientId, 'receipts', null, 'GET');
export const getClientTotalRemainingAmountCombined = (clientId) => clientService.performAction(clientId, 'total-remaining-amount-combined', null, 'GET');


// Print Jobs
export const getPrintJobs = printJobService.getList;
export const getPrintJob = printJobService.getById;
export const createPrintJob = printJobService.create;
export const updatePrintJob = printJobService.update; // Corrected typo
export const deletePrintJob = printJobService.delete;
export const addPaymentToPrintJob = (jobId, data) => printJobService.performAction(jobId, 'add-payment', data);
export const getPrintJobPaymentReceipts = (jobId) => printJobService.performAction(jobId, 'payment-receipts', null, 'GET');
export const generatePrintInvoicePdf = (jobId) => printJobService.performAction(jobId, 'generate-final-invoice', null, 'GET');
export const generatePrintDeliveryLabelPdf = (jobId, data) => printJobService.performAction(jobId, 'generate-delivery-label', data, 'POST');
export const updatePrintJobStatus = (jobId, status) => printJobService.performAction(jobId, 'update-status', { status: status }); // NEW


// Photo Sessions
export const getPhotoSessions = photoSessionService.getList;
export const getPhotoSessionById = photoSessionService.getById;
export const createPhotoSession = photoSessionService.create;
export const updatePhotoSession = photoSessionService.update;
export const deletePhotoSession = photoSessionService.delete;
export const addPaymentToPhotoSession = (sessionId, data) => photoSessionService.performAction(sessionId, 'add-payment', data);
export const getPhotoSessionPaymentReceipts = (sessionId) => photoSessionService.performAction(sessionId, 'payment-receipts', null, 'GET');
export const generatePhotoBookingReceiptPdf = (sessionId) => photoSessionService.performAction(sessionId, 'generate-booking-receipt', null, 'GET');
export const generatePhotoInvoicePdf = (sessionId) => photoSessionService.performAction(sessionId, 'generate-final-invoice', null, 'GET');
export const updatePhotoSessionStatus = (sessionId, status) => photoSessionService.performAction(sessionId, 'update-status', { status: status }, 'PATCH'); // NEW


// Photographers
export const getPhotographers = photographerService.getList;
export const createPhotographer = photographerService.create;
export const updatePhotographer = photographerService.update;
export const deletePhotographer = photographerService.delete;

// Photography Packages
export const getPhotographyPackages = packageService.getList;
export const createPhotographyPackage = packageService.create;
export const updatePhotographyPackage = packageService.update;
export const deletePhotographyPackage = packageService.delete;

// Service Items (NEW)
export const getServices = serviceItemService.getList;
export const createService = serviceItemService.create;
export const updateService = serviceItemService.update;
export const deleteService = serviceItemService.delete;

// System Settings (NEW)
export const getSystemSettings = systemSettingsService.get;
export const updateSystemSettings = systemSettingsService.update;


// Users
export const getUsers = userService.getList;
export const createUser = userService.create;
export const updateUser = userService.update;
export const deleteUser = userService.delete;

// Roles & Permissions
export const getRoles = roleService.getList;
export const getPermissions = permissionService.getList;

export const getRolePermissions = (roleId) => roleService.performAction(roleId, 'permissions', null, 'GET');
export const updateRolePermissions = (roleId, permissions) => roleService.performAction(roleId, 'permissions', { permissions }, 'PUT');

// Alerts
export const getAlerts = (params) => alertService.getList(params);
export const markAlertAsRead = (alertId) => alertService.performAction(alertId, 'mark-as-read');

// Payment Receipts (for downloading PDFs)
export const downloadPaymentReceiptPdf = async (receiptId) => {
    // This endpoint in the backend seems to trigger a task, not return a file directly.
    // Let's adapt the frontend to reflect this behavior. It will just trigger the generation.
    return paymentReceiptService.performAction(receiptId, 'generate-pdf-receipt', null, 'GET');
};

// Important Notes (NEW)
export const getImportantNotes = importantNoteService.getList;
export const updateImportantNote = importantNoteService.update;
export const createImportantNote = importantNoteService.create;

// Generic Functions for simple resources (NEW)
export const getGeneric = (resourceName, params) => resource(resourceName).getList(params);
export const addGeneric = (resourceName, data) => resource(resourceName).create(data);
export const updateGeneric = (resourceName, id, data) => resource(resourceName).update(id, data);
export const deleteGeneric = (resourceName, id) => resource(resourceName).delete(id);


// ===========================================================================
// Report Generation
// ===========================================================================
export const generateReport = async (authToken, reportParams) => {
  const response = await authenticatedRequest(`${API_BASE_URL}/reports/generate/`, {
    method: 'POST',
    body: reportParams,
  });

  // Check if the response is a file (e.g., PDF, Excel, CSV)
  const contentType = response.headers.get('content-type');
  if (contentType && (contentType.includes('application/pdf') || contentType.includes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') || contentType.includes('text/csv'))) {
    const contentDisposition = response.headers.get('Content-Disposition');
    let filename = 'report.bin'; // Default filename
    if (contentDisposition) {
      const parts = contentDisposition.split(';');
      for (const part of parts) {
        const trimmedPart = part.trim();
        if (trimmedPart.startsWith('filename=')) {
          filename = trimmedPart.substring('filename='.length).replace(/^"|"$/g, ''); // Remove quotes
          filename = decodeURIComponent(filename.replace(/\+/g, ' '));
          break;
        }
      }
    }
    
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
    return { detail: i18n.t('report_download_success') }; // Return a success message
  } else {
    // If not a file, it's likely a JSON response with an error or success message
    const data = await response.json();
    return data;
  }
};

export async function getCompanyInfo() {
  const response = await fetch(`${API_BASE_URL}/company-info/`, {
    method: 'GET',
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || i18n.t('api_error_fetch_company_info_failed'));
  }

  const data = await response.json();
  return data;
}