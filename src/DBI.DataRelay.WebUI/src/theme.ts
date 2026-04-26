import { theme, type ThemeConfig } from 'antd';

export const dbiLightTheme: ThemeConfig = {
  algorithm: theme.defaultAlgorithm,
  token: {
    colorPrimary: '#1668dc',
    colorInfo: '#0891b2',
    colorSuccess: '#16a34a',
    colorWarning: '#d97706',
    colorError: '#dc2626',
    colorBgLayout: '#f3f4f6',
    colorBgContainer: '#ffffff',
    colorBgElevated: '#ffffff',
    colorBorder: '#d9dee8',
    colorBorderSecondary: '#e5e7eb',
    borderRadius: 6,
    fontSize: 14,
    fontFamily: "'Segoe UI', sans-serif",
  },
  components: {
    Layout: {
      headerBg: '#ffffff',
      siderBg: '#f8fafc',
      bodyBg: '#f3f4f6',
    },
    Table: {
      headerBg: '#f8fafc',
      rowHoverBg: '#eef6ff',
      borderColor: '#e5e7eb',
      cellPaddingBlockSM: 8,
    },
    Card: {
      colorBgContainer: '#ffffff',
    },
    Modal: {
      contentBg: '#ffffff',
      headerBg: '#ffffff',
    },
  },
};

export const dbiDarkTheme: ThemeConfig = {
  algorithm: theme.darkAlgorithm,
  token: {
    colorPrimary: '#1668dc',
    colorInfo: '#38bdf8',
    colorSuccess: '#22c55e',
    colorWarning: '#f59e0b',
    colorError: '#ef4444',
    colorBgLayout: '#0d0d0d',
    colorBgContainer: '#141414',
    colorBgElevated: '#1f1f1f',
    colorBorder: '#303030',
    colorBorderSecondary: '#222',
    borderRadius: 6,
    fontSize: 14,
    fontFamily: "'Segoe UI', sans-serif",
  },
  components: {
    Layout: {
      headerBg: '#111827',
      siderBg: '#0f172a',
      bodyBg: '#0d0d0d',
    },
    Table: {
      headerBg: '#111827',
      rowHoverBg: '#1a2035',
      borderColor: '#222',
      cellPaddingBlockSM: 8,
    },
    Card: {
      colorBgContainer: '#141414',
    },
    Modal: {
      contentBg: '#111827',
      headerBg: '#111827',
    },
  },
};
