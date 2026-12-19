import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { AdaptiveProvider } from './context/AdaptiveContext';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <WorkspaceProvider>
      <AdaptiveProvider>
        <App />
      </AdaptiveProvider>
    </WorkspaceProvider>
  </ErrorBoundary>,
);
