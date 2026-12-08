import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.zuzo.ai',
  appName: 'Zuzo',
  webDir: 'dist',
  zoomEnabled: false,
  android: {
    allowMixedContent: false,
    backgroundColor: '#1a1917',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_zuzo',
      iconColor: '#c96442',
    },
  },
};

export default config;
