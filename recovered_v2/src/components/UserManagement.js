// src/components/UserManagement.js
import React, { useState, useEffect, useCallback } from 'react';
import { getUsers, deleteUser } from '../services/apiService';
import { useAuth } from '../contexts/AuthContext';
import ConfirmationModal from './ConfirmationModal';
import UserForm from './UserForm';
import { useTranslation } from 'react-i18next';

import {
  PlusCircleIcon,
  PencilIcon,
  TrashIcon,
  UserIcon,
  EnvelopeIcon,
  ShieldCheckIcon, // Icon for permissions
} from '@heroicons/react/24/solid';

function UserManagement({ showToast }) {
  const { user: currentUser } = useAuth();
  const { t, i18n } = useTranslation(); // Get i18n instance
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showUserFormModal, setShowUserFormModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState(null);
  const [initialUserData, setInitialUserData] = useState(null);

  const [showConfirmDeleteModal, setShowConfirmDeleteModal] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);

  // New state for permissions modal
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fetchedUsersData = await getUsers();
      const fetchedUsers = fetchedUsersData.results || fetchedUsersData;
      const filteredUsers = fetchedUsers.filter(u => u.id !== currentUser.user_id);
      setUsers(filteredUsers);
    } catch (err) {
      setError(t('user_management_fetch_error', { error: err.message }));
      showToast(t('user_management_fetch_error', { error: err.message }), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, currentUser, t]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleAddUser = () => {
    setEditingUserId(null);
    setInitialUserData(null);
    setShowUserFormModal(true);
  };

  const handleEditUser = (user) => {
    setEditingUserId(user.id);
    setInitialUserData(user);
    setShowUserFormModal(true);
  };

  const handleCloseUserFormModal = () => {
    setShowUserFormModal(false);
    setEditingUserId(null);
    setInitialUserData(null);
  };

  const handleUserSaved = () => {
    showToast(t('user_management_save_success'), 'success');
    fetchUsers();
    handleCloseUserFormModal();
  };

  const confirmDeleteUser = useCallback((user) => {
    setUserToDelete(user);
    setShowConfirmDeleteModal(true);
  }, []);

  const handleDeleteUser = useCallback(async () => {
    if (!userToDelete) return;
    if (userToDelete.id === currentUser.user_id) {
      showToast(t('user_management_cannot_delete_self'), 'error');
      setShowConfirmDeleteModal(false);
      setUserToDelete(null);
      return;
    }
    try {
      await deleteUser(userToDelete.id);
      showToast(t('user_management_delete_success'), 'success');
      fetchUsers();
    } catch (err) {
      showToast(t('user_management_delete_error', { error: err.message }), 'error');
    } finally {
      setShowConfirmDeleteModal(false);
      setUserToDelete(null);
    }
  }, [userToDelete, fetchUsers, showToast, currentUser, t]);

  // Handlers for permissions modal
  const handleViewPermissions = (user) => {
    setSelectedUser(user);
    setShowPermissionsModal(true);
  };

  const handleClosePermissionsModal = () => {
    setShowPermissionsModal(false);
    setSelectedUser(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[200px] bg-gray-50 rounded-lg p-4">
        <div className="text-xl font-semibold text-gray-700">{t('user_management_loading_users')}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[200px] bg-red-100 p-4 text-center rounded-lg">
        <div className="text-xl font-semibold text-red-700">{t('error_prefix')}: {error}</div>
        <p className="text-red-600 mt-2">
          {t('user_management_error_check_server')}
        </p>
      </div>
    );
  }

  return (
    <div className="p-4" dir={i18n.dir()}>
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-2xl font-semibold text-gray-800">{t('user_management_title')}</h3>
        <button
          onClick={handleAddUser}
          className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full shadow-lg flex items-center transition duration-300 transform hover:scale-105"
        >
          <PlusCircleIcon className="h-5 w-5 ml-2" />
          {t('user_management_add_new_user')}
        </button>
      </div>

      {users.length === 0 ? (
        <p className="text-center text-gray-600 text-lg py-10 bg-gray-50 rounded-lg">{t('user_management_no_users')}</p>
      ) : (
        <div className="overflow-x-auto bg-white rounded-lg shadow">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('user_management_username_header')}
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('user_management_roles_header')}
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('user_management_email_header')}
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('user_management_full_name_header')}
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('user_management_actions_header')}
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    <div className="flex items-center">
                      <UserIcon className="h-5 w-5 text-gray-500 ml-2" />
                      {user.username}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                    <div className="flex flex-wrap gap-1">
                      {user.roles && user.roles.length > 0 ? (
                        user.roles.map(role => (
                          <span key={role} className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full
                            ${role === 'manager' ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'}`}
                          >
                            {role}
                          </span>
                        ))
                      ) : (
                        <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-gray-100 text-gray-800">
                          {t('user_management_no_role')}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                    <div className="flex items-center">
                      <EnvelopeIcon className="h-4 w-4 text-gray-400 ml-1" />
                      {user.email || t('not_available')}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                    {user.first_name || ''} {user.last_name || ''}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex justify-end space-x-2 space-x-reverse">
                      <button
                        onClick={() => handleViewPermissions(user)}
                        className="text-gray-600 hover:text-blue-700 p-2 rounded-full hover:bg-blue-100 transition"
                        title={t('user_management_view_permissions_title')}
                      >
                        <ShieldCheckIcon className="h-5 w-5" />
                      </button>
                      <button
                        onClick={() => handleEditUser(user)}
                        className="text-indigo-600 hover:text-indigo-900 p-2 rounded-full hover:bg-indigo-100 transition"
                        title={t('user_management_edit_user_title')}
                      >
                        <PencilIcon className="h-5 w-5" />
                      </button>
                      <button
                        onClick={() => confirmDeleteUser(user)}
                        className="text-red-600 hover:text-red-900 p-2 rounded-full hover:bg-red-100 transition"
                        title={t('user_management_delete_user_title')}
                      >
                        <TrashIcon className="h-5 w-5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* User Form Modal */}
      {showUserFormModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6 relative">
            <button
              onClick={handleCloseUserFormModal}
              className="absolute top-3 right-3 text-gray-500 hover:text-gray-700 p-1 rounded-full bg-gray-100 hover:bg-gray-200 transition"
              title={t('close_button')}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">
              {editingUserId ? t('user_management_edit_user_modal_title') : t('user_management_add_user_modal_title')}
            </h2>
            <UserForm
              onUserSaved={handleUserSaved}
              onCancel={handleCloseUserFormModal}
              userId={editingUserId}
              initialData={initialUserData}
            />
          </div>
        </div>
      )}

      {/* Permissions Modal */}
      {showPermissionsModal && selectedUser && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg p-6 relative">
            <button
              onClick={handleClosePermissionsModal}
              className="absolute top-3 right-3 text-gray-500 hover:text-gray-700 p-1 rounded-full bg-gray-100 hover:bg-gray-200 transition"
              title={t('close_button')}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <h2 className="text-2xl font-bold text-gray-800 mb-4 text-center">
              {t('user_permissions_for', { username: selectedUser.username })}
            </h2>
            <div className="max-h-96 overflow-y-auto bg-gray-50 p-4 rounded-md">
              {selectedUser.user_permissions && selectedUser.user_permissions.length > 0 ? (
                <ul className="list-disc pl-5 space-y-2">
                  {selectedUser.user_permissions.sort().map((permission) => {
                    const codename = permission.split('.')[1];
                    const translationKey = `permission_${codename}`;
                    return (
                      <li key={permission} className="text-gray-700 font-mono text-sm">
                        {t(translationKey, permission)} {/* Fallback to codename if translation is missing */}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-center text-gray-600">{t('user_has_no_permissions')}</p>
              )}
            </div>
            <div className="mt-6 text-center">
              <button
                onClick={handleClosePermissionsModal}
                className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-6 rounded-full shadow-lg transition duration-300"
              >
                {t('close_button')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Deletion */}
      <ConfirmationModal
        isOpen={showConfirmDeleteModal}
        onClose={() => setShowConfirmDeleteModal(false)}
        onConfirm={handleDeleteUser}
        title={t('confirm_delete_title')}
        message={userToDelete ? t('user_management_confirm_delete_message', { username: userToDelete.username }) : t('user_management_confirm_delete_generic_message')}
        confirmButtonText={t('delete_button')}
        confirmButtonColorClass="bg-red-600 hover:bg-red-700"
      />
    </div>
  );
}

export default UserManagement;
