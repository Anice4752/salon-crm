import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { guardNumberWheel } from './lib/number-wheel.js';

guardNumberWheel(document);

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
