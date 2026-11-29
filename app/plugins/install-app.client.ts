// ===== ดักเหตุการณ์ติดตั้งแอป PWA (app/plugins/install-app.client.ts) =====
// beforeinstallprompt ถูกเบราว์เซอร์ยิงมาตั้งแต่ช่วงโหลดหน้า จึงต้องดักตั้งแต่ต้น (ที่นี่) ไม่ใช่รอหน้าไหนมาฟัง
// ตัวสถานะและฟังก์ชันที่หน้าอื่นเรียกใช้อยู่ใน ~/utils/use-install-app.ts
import { useInstallApp } from '~/utils/use-install-app'
import type { BeforeInstallPromptEvent } from '~/utils/use-install-app'

export default defineNuxtPlugin((nuxtApp) => {
  const { deferredPrompt, initAfterMount, markInstalled, clearInstalled } = useInstallApp()

  // เบราว์เซอร์บอกว่าติดตั้งได้ -> กันไม่ให้เด้งแถบของเบราว์เซอร์เอง แล้วเก็บ event ไว้เรียกตอนผู้ใช้กดปุ่มของเรา
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt.value = e as BeforeInstallPromptEvent
    // ได้ event นี้ = ยังไม่ได้ติดตั้งจริง (เช่นถอนแอปไปแล้ว) ลบค่า "ติดตั้งแล้ว" ที่จำไว้ ให้การ์ดกลับมาได้
    clearInstalled()
  })

  // ติดตั้งสำเร็จแล้ว -> อัปเดตสถานะ (การ์ดกับแถวจะหายไปเอง)
  window.addEventListener('appinstalled', () => {
    markInstalled() // จำไว้ในเครื่องด้วย (Local Storage) ไม่ใช่แค่ครั้งนี้
    deferredPrompt.value = null
  })

  // เช็คสถานะที่ต้องรู้จากเครื่องผู้ใช้ (standalone / iOS / เบราว์เซอร์ในแอปอื่น / เวลาที่ปิดการ์ด / ที่จำว่าติดตั้งแล้ว) หลังหน้า mount แล้วเท่านั้น กัน hydration error
  nuxtApp.hook('app:mounted', initAfterMount)
})
