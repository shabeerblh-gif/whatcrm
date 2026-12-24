import type { MetadataRoute } from 'next'

// Web app manifest. `display: standalone` is what lets the CRM, once
// added to an iPhone's Home Screen, run as an app and receive Web Push
// notifications (iOS 16.4+ only offers push to home-screen web apps).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'wacrm',
    short_name: 'wacrm',
    start_url: '/inbox',
    scope: '/',
    display: 'standalone',
    background_color: '#020617',
    theme_color: '#020617',
    icons: [{ src: '/icon', sizes: '32x32', type: 'image/png' }],
  }
}
