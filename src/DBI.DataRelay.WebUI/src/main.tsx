import React from 'react';
import ReactDOM from 'react-dom/client';
import { App as AntApp, ConfigProvider } from 'antd';
import 'antd/dist/reset.css';
import './styles.css';
import { DashboardApp } from './App';
import { dbiLightTheme } from './theme';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider theme={dbiLightTheme}>
      <AntApp>
        <DashboardApp />
      </AntApp>
    </ConfigProvider>
  </React.StrictMode>,
);
