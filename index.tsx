import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { DevicePreviewShell, shouldEnableDevicePreview } from './src/components/DevicePreviewShell';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const useDevicePreview = shouldEnableDevicePreview();

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      {useDevicePreview ? (
        <DevicePreviewShell>
          <App />
        </DevicePreviewShell>
      ) : (
        <App />
      )}
    </ErrorBoundary>
  </React.StrictMode>
);
