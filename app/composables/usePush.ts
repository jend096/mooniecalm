// ===== ตัวช่วย Web Push ฝั่งแอป (app/composables/usePush.ts) =====
// ทำ 3 อย่าง: ตรวจว่าเครื่องรองรับพุชไหม / ขอสิทธิ์แล้วสมัครรับพุช / ยกเลิกการสมัคร
// ห้ามเรียก subscribe() เองตอนเปิดหน้า ต้องเรียกจากการกดปุ่มของผู้ใช้เท่านั้น (เบราว์เซอร์ไม่ให้ขอสิทธิ์ถ้าไม่ได้กดเอง)
// ตัวส่งพุชอยู่ฝั่งเซิร์ฟเวอร์ ไม่เกี่ยวกับไฟล์นี้ / ไฟล์นี้บันทึกอุปกรณ์ลงฐานข้อมูลผ่านฟังก์ชัน save_push_subscription
// ต้องมี Service Worker (public/sw.js) ลงทะเบียนอยู่ ซึ่งลงเฉพาะตอน build จริง ไม่ลงตอน npm run dev

export interface PushResult {
  ok: boolean
  message: string
}

// แปลงกุญแจสาธารณะ (base64 แบบ URL) เป็นรูปแบบที่ pushManager.subscribe ต้องการ
function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob(padded.replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export function usePush() {
  const config = useRuntimeConfig()

  const supported = ref(false) // เครื่อง/เบราว์เซอร์นี้รองรับพุชไหม
  const permission = ref<NotificationPermission | 'unsupported'>('unsupported') // สถานะสิทธิ์ปัจจุบัน
  const subscribed = ref(false) // เครื่องนี้สมัครรับพุชอยู่ไหม
  const busy = ref(false) // กำลังทำงานอยู่ (กันกดซ้ำ)

  // เครื่องรองรับ = มี serviceWorker + PushManager + Notification ครบ (ต้องเรียกฝั่งเบราว์เซอร์เท่านั้น)
  function isSupported(): boolean {
    return import.meta.client && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  }

  // หา Service Worker ที่ลงทะเบียนไว้ (ไม่มี = null เช่นตอนรัน dev)
  async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
    const reg = await navigator.serviceWorker.getRegistration('/')
    if (!reg) return null
    await navigator.serviceWorker.ready // รอให้ตัวทำงานจริงพร้อม ก่อนใช้ pushManager
    return reg
  }

  // อัปเดตค่าสถานะ 3 ตัวด้านบน (เรียกตอนเปิดหน้า และหลังสมัคร/ยกเลิก) พลาดแล้วถือว่ายังไม่สมัคร
  async function refreshStatus() {
    supported.value = isSupported()
    permission.value = supported.value ? Notification.permission : 'unsupported'
    subscribed.value = false
    if (!supported.value) return
    try {
      const reg = await getRegistration()
      subscribed.value = !!(reg && (await reg.pushManager.getSubscription()))
    } catch {
      subscribed.value = false
    }
  }

  // ขอสิทธิ์ + สมัครรับพุช + บันทึกอุปกรณ์ลงฐานข้อมูล (ต้องเรียกจากการกดปุ่ม)
  async function subscribe(): Promise<PushResult> {
    if (busy.value) return { ok: false, message: 'กำลังทำงานอยู่ รอสักครู่' }
    if (!isSupported()) return { ok: false, message: 'เครื่องนี้ยังไม่รองรับการแจ้งเตือนแบบพุช (บน iPhone ต้องติดตั้งแอปลงหน้าจอโฮมก่อน)' }
    const publicKey = config.public.vapidPublicKey as string
    if (!publicKey) return { ok: false, message: 'ยังไม่ได้ตั้งค่ากุญแจพุช (NUXT_PUBLIC_VAPID_PUBLIC_KEY)' }

    busy.value = true
    try {
      // ขอสิทธิ์เป็นขั้นแรกสุด (ก่อนมี await อื่น) เพื่อให้ยังนับเป็นการกดของผู้ใช้
      const result = await Notification.requestPermission()
      permission.value = result
      if (result !== 'granted') {
        return { ok: false, message: result === 'denied' ? 'ถูกปฏิเสธสิทธิ์แจ้งเตือน ต้องไปเปิดในการตั้งค่าของเบราว์เซอร์เอง' : 'ยังไม่ได้อนุญาตการแจ้งเตือน' }
      }

      const reg = await getRegistration()
      if (!reg) return { ok: false, message: 'ยังไม่มี Service Worker (ใช้ได้เฉพาะตอน build จริง ไม่ใช่ npm run dev)' }

      // ถ้าเครื่องนี้เคยสมัครไว้แล้วใช้ตัวเดิม ไม่ก็สมัครใหม่
      const sub = (await reg.pushManager.getSubscription())
        ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) }))

      const json = sub.toJSON()
      const p256dh = json.keys?.p256dh
      const auth = json.keys?.auth
      if (!json.endpoint || !p256dh || !auth) return { ok: false, message: 'ได้ข้อมูลการสมัครไม่ครบ ลองใหม่อีกครั้ง' }

      // บันทึกอุปกรณ์ผ่านฟังก์ชันฐานข้อมูล (ฟังก์ชันรู้เองว่าเป็นผู้ใช้คนไหนจากการล็อกอิน)
      const authed = await getAuthedSupabaseClient()
      const { error } = await authed.rpc('save_push_subscription', {
        p_endpoint: json.endpoint,
        p_p256dh: p256dh,
        p_auth: auth,
        p_user_agent: navigator.userAgent
      })
      if (error) return { ok: false, message: 'บันทึกอุปกรณ์ไม่สำเร็จ ลองใหม่อีกครั้ง' }

      subscribed.value = true
      return { ok: true, message: 'สมัครรับแจ้งเตือนบนเครื่องนี้แล้ว' }
    } catch {
      return { ok: false, message: 'สมัครรับแจ้งเตือนไม่สำเร็จ ลองใหม่อีกครั้ง' }
    } finally {
      busy.value = false
      void refreshStatus()
    }
  }

  // ยกเลิก: ลบแถวของเครื่องนี้ออกจาก push_subscriptions ก่อน แล้วค่อยยกเลิกในเบราว์เซอร์
  // (ถ้าลบในฐานข้อมูลไม่สำเร็จ จะไม่ยกเลิกในเบราว์เซอร์ เพื่อให้กดลองใหม่ได้ ไม่ให้เหลือแถวค้าง)
  async function unsubscribe(): Promise<PushResult> {
    if (busy.value) return { ok: false, message: 'กำลังทำงานอยู่ รอสักครู่' }
    if (!isSupported()) return { ok: false, message: 'เครื่องนี้ยังไม่รองรับการแจ้งเตือนแบบพุช' }

    busy.value = true
    try {
      const reg = await getRegistration()
      const sub = reg ? await reg.pushManager.getSubscription() : null
      if (!sub) return { ok: true, message: 'เครื่องนี้ยังไม่ได้สมัครรับแจ้งเตือน' }

      const authed = await getAuthedSupabaseClient()
      const { error } = await authed.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
      if (error) return { ok: false, message: 'ลบข้อมูลอุปกรณ์ไม่สำเร็จ ลองใหม่อีกครั้ง' }

      await sub.unsubscribe()
      subscribed.value = false
      return { ok: true, message: 'ยกเลิกการสมัครแล้ว' }
    } catch {
      return { ok: false, message: 'ยกเลิกการสมัครไม่สำเร็จ ลองใหม่อีกครั้ง' }
    } finally {
      busy.value = false
      void refreshStatus()
    }
  }

  return { supported, permission, subscribed, busy, refreshStatus, subscribe, unsubscribe }
}
