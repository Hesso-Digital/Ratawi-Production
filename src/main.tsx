import { StrictMode, type ComponentType, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './styles/fonts.css';
import './styles/app.css';
import './styles/reveal.css';
import './styles/responsive.css';
import './styles/forecast.css';
import './styles/day.css';
import './styles/rightLayout.css';

const app = (
  <BrowserRouter>
    <App />
  </BrowserRouter>
);

function render(tree: ReactNode) {
  createRoot(document.getElementById('root')!).render(<StrictMode>{tree}</StrictMode>);
}

if (import.meta.env.VITE_FIREBASE_GATE === '1') {
  void import('./components/FirebaseAccessGate').then(
    ({ FirebaseAccessGate }: { FirebaseAccessGate: ComponentType<{ children: ReactNode }> }) => {
      render(<FirebaseAccessGate>{app}</FirebaseAccessGate>);
    },
  );
} else {
  render(app);
}
