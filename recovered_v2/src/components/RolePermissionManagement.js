import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { getRoles, getPermissions, updateRolePermissions, getRolePermissions } from '../services/apiService';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

function RolePermissionManagement() {
  const { t, i18n } = useTranslation();
  const { authToken } = useAuth();
  const { showToast } = useToast();

  const [roles, setRoles] = useState([]);
  const [allPermissions, setAllPermissions] = useState([]);
  const [selectedRole, setSelectedRole] = useState(null);
  const [rolePermissions, setRolePermissions] = useState(new Set()); // Using a Set for efficient lookup
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);
  const [isDirty, setIsDirty] = useState(false); // To track unsaved changes

  const fetchInitialData = useCallback(async () => {
    if (!authToken) {
      setError(t('error_no_auth_token'));
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const [rolesData, permissionsData] = await Promise.all([
        getRoles(),
        getPermissions(),
      ]);
      setRoles(rolesData.results || rolesData); // Adjust based on API response structure
      setAllPermissions(permissionsData.results || permissionsData); // Adjust based on API response structure
    } catch (err) {
      setError(t('role_permission_management_fetch_initial_data_error', { error: err.message }));
      showToast(t('role_permission_management_fetch_initial_data_error', { error: err.message }), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, t, authToken]);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  const handleRoleSelect = useCallback(async (roleId) => {
    const role = roles.find(r => r.id === parseInt(roleId));
    setSelectedRole(role);
    setIsDirty(false); // Reset dirty state on role change
    if (role) {
      try {
        setLoading(true);
        const permissionsData = await getRolePermissions(role.id); // Fetch permissions for the selected role
        setRolePermissions(new Set(permissionsData.map(p => `${p.app_label}.${p.codename}`)));
      } catch (err) {
        setError(t('role_permission_management_fetch_role_permissions_error', { error: err.message }));
        showToast(t('role_permission_management_fetch_role_permissions_error', { error: err.message }), 'error');
      } finally {
        setLoading(false);
      }
    } else {
      setRolePermissions(new Set());
    }
  }, [roles, showToast, t]);

  const handlePermissionChange = useCallback((e) => {
    const { value, checked } = e.target;
    setIsDirty(true); // Mark as dirty when a permission changes
    setRolePermissions(prev => {
      const newSet = new Set(prev);
      if (checked) {
        newSet.add(value);
      } else {
        newSet.delete(value);
      }
      return newSet;
    });
  }, []);

  const handleSavePermissions = useCallback(async () => {
    if (!selectedRole) return;
    setIsSaving(true);
    setError(null);
    try {
      const permissionsToSave = Array.from(rolePermissions); // Convert Set to Array
      await updateRolePermissions(selectedRole.id, permissionsToSave);
      showToast(t('role_permission_management_save_success'), 'success');
      setIsDirty(false); // Reset dirty state after successful save
    } catch (err) {
      setError(t('role_permission_management_save_error', { error: err.message }));
      showToast(t('role_permission_management_save_error', { error: err.message }), 'error');
    } finally {
      setIsSaving(false);
    }
  }, [selectedRole, rolePermissions, showToast, t]);

  if (loading) {
    return <div className="text-center py-10">{t('role_permission_management_loading_data')}</div>;
  }

  if (error) {
    return <div className="text-center py-10 text-red-600">{t('error_prefix')}: {error}</div>;
  }

  return (
    <div className="p-6 bg-white rounded-lg shadow-md" dir={i18n.dir()}>
      <h2 className="text-2xl font-bold text-gray-800 mb-6">{t('role_permission_management_title')}</h2>

      <div className="mb-6">
        <label htmlFor="role-select" className="block text-sm font-medium text-gray-700 mb-2">
          {t('role_permission_management_select_role_label')}
        </label>
        <select
          id="role-select"
          onChange={(e) => handleRoleSelect(e.target.value)}
          className="mt-1 block w-full p-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          value={selectedRole ? selectedRole.id : ''} // Use value for controlled component
        >
          <option value="" disabled>{t('role_permission_management_choose_role_option')}</option>
          {roles.map(role => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </select>
      </div>

      {selectedRole && (
        <div>
          <h3 className="text-xl font-semibold text-gray-700 mb-4">{t('role_permission_management_permissions_for', { roleName: selectedRole.name })}</h3>
          
          {/* Grouped Permissions -- NEW STRUCTURE */}
          <div className="space-y-6">
            {Object.entries(
              allPermissions.reduce((acc, perm) => {
                const model = perm.model || 'other';
                if (!acc[model]) {
                  acc[model] = [];
                }
                acc[model].push(perm);
                return acc;
              }, {})
            ).map(([model, permissions]) => (
              <div key={model} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                <h4 className="text-lg font-semibold text-gray-800 capitalize border-b border-gray-300 pb-2 mb-3">
                  {t(`model_${model}`, model)} 
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2">
                  {permissions.map(perm => (
                    <div key={perm.id} className="flex items-center">
                      <input
                        type="checkbox"
                        id={`perm-${perm.id}`}
                        value={`${perm.app_label}.${perm.codename}`}
                        checked={rolePermissions.has(`${perm.app_label}.${perm.codename}`)}
                        onChange={handlePermissionChange}
                        className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                      />
                      <label htmlFor={`perm-${perm.id}`} className="ml-2 text-sm text-gray-900">
                        {t(`permission_${perm.codename}`, perm.name)} 
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 text-right">
            <button
              onClick={handleSavePermissions}
              disabled={!isDirty || isSaving}
              className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-md shadow-md hover:bg-blue-700 transition duration-300 ease-in-out transform hover:scale-105 disabled:bg-gray-400 disabled:cursor-not-allowed disabled:transform-none"
            >
              {isSaving ? t('saving_button') : t('role_permission_management_save_permissions_button')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default RolePermissionManagement;
