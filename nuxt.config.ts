// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['@nuxtjs/tailwindcss', '@pinia/nuxt', '@nuxtjs/supabase'],
  css: ['~/assets/css/tokens.css', '~/assets/css/buttons.css', '~/assets/css/press.css'],
  // กุญแจสาธารณะของ Web Push (VAPID public key) อ่านจากตัวแปร NUXT_PUBLIC_VAPID_PUBLIC_KEY ในไฟล์ .env
  // ส่วนกุญแจส่วนตัว (private key) ห้ามใส่ที่นี่หรือในโค้ด เก็บใน Supabase Secrets ฝั่งเซิร์ฟเวอร์เท่านั้น
  runtimeConfig: {
    public: {
      vapidPublicKey: ''
    }
  },
  supabase: {
    useSsrCookies: false,
    redirectOptions: {
      login: '/onboarding/signup',
      callback: '/onboarding/signup',
      exclude: ['/*']
    },
    clientOptions: {
      auth: {
        flowType: 'implicit'
      }
    }
  },
  app: {
    head: {
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
      // ===== PWA: ให้ติดตั้งเป็นแอปบนมือถือได้ =====
      meta: [
        { name: 'theme-color', content: '#FFFDFC' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-title', content: 'MoonieCalm' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'default' }
      ],
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png?v=3' },
        // ไอคอนแท็บเบราว์เซอร์ = โลโก้ MoonieCalm (ไฟล์อยู่ใน public/)
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg?v=3' },
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico?v=3', sizes: 'any' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;600;700&display=swap'
        }
      ]
    }
  }
})