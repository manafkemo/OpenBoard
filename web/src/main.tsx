import React from 'react';
import ReactDOM from 'react-dom/client';
import '../../desktop/src/styles.css';
import { WebRoot } from './WebRoot';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <WebRoot />
  </React.StrictMode>
);
