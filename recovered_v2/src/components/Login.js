// src/components/Login.js
import React, { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

function Login() {
  console.log('Login component rendered');
  const { t } = useTranslation();
  const { login: authContextLogin } = useAuth();
  const { showToast } = useToast();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    console.log('handleSubmit initiated');
    setLoading(true);
    console.log('Loading state changed: true');
    setError(null);

    try {
      console.log('Calling authContextLogin with username:', username);
      await authContextLogin(username, password);
      console.log('Login successful!');
      showToast(t('login_success_message'), 'success');
    } catch (err) {
      console.log('Login error details:', err);
      let errorMessage = t('login_error_message');
      try {
        const parsedError = JSON.parse(err.message);
        if (parsedError.non_field_errors) {
          errorMessage = parsedError.non_field_errors[0];
        } else if (parsedError.detail) {
          errorMessage = parsedError.detail;
        }
      } catch (parseErr) {
        // Not a JSON error, use the generic message
      }
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setLoading(false);
      console.log('Loading state changed: false');
    }
  }, [username, password, authContextLogin, showToast, t]);

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100 p-4">
      <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-md">
        <img src="/static/logo.png" alt="Logo" className="mx-auto w-full mb-6" />
        <h2 className="text-3xl font-extrabold text-gray-900 text-center mb-6">{t('login_title')}</h2>
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
            <strong className="font-bold">{t('error_prefix')}</strong>
            <span className="block sm:inline"> {error}</span>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-gray-700">
              {t('username_label')}
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => { setUsername(e.target.value); console.log('Username changed:', e.target.value); }}
              className="mt-1 block w-full px-4 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder={t('login_username_placeholder')}
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700">
              {t('password_label')}
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => { setPassword(e.target.value); console.log('Password changed:', e.target.value); }}
              className="mt-1 block w-full px-4 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder={t('login_password_placeholder')}
            />
          </div>
          <div>
            <button
              type="submit"
              disabled={loading}
              className={`w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-lg font-medium text-white ${
                loading ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500'
              } transition duration-300`}
            >
              {loading && (
                <svg className="animate-spin h-5 w-5 text-white mr-3" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              )}
              {loading ? t('login_loading_button') : t('login_button')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Login;
