import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import './panel-design.css';
document.body.dataset.surface = 'panel';
createRoot(document.getElementById('react-root')!).render(<App />);
