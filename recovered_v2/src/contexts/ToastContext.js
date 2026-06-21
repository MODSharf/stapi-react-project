// src/contexts/ToastContext.js
import React, { createContext, useContext, useState, useCallback } from 'react';

// 1. إنشاء السياق (Context)
const ToastContext = createContext(null);

/**
 * 2. مكون مزود السياق (Provider)
 * هذا المكون يغلف الأجزاء الأخرى من التطبيق ويوفر لها قيمة السياق (دالة showToast).
 */
export const ToastProvider = ({ children }) => {
  const [toast, setToast] = useState(null); // حالة لتخزين رسالة الـ toast ونوعها

  // دالة لعرض رسالة toast
  const showToast = useCallback((message, type = 'info', duration = 5000) => {
    setToast({ message, type });
    // إخفاء الـ toast بعد مدة محددة
    setTimeout(() => {
      setToast(null);
    }, duration);
  }, []);

  // دالة لإخفاء الـ toast يدوياً (اختياري)
  const hideToast = useCallback(() => {
    setToast(null);
  }, []);

  // القيمة التي سيتم توفيرها لجميع المستهلكين (Consumers)
  const contextValue = {
    showToast, // هذه هي الدالة التي كانت تسبب المشكلة
    hideToast,
    toast, // يمكن أيضاً توفير حالة الـ toast نفسها إذا لزم الأمر
  };

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      {/* هذا الجزء يعرض رسالة الـ toast الفعلية */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 p-4 rounded-md shadow-lg text-white z-50 transition-all duration-300 transform border-2
            ${toast.type === 'success' ? 'bg-green-500 border-green-700' : ''}
            ${toast.type === 'error' ? 'bg-red-500 border-red-700' : ''}
            ${toast.type === 'info' ? 'bg-blue-500 border-blue-700' : ''}
            ${toast.type === 'warning' ? 'bg-orange-500 border-orange-700' : ''}
            ${toast.type === 'default' ? 'bg-gray-700 border-gray-900' : ''}
            ${toast ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'}` // تأثير ظهور/اختفاء
          }
          role="alert"
        >
          {console.log('Rendering toast with type:', toast.type)}
          <div className="flex items-center justify-between">
            <span>{toast.message}</span>
            <button onClick={hideToast} className="ml-4 text-white hover:text-gray-200 focus:outline-none">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
};

/**
 * 3. هوك مخصص (Custom Hook) لاستخدام السياق
 * هذا الهوك يجعل استخدام السياق أسهل وأكثر أماناً.
 */
export const useToast = () => {
  const context = useContext(ToastContext);
  if (context === null) {
    // التحقق من أن الهوك يُستخدم داخل ToastProvider
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
