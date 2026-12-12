// ===== Service Worker ของ MoonieCalm (public/sw.js) =====
// ทำหน้าที่ 2 อย่าง: (1) ให้เบราว์เซอร์ยอมรับว่าเว็บนี้เป็น PWA ติดตั้งได้ (2) รับแจ้งเตือนแบบพุช (Web Push) จากเซิร์ฟเวอร์
// ยังไม่มีระบบ cache / offline และไม่ดักคำขอเครือข่าย (ไม่มี fetch listener)

// install: เกิดตอนติดตั้ง Service Worker ตัวใหม่ -> skipWaiting() ให้ตัวใหม่เริ่มทำงานทันที ไม่ต้องรอปิดทุกแท็บ
self.addEventListener('install', () => {
  self.skipWaiting()
})

// activate: เกิดตอน Service Worker เริ่มทำงาน -> clients.claim() ให้คุมหน้าที่เปิดอยู่ได้เลย
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

// ===== รับพุช =====
// เซิร์ฟเวอร์ส่งข้อมูลมาเป็น JSON: { title, body, url, code }
//   title = หัวข้อ / body = ข้อความ / url = หน้าที่จะเปิดตอนกด (เช่น "/checkin") / code = รหัสชนิดแจ้งเตือน
// ถ้าข้อมูลว่างหรือเสีย จะแสดงข้อความสำรองสั้นๆ แทน (ไม่ปล่อยให้เงียบหรือ error)
const FALLBACK_TITLE = 'MoonieCalm'
const FALLBACK_BODY = 'มีแจ้งเตือนใหม่ แตะเพื่อเปิดแอป'
const DEFAULT_URL = '/home'

// รับเฉพาะ path ในเว็บเราเอง (ขึ้นต้นด้วย / แต่ไม่ใช่ //) กันลิงก์ไปเว็บอื่น
function safeUrl(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : DEFAULT_URL
}

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch (err) {
    data = {} // อ่านเป็น JSON ไม่ได้ -> ใช้ข้อความสำรอง
  }
  if (!data || typeof data !== 'object') data = {}

  const title = typeof data.title === 'string' && data.title ? data.title : FALLBACK_TITLE
  const body = typeof data.body === 'string' && data.body ? data.body : FALLBACK_BODY

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png?v=3',
      // tag = code: แจ้งเตือนชนิดเดียวกันจะมาแทนอันเดิม ไม่ซ้อนกันหลายอัน
      tag: typeof data.code === 'string' && data.code ? data.code : 'moonie-calm',
      data: { url: safeUrl(data.url) }
    })
  )
})

// ===== กดแจ้งเตือน =====
// ปิดแจ้งเตือน แล้วถ้ามีหน้าต่างของแอปเปิดอยู่ให้ดึงขึ้นมาและพาไปที่ url / ถ้าไม่มีให้เปิดหน้าต่างใหม่
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(safeUrl(event.notification.data && event.notification.data.url), self.location.origin).href

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const win of windows) {
      if (!win.url.startsWith(self.location.origin)) continue
      try {
        await win.focus()
        await win.navigate(target)
        return
      } catch (err) {
        break // focus/navigate ไม่ได้ (บางเบราว์เซอร์) -> ไปเปิดหน้าต่างใหม่แทน
      }
    }
    await self.clients.openWindow(target)
  })())
})
