<template>
  <div class="index-page" :class="[`phase-${phase}`, { 'is-instant': instant, 'is-fast': fast, 'is-checking': checking, 'is-returning': returning }]" @click="skipIntro">
    <!-- พื้นหลัง (ไล่เฉด + เมฆ + พื้นพระจันทร์ + กระต่ายลอย) ใช้คอมโพเนนต์กลาง BrandBackdrop (scenery = เปิดเมฆและพื้นพระจันทร์ เฉพาะหน้านี้) แก้ที่ไฟล์นั้นที่เดียว -->
    <BrandBackdrop scenery />

    <main class="index-main">
      <!-- โลโก้: เปิดแอปมาเด้งอยู่กลางจอก่อน (เล่นอนิเมชันพระจันทร์/กระต่าย/ประกาย) แล้วค่อยเลื่อนกลับมาที่ตำแหน่งนี้ -->
      <div ref="logoEl" class="logo-slot" :style="{ transform: logoShift }">
        <BrandLogoMark v-if="phase !== 'prep'" :size="212" :intro="logoIntro" />
      </div>

      <div class="name-wrap reveal-item reveal-side" style="--d: 0s">
        <BrandWordmark lines="one" :size="48" />
      </div>

      <h1 class="welcome reveal-item" style="--d: 0.18s">ยินดีต้อนรับ</h1>
      <p class="intro reveal-item" style="--d: 0.32s">
        พื้นที่จดบันทึกรอบเดือน<br>
        ตอบคำถามสุขภาพสั้น ๆ เพื่อรับตัวละครประจำตัว<br>
        แนะนำการบรรเทาปวดด้วยวิธีธรรมชาติ
      </p>
    </main>

    <div class="index-bottom reveal-item" style="--d: 0.5s">
      <p class="disclaimer">แอพเราไม่ใช่เครื่องมือวินิจฉัยโรค และไม่ใช่คำแนะนำของแพทย์</p>
      <div class="start-wrap">
        <BaseButton label="เริ่มเลย" @click="next" />
        <button type="button" class="login-link" @click="goToLogin">
          มีบัญชีอยู่แล้ว? เข้าสู่ระบบ
        </button>
      </div>
    </div>

    <!-- กด "เริ่มเลย" แล้วเด้งขอความยินยอมเก็บข้อมูลสุขภาพก่อน (ยินยอมแล้วค่อยไปหน้าถัดไป) -->
    <ConsentDialog v-if="showConsent" @accept="acceptConsent" @decline="showConsent = false" />
  </div>
</template>

<script setup lang="ts">
// ===== หน้าแรก (index) พร้อมอนิเมชันเปิดแอป =====
// ลำดับ: โลโก้เด้งอยู่กลางจอ (พระจันทร์ -> กระต่ายโผล่ -> ประกาย) -> เลื่อนกลับมาที่ตำแหน่งในหน้า -> ชื่อเลื่อนเข้ามาจากด้านข้าง -> ข้อความ/ปุ่ม/ตกแต่งค่อยๆ ขึ้นมา
// เล่นครั้งเดียวต่อการเปิดเว็บ (จำด้วย useState) / แตะที่จอเพื่อข้ามได้ / คนที่ตั้งค่า "ลดแอนิเมชัน" ไว้ในเครื่องจะเห็นหน้าครบเลย
const onboarding = useOnboardingStore()

// ---------- อนิเมชันเปิดแอป ----------
const CENTER_MS = 2800 // โลโก้เล่นอนิเมชันอยู่กลางจอนานเท่านี้ก่อนเลื่อนกลับ (ให้ประกายขึ้นครบ)
const MOVE_MS = 900 // เวลาที่โลโก้เลื่อนกลับที่
const REVEAL_AFTER_MS = 600 // เริ่มให้ของอื่นขึ้นมาหลังโลโก้เริ่มเลื่อนกี่ ms (ขึ้นตอนโลโก้ใกล้ถึงที่)

type Phase = 'prep' | 'center' | 'move' | 'reveal'
const played = useState('splash-played', () => false) // เคยเล่นอนิเมชันในการเปิดเว็บครั้งนี้แล้วไหม
const instant = played.value // เคยเล่นแล้ว (กลับมาหน้านี้ทีหลัง) -> โชว์หน้าครบเลย ไม่เล่นซ้ำ
const phase = ref<Phase>(instant ? 'reveal' : 'prep')
const fast = ref(false) // ข้ามอนิเมชัน -> ของทั้งหมดขึ้นมาไวๆ
const logoIntro = ref(!instant) // โลโก้เล่นท่าเปิดแอปไหม
const logoEl = ref<HTMLElement | null>(null)
const logoShift = ref('translate(0px, 0px) scale(1)')
const checking = ref(true) // กำลังเช็คว่าล็อกอินไว้ไหม (true = ซ่อนเนื้อหาทั้งหน้า เห็นแค่พื้นหลังไล่สี กันปุ่ม "เริ่มเลย" วาบขึ้นมา)
const returning = ref(false) // ล็อกอินและมีโปรไฟล์แล้ว กำลังเล่นแค่ช่วงโลโก้เด้งกลางจอก่อนเข้า /home (ซ่อนชื่อ ข้อความ ปุ่ม ลิงก์ทั้งหมด)
const timers: ReturnType<typeof setTimeout>[] = []

// พาไป /home ครั้งเดียวเท่านั้น (กันถูกเรียกซ้ำจากแตะข้ามกับตัวจับเวลา)
let navigated = false
function goHome() {
  if (navigated) return
  navigated = true
  timers.forEach(clearTimeout)
  timers.length = 0
  played.value = true
  navigateTo('/home', { replace: true })
}

function later(fn: () => void, ms: number) {
  timers.push(setTimeout(fn, ms))
}

function finishIntro() {
  played.value = true
}

// วัดตำแหน่งจริงของโลโก้ในหน้า แล้วคำนวณว่าต้องเลื่อนไปกี่ px ถึงจะอยู่กลางจอ
function moveLogoToCenter(el: HTMLElement) {
  const rect = el.getBoundingClientRect()
  const dx = window.innerWidth / 2 - (rect.left + rect.width / 2)
  const dy = window.innerHeight / 2 - (rect.top + rect.height / 2)
  logoShift.value = `translate(${dx}px, ${dy}px) scale(1.15)`
}

function startIntro() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced || !logoEl.value) {
    fast.value = true
    logoIntro.value = false
    phase.value = 'reveal'
    later(finishIntro, 300)
    return
  }
  moveLogoToCenter(logoEl.value)
  phase.value = 'center'

  later(() => {
    phase.value = 'move'
    logoShift.value = 'translate(0px, 0px) scale(1)' // เลื่อนกลับที่ (มี transition ใน CSS)
  }, CENTER_MS)
  later(() => { phase.value = 'reveal' }, CENTER_MS + REVEAL_AFTER_MS)
  later(finishIntro, CENTER_MS + MOVE_MS + 500)
}

// แตะที่จอระหว่างเล่น -> ข้ามไปหน้าสุดท้ายทันที (คนล็อกอินแล้วข้ามไป /home)
function skipIntro() {
  if (returning.value) { goHome(); return } // คนล็อกอินแล้ว: แตะแล้วเข้า /home ทันที
  if (phase.value !== 'center' && phase.value !== 'move') return
  timers.forEach(clearTimeout)
  timers.length = 0
  fast.value = true
  logoIntro.value = false
  logoShift.value = 'translate(0px, 0px) scale(1)'
  phase.value = 'reveal'
  later(finishIntro, 450)
}

// เช็คว่าเครื่องนี้ล็อกอินไว้และมีโปรไฟล์แล้วไหม (คืน true = ล็อกอินและมีโปรไฟล์แล้ว) ที่นี่ยังไม่พาไปไหน ไปตอนอนิเมชันโลโก้จบ
// ส่วนโปรไฟล์ รูปตัวละคร และเป้าหมาย home.vue ตรวจเองอยู่แล้ว ที่นี่ดูแค่ว่ามีโปรไฟล์ไหม
// ผิดพลาดทุกกรณี (เช่น ออฟไลน์) ถือว่าไม่ได้ล็อกอิน -> คืน false ให้แสดงหน้าเริ่มต้นตามปกติ
const CHECK_TIMEOUT_MS = 5000 // เช็คนานเกินนี้ (เน็ตค้าง) เลิกรอ แสดงหน้าเริ่มต้นไปก่อน ไม่ให้ค้างหน้าว่าง
let gaveUp = false
async function checkLoggedIn(): Promise<boolean> {
  try {
    const supabase = useSupabaseClient()
    const { data: sessionData } = await supabase.auth.getSession()
    if (!sessionData.session || gaveUp) return false

    const authed = await getAuthedSupabaseClient()
    const { data: profile, error } = await authed
      .from('user_profiles')
      .select('id')
      .eq('auth_user_id', sessionData.session.user.id)
      .maybeSingle()
    return !error && !!profile && !gaveUp
  } catch {
    return false
  }
}

// คนล็อกอินแล้ว: เล่นเฉพาะช่วงโลโก้เด้งกลางจอ (ไม่เลื่อนกลับที่ ไม่ขึ้นหน้าเริ่มต้น) แล้วเข้า /home
async function playReturningIntro() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (instant || reduced) { goHome(); return } // เล่นไปแล้วในการเปิดเว็บครั้งนี้ หรือตั้งลดการเคลื่อนไหว -> เข้า /home เลย
  returning.value = true
  checking.value = false
  // รอเฟรมถัดไปให้เบราว์เซอร์จัดหน้าเสร็จก่อนค่อยวัดตำแหน่งโลโก้
  await nextTick()
  if (!logoEl.value) { goHome(); return }
  moveLogoToCenter(logoEl.value)
  phase.value = 'center'
  later(goHome, CENTER_MS)
}

onMounted(async () => {
  // เช็คล็อกอินเป็นอย่างแรก ก่อนเริ่มอนิเมชัน
  const timeout = new Promise<boolean>((resolve) => {
    timers.push(setTimeout(() => { gaveUp = true; resolve(false) }, CHECK_TIMEOUT_MS))
  })
  const loggedIn = await Promise.race([checkLoggedIn(), timeout])

  if (loggedIn) {
    await playReturningIntro()
    return
  }

  // ยังไม่ล็อกอิน/ยังไม่มีโปรไฟล์ -> โชว์หน้าเริ่มต้นและเล่นอนิเมชันตามเดิม
  checking.value = false
  if (!instant) {
    // รอเฟรมถัดไปให้เบราว์เซอร์จัดหน้าเสร็จก่อนค่อยวัดตำแหน่งโลโก้
    await nextTick()
    startIntro()
  }
})

onBeforeUnmount(() => {
  timers.forEach(clearTimeout)
})

// กด "เริ่มเลย": เครื่องนี้เคยยินยอมแล้ว (ฉบับล่าสุด) ไปต่อเลย / ยังไม่เคย -> เด้งป๊อปอัพขอความยินยอมก่อน
const showConsent = ref(false)

function next() {
  if (readConsent()) navigateTo('/onboarding/step-3')
  else showConsent.value = true
}

function acceptConsent() {
  saveConsent()
  showConsent.value = false
  navigateTo('/onboarding/step-3')
}

function goToLogin() {
  navigateTo('/onboarding/signup')
}
</script>

<style scoped>
/* เลย์เอาต์หน้านี้เขียนเป็น CSS ตรงๆ (ขนาดตามฟิกม่า เฟรม index 428 x 926) */
.index-page {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: max(100dvh, 700px); /* จอเตี้ยกว่า 700px ให้เลื่อนได้ ไม่ให้ข้อความบนทับปุ่มล่าง */
  overflow: hidden;
}

.index-main {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  padding: 124px 24px 16px; /* ตามฟิกม่า Section 7 เป๊ะ (วัดจากขอบบน): โลโก้ 212 กลางอยู่ที่ y=230 เลยเริ่มที่ y=124 -> ชื่อ y=366 -> ยินดีต้อนรับ y=435 -> ข้อความ y=481 */
}

/* ช่องวางโลโก้ (ขนาดเท่าโลโก้ จองที่ไว้ให้ แล้วเลื่อนโลโก้ด้วย transform ไปกลางจอ/กลับที่) */
.logo-slot {
  position: relative;
  z-index: 3;
  width: 212px;
  height: 212px;
  transform-origin: 50% 50%;
}

.phase-prep .logo-slot {
  opacity: 0;
}

.phase-move .logo-slot,
.phase-reveal .logo-slot {
  transition: transform 0.9s cubic-bezier(0.65, 0, 0.35, 1);
}

.is-fast .logo-slot,
.is-instant .logo-slot {
  transition: none;
}

.name-wrap {
  position: relative;
  margin-top: 10px; /* ฟิกม่า 30px (ชื่อเริ่ม y=366) ขยับขึ้นอีก 20px ตามที่ขอ ข้อความด้านล่างขยับตาม */
}

.welcome {
  position: relative;
  margin-top: 16px;
  font-size: 30px;
  font-weight: 600;
  line-height: 38px;
  letter-spacing: -0.019em;
  color: var(--color-ink);
  text-align: center;
}

.intro {
  position: relative;
  margin-top: 8px;
  font-size: 14px;
  font-weight: 500;
  line-height: 22px;
  color: var(--color-ink);
  text-align: center;
  white-space: nowrap;
}

/* ปุ่มชิดล่างตามฟิกม่า Section 7 ฉบับล่าสุด (ปุ่มเหลือ 47px จากขอบล่าง) ลิงก์ล็อกอินลอยอยู่ใต้ปุ่มในช่องว่าง 47px นั้น */
.index-bottom {
  position: relative;
  z-index: 1;
  /* ตามฟิกม่าเป๊ะ (วัดจากขอบล่าง): ปุ่ม y=820-879 เหลือ 47px จากขอบล่าง ข้อความ disclaimer y=790-808 (ห่างปุ่ม 12px)
     จอที่มีแถบ home indicator ให้เผื่อที่เพิ่มให้ลิงก์ใต้ปุ่มไม่ชนแถบ */
  padding: 0 36px max(47px, calc(env(safe-area-inset-bottom, 0px) + 40px));
}

.disclaimer {
  margin-bottom: 12px; /* ฟิกม่า: ข้อความจบที่ y=808 ปุ่มเริ่มที่ y=820 */
  font-size: 12px;
  line-height: 18px;
  color: var(--color-muted);
  text-align: center;
}

/* ห่อปุ่มไว้ เพื่อให้ลิงก์ล็อกอินลอยอยู่ใต้ปุ่มในช่องว่างด้านล่าง โดยไม่ดันปุ่มให้ขยับขึ้น (ปุ่มจะอยู่ตำแหน่งเดียวกับฟิกม่าเป๊ะ) */
.start-wrap {
  position: relative;
}

.login-link {
  position: absolute;
  top: 100%;
  right: 0;
  left: 0;
  display: block;
  margin-top: 2px;
  padding: 4px 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--color-muted);
  text-align: center;
  opacity: 0.75;
}

/* ระหว่างเช็คว่าล็อกอินไว้ไหม: ซ่อนทั้งหน้า เหลือแค่พื้นหลังไล่สี (โลโก้ ชื่อ ปุ่ม ลิงก์เข้าสู่ระบบ ตกแต่ง) */
.is-checking :deep(.backdrop-deco),
.is-checking .index-main,
.is-checking .index-bottom {
  visibility: hidden;
}

/* คนล็อกอินแล้ว (เล่นแค่โลโก้กลางจอก่อนเข้า /home): ซ่อนทุกอย่างยกเว้นโลโก้ และกดอะไรไม่ได้ */
.is-returning :deep(.backdrop-deco),
.is-returning .name-wrap,
.is-returning .welcome,
.is-returning .intro,
.is-returning .index-bottom {
  visibility: hidden;
}

/* ===== ของอื่นๆ ในหน้า: ซ่อนไว้ระหว่างโลโก้เล่นอยู่กลางจอ แล้วค่อยๆ ขึ้นมา ===== */
.phase-prep .reveal-item,
.phase-center .reveal-item,
.phase-move .reveal-item,
.phase-prep :deep(.backdrop-deco),
.phase-center :deep(.backdrop-deco),
.phase-move :deep(.backdrop-deco) {
  visibility: hidden; /* ซ่อนแล้วแตะไม่โดนด้วย */
  opacity: 0;
}

.phase-reveal:not(.is-instant) .reveal-item {
  animation: item-in 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
  animation-delay: var(--d, 0s);
}

/* ชื่อแอปเลื่อนเข้ามาจากด้านซ้าย (อยากให้มาจากขวา เปลี่ยน -48px เป็น 48px) */
.phase-reveal:not(.is-instant) .reveal-side {
  animation-name: side-in;
  animation-duration: 0.8s;
}

.phase-reveal:not(.is-instant) :deep(.backdrop-deco) {
  animation: fade-in 1s ease both;
}

.is-fast.phase-reveal .reveal-item,
.is-fast.phase-reveal :deep(.backdrop-deco) {
  animation-duration: 0.35s;
  animation-delay: 0s;
}

@keyframes item-in {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes side-in {
  from {
    opacity: 0;
    transform: translateX(-48px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .phase-reveal .reveal-item,
  .phase-reveal :deep(.backdrop-deco) {
    animation: none;
  }
}
</style>
