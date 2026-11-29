// ===== ลงทะเบียน Service Worker (app/plugins/register-sw.client.ts) =====
// ต้องมี Service Worker เบราว์เซอร์ถึงจะเสนอให้ติดตั้งเว็บเป็นแอป (PWA)
// ลงทะเบียนเฉพาะตอนใช้งานจริง (build แล้ว) ไม่ลงตอน dev เพื่อไม่ให้รบกวนการพัฒนา
export default defineNuxtPlugin(() => {
  if (import.meta.dev) return
  if (!('serviceWorker' in navigator)) return

  const register = async () => {
    try {
      // register ซ้ำ scope เดิมเบราว์เซอร์จะใช้ตัวเดิม ไม่สร้างซ้ำ แต่เช็คก่อนเพื่อไม่ให้เรียกโดยไม่จำเป็น
      const existing = await navigator.serviceWorker.getRegistration('/')
      if (existing) return
      await navigator.serviceWorker.register('/sw.js', { scope: '/' })
    } catch (err) {
      // พลาดไม่เป็นไร แค่แจ้งใน Console ระบบหลักยังใช้งานได้ปกติ
      console.error('[PWA] ลงทะเบียน Service Worker ไม่สำเร็จ', err)
    }
  }

  // ถ้าหน้าโหลดเสร็จแล้วให้ทำเลย ไม่งั้นรอ event load (กัน plugin รันหลัง load ไปแล้วจนไม่เคย register)
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
})
