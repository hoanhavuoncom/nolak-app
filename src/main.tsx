import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { initNolakAnalytics } from './lib/analytics';

initNolakAnalytics();

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Không tìm thấy phần tử gốc để khởi chạy ứng dụng.');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
