import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import App from './App';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { PlatformProvider } from '@/context/PlatformContext';
import './index.css';
import './styles/charts.scss';

// A data router (needed for useBlocker / unsaved-changes guards). Route tree lives in <App/>.
const router = createBrowserRouter([
  {
    path: '*',
    element: (
      <ToastProvider>
        <AuthProvider>
          <PlatformProvider>
            <App />
          </PlatformProvider>
        </AuthProvider>
      </ToastProvider>
    ),
  },
]);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
