import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { LazyMotion, MotionConfig } from 'motion/react';

// Animation features load in their own chunk after first paint.
const motionFeatures = () => import('./motionFeatures.js').then((mod) => mod.default);
import './index.css';
import { AuthProvider } from './auth.jsx';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        {/* reducedMotion="user": JS animations follow prefers-reduced-motion like the CSS ones. */}
        <MotionConfig reducedMotion="user">
          <LazyMotion features={motionFeatures} strict>
            <App />
          </LazyMotion>
        </MotionConfig>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
