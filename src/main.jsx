import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <ErrorBoundary title="3D-PR4Y mengalami kesalahan inisialisasi">
    <App />
  </ErrorBoundary>
);
