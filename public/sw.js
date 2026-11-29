// ===== Service Worker พื้นฐานของ MoonieCalm (public/sw.js) =====
// ตอนนี้ทำหน้าที่แค่ให้เบราว์เซอร์ยอมรับว่าเว็บนี้เป็น PWA ติดตั้งได้
// ยังไม่มีระบบ cache / offline / push และไม่ดักคำขอเครือข่าย (ไม่มี fetch listener)

// install: เกิดตอนติดตั้ง Service Worker ตัวใหม่ -> skipWaiting() ให้ตัวใหม่เริ่มทำงานทันที ไม่ต้องรอปิดทุกแท็บ
self.addEventListener('install', () => {
  self.skipWaiting()
})

// activate: เกิดตอน Service Worker เริ่มทำงาน -> clients.claim() ให้คุมหน้าที่เปิดอยู่ได้เลย
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

// TODO: Push Notification ในอนาคต (เช่น แจ้งเตือนใกล้ถึงวันมีประจำเดือน)
// ต้องเพิ่ม listener 'push' และ 'notificationclick' ที่นี่
