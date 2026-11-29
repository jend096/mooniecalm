// ===== ตัวช่วยติดตั้งแอป (PWA) (app/utils/use-install-app.ts) =====
// เก็บสถานะ "ติดตั้งแล้วหรือยัง / ผู้ใช้ปิดการ์ดไปหรือยัง / เบราว์เซอร์มีปุ่มติดตั้งให้เรียกไหม"
// ใช้ร่วมกันระหว่างการ์ดหน้า Home กับแถวหน้า Profile (ใช้ useState ของ Nuxt เก็บ จึงเป็นค่าเดียวกันทั้งแอป)
// ตัวฟัง event ของเบราว์เซอร์ตั้งไว้ที่ app/plugins/install-app.client.ts

// เปลี่ยนตัวเลขนี้ถ้าอยากให้การ์ดกลับมาเร็วหรือช้าลง
// (หน่วยเป็นนาที: กด X ปิดการ์ดที่หน้า Home แล้ว การ์ดจะไม่ขึ้นอีกจนกว่าจะครบเวลานี้ และตรวจตอนเข้าหน้าใหม่)
export const INSTALL_CARD_REAPPEAR_MINUTES = 30

// ชนิดข้อมูลของ event beforeinstallprompt (TypeScript ยังไม่มีให้ในตัว เลยประกาศเอง)
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

// ชื่อกุญแจที่ใช้จำ "เวลาที่ผู้ใช้กด X ปิดการ์ดที่หน้า Home" (เก็บเป็นตัวเลข timestamp มิลลิวินาที)
export const INSTALL_CARD_DISMISSED_KEY = 'moonie-install-card-dismissed'

// ชื่อกุญแจที่ใช้จำว่า "ติดตั้งแอปแล้ว" (เก็บเป็น 1)
// ข้อจำกัด: จำไว้เฉพาะเครื่องและเบราว์เซอร์ที่เก็บข้อมูลนั้น (ไม่ได้เก็บลงฐานข้อมูล)
// และบน iPhone ที่เก็บข้อมูลของเว็บแอปจากไอคอนหน้าจอโฮมแยกจาก Safari ค่านี้อาจไม่ข้ามกัน
export const INSTALL_INSTALLED_KEY = 'moonie-install-installed'

// ผลของการกดปุ่มติดตั้ง: unavailable = เบราว์เซอร์ไม่มีหน้าต่างติดตั้งให้เรียก (หน้านั้นต้องเปิดชีตวิธีติดตั้งเอง)
export type InstallPromptResult = 'accepted' | 'dismissed' | 'unavailable'

export function useInstallApp() {
  // event ที่เบราว์เซอร์ส่งมา เก็บไว้เรียกหน้าต่างติดตั้งทีหลัง (ไม่มี = เรียกไม่ได้)
  const deferredPrompt = useState<BeforeInstallPromptEvent | null>('install-deferred-prompt', () => null)
  const isInstalled = useState<boolean>('install-is-installed', () => false)
  const isCardDismissed = useState<boolean>('install-card-dismissed', () => false)
  const isIos = useState<boolean>('install-is-ios', () => false)
  // เปิดอยู่ในเบราว์เซอร์ที่ฝังในแอปอื่น (LINE / Facebook / Instagram) ซึ่งติดตั้งแอปไม่ได้ (แยกจากเช็ค iOS)
  const isInAppBrowser = useState<boolean>('install-is-in-app-browser', () => false)
  // true หลังหน้าเว็บ mount บนเครื่องผู้ใช้แล้วเท่านั้น (กัน hydration error เพราะฝั่ง server ไม่รู้สถานะพวกนี้)
  const isReady = useState<boolean>('install-ready', () => false)

  // ติดตั้งอยู่แล้วหรือไม่: เปิดแบบแอป (standalone) ทั้ง Android/เดสก์ท็อป และ iOS (navigator.standalone)
  function detectInstalled(): boolean {
    try {
      if (window.matchMedia('(display-mode: standalone)').matches) return true
      if ((navigator as Navigator & { standalone?: boolean }).standalone === true) return true
    } catch {
      // อ่านไม่ได้ก็ถือว่ายังไม่ได้ติดตั้ง
    }
    return false
  }

  // iPhone / iPad / iPod (รวม iPadOS ที่ปลอมตัวเป็น MacIntel แต่มีจอสัมผัสหลายจุด)
  function detectIos(): boolean {
    const ua = navigator.userAgent
    if (/iPhone|iPad|iPod/.test(ua)) return true
    return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  }

  // เบราว์เซอร์ในแอป LINE / Facebook / Instagram: ดูจากข้อความใน User Agent (ไม่สนตัวพิมพ์เล็ก/ใหญ่)
  // "Line/" ใช้ขอบเขตคำ (\b) กันไม่ให้ไปตรงกับคำอื่นที่ลงท้ายด้วย line
  function detectInAppBrowser(): boolean {
    const ua = navigator.userAgent
    return /FBAN|FBAV|Instagram/i.test(ua) || /\bLine\//i.test(ua)
  }

  // การ์ดควรถูกซ่อนอยู่ไหม: กดปิดไปแล้วและยังไม่ครบเวลา INSTALL_CARD_REAPPEAR_MINUTES
  // (localStorage อาจใช้ไม่ได้ เช่นโหมดส่วนตัว -> ครอบ try/catch ไม่ให้หน้าเว็บพัง)
  function readDismissed(): boolean {
    try {
      const raw = localStorage.getItem(INSTALL_CARD_DISMISSED_KEY)
      if (!raw) return false // ไม่เคยกดปิด
      const dismissedAt = Number(raw)
      // ค่าผิดรูปแบบ (NaN, ค่าติดลบ/ศูนย์) -> ถือว่าไม่เคยกดปิด
      if (!Number.isFinite(dismissedAt) || dismissedAt <= 0) return false
      const elapsedMs = Date.now() - dismissedAt
      // เวลาในอนาคต (นาฬิกาเครื่องเพี้ยน) -> ถือว่าไม่เคยกดปิด
      if (elapsedMs < 0) return false
      // ค่าเก่าที่เคยเก็บเป็น 1 จะได้เวลาที่ผ่านไปนานมาก จึงถือว่าครบเวลาแล้ว การ์ดกลับมาเอง
      return elapsedMs < INSTALL_CARD_REAPPEAR_MINUTES * 60 * 1000
    } catch {
      return false
    }
  }

  // อ่านว่าเคยจำไว้ว่าติดตั้งแล้วหรือไม่
  function readInstalledFlag(): boolean {
    try {
      return localStorage.getItem(INSTALL_INSTALLED_KEY) === '1'
    } catch {
      return false
    }
  }

  // จำว่าติดตั้งแล้ว + ซ่อนการ์ด/แถวทันที
  function markInstalled() {
    isInstalled.value = true
    try {
      localStorage.setItem(INSTALL_INSTALLED_KEY, '1')
    } catch {
      // เขียนไม่ได้ก็ปล่อย จำได้เฉพาะรอบนี้
    }
  }

  // เบราว์เซอร์ยิง beforeinstallprompt = แปลว่ายังไม่ได้ติดตั้ง (เช่นผู้ใช้ถอนแอปไปแล้ว) -> ลบที่จำไว้ให้การ์ดกลับมาได้
  // (ยังไม่ได้ยืนยันว่าเบราว์เซอร์ทุกตัวส่ง event นี้ ถ้าไม่ส่ง ค่านี้ก็แค่ค้างอยู่ตามเดิม)
  function clearInstalled() {
    isInstalled.value = false
    try {
      localStorage.removeItem(INSTALL_INSTALLED_KEY)
    } catch {
      // ลบไม่ได้ก็ปล่อย
    }
  }

  // อ่านเวลาที่กดปิดใหม่ (เรียกตอนการ์ดถูก mount เมื่อผู้ใช้เข้าหน้านั้น ไม่มี timer ที่ทำงานตลอด)
  function refreshDismissed() {
    isCardDismissed.value = readDismissed()
  }

  // เรียกครั้งเดียวหลังหน้าเว็บ mount (จาก plugin) เพื่อเช็คสถานะต่างๆ
  function initAfterMount() {
    const standalone = detectInstalled()
    // ถ้าเบราว์เซอร์ส่ง beforeinstallprompt มาแล้ว แปลว่ายังไม่ได้ติดตั้ง ไม่เชื่อค่าที่จำไว้
    const remembered = readInstalledFlag() && !deferredPrompt.value
    if (standalone) markInstalled()
    else if (remembered) isInstalled.value = true
    else if (deferredPrompt.value) clearInstalled()
    isIos.value = detectIos()
    isInAppBrowser.value = detectInAppBrowser()
    isCardDismissed.value = readDismissed()
    isReady.value = true
  }

  // ผู้ใช้กด X ที่การ์ดหน้า Home: ซ่อนการ์ดทันที + จำ "เวลาที่กด" ไว้ (ไม่กระทบแถวหน้า Profile และสถานะการติดตั้ง)
  function dismissCard() {
    isCardDismissed.value = true
    try {
      localStorage.setItem(INSTALL_CARD_DISMISSED_KEY, String(Date.now()))
    } catch {
      // เขียนไม่ได้ก็ปล่อย ปิดได้เฉพาะรอบนี้
    }
  }

  // กดปุ่มติดตั้ง: ถ้าเบราว์เซอร์มีหน้าต่างติดตั้งให้เรียกเลย ถ้าไม่มีให้หน้านั้นเปิดชีตแทน
  async function promptInstall(): Promise<InstallPromptResult> {
    const event = deferredPrompt.value
    if (!event) return 'unavailable'
    // event ใช้ได้ครั้งเดียว เรียกแล้วต้องล้างทิ้งทุกกรณี
    deferredPrompt.value = null
    try {
      await event.prompt()
      const choice = await event.userChoice
      if (choice.outcome === 'accepted') {
        markInstalled()
        return 'accepted'
      }
      return 'dismissed'
    } catch {
      return 'unavailable'
    }
  }

  // แสดงการ์ด/แถวได้ไหม: ต้อง mount แล้ว และยังไม่ได้ติดตั้ง
  const canShowInstall = computed(() => isReady.value && !isInstalled.value)
  // การ์ดหน้า Home ต้องไม่ได้อยู่ในช่วงที่เพิ่งกดปิดด้วย (ดู readDismissed) / แถวหน้า Profile ไม่ใช้ค่านี้
  const showHomeCard = computed(() => canShowInstall.value && !isCardDismissed.value)

  return {
    deferredPrompt,
    isInstalled,
    isCardDismissed,
    isIos,
    isInAppBrowser,
    isReady,
    canShowInstall,
    showHomeCard,
    initAfterMount,
    refreshDismissed,
    markInstalled,
    clearInstalled,
    dismissCard,
    promptInstall
  }
}
