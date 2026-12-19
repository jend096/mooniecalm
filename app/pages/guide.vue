<script setup lang="ts">
// ===== หน้า "คู่มือบรรเทาปวด" (/guide) ตามฟิกม่า =====
// (1) เปิดหน้ามาจะมีแผ่นเด้งขึ้นจากด้านล่าง ทำต่อเนื่องในแผ่นเดียว: เลือก "ระดับปวด" ก่อน (2/5/8) -> แล้วเลือก "ตำแหน่งที่ปวด" (เลือกได้หลายจุด)
//     ขั้นระดับกด "ข้าม" ได้ (ไม่ใส่ระดับ) แต่ขั้นตำแหน่ง "ข้ามไม่ได้" ต้องเลือกอย่างน้อย 1 จุดถึงจะกดถัดไปได้
// (2) กด "ถัดไป" ที่ขั้นตำแหน่ง -> แผ่นปิด (ยังไม่บันทึกอะไรลงฐานข้อมูล) หน้าหลักโชว์คู่มือของทุกจุดที่เลือก (ถ้ายังไม่ได้เลือกจุดไหน จะไม่โชว์คู่มืออะไรเลย)
//     ความปวด (ระดับ + ทุกจุดที่เลือก) จะถูกบันทึกลง pain_logs / สรุปของวันใน daily_checkins "ตอนกดเลือกคู่มืออันแรกเท่านั้น"
//     ถ้าเข้ามาดูเฉยๆ แล้วไม่เลือกคู่มือสักอัน = ไม่บันทึกอะไรลงเช็คอินเลย
// (3) รายการคู่มืออยู่ในหน้าหลัก ในการ์ดไม่มีวิธีทำ ต้องกด "เลือกอันนี้" -> บันทึก แล้วเด้งการ์ดวิธีทำให้อ่าน
//     กด "ถัดไป" หรือพื้นที่ว่างบนการ์ด -> ขึ้นติ๊กถูก "บันทึกแล้ว" ครู่หนึ่ง แล้ว "อยู่หน้านี้ต่อ" (ไม่เด้งไปหน้าเช็คอิน) เผื่อผู้ใช้อยากเลือกคู่มืออันอื่นเพิ่ม
//     อันที่เลือกแล้วจะล่นไปอยู่ล่างสุดของรายการ และปุ่มเปลี่ยนเป็น "อ่านเพิ่มเติม" (กดแล้วเปิดการ์ดอ่านซ้ำ ไม่บันทึกซ้ำ)
// ทุกครั้งที่เข้าหน้านี้เริ่มใหม่หมด ไม่ใส่ค่าเดิมที่เคยเลือกไว้ให้ และนับเป็น "การบันทึกความปวด 1 ครั้ง" ใหม่ (บันทึกจริงเมื่อเลือกคู่มือ)
// pain_logs เก็บ "1 จุดต่อ 1 แถว" (เลือก 3 จุด = 3 แถว ระดับและเวลาเดียวกัน) มี log_date ของวันที่กด ไว้ดูย้อนหลังและใส่ในสรุปรอบเดือน
// ส่วน daily_checkins.pain_level/pain_location คือ "สรุปของวัน" คำนวณจาก pain_logs ใหม่ทุกครั้งที่บันทึก (ระดับสูงสุดของวัน + ทุกจุดที่เคยเลือก)
// ระดับปวดที่บันทึกในวันที่ยังไม่ถึงช่วงประจำเดือน ถือเป็นสัญญาณช่วงก่อนประจำเดือน (PMS) นับจาก log_date ของวันแรกที่กดปวด ไว้ใช้ในหน้าสรุป
// วันที่ข้ามระดับปวด = ไม่มีค่าระดับปวดของวันนั้น หน้าสรุปจะไม่นับวันนั้น
// ตัวคิดว่าโชว์คู่มือไหน/เรียงยังไงอยู่ใน ~/utils/guide-picker.ts (ทดสอบแยกแล้ว)
import type { GuideItem } from '~/utils/guide-picker'
import { clearPageCache, readPageCache, readProfileId, toCacheJson, writePageCache, writeProfileId } from '~/utils/page-cache'
import {
  PAIN_LEVELS,
  PAIN_LOCATIONS,
  SEVERE_PAIN_LEVEL,
  filterGuidesByLocation,
  isQuickGuide,
  painLevelLabel,
  painLocationLabel,
  splitSteps
} from '~/utils/guide-picker'

type Step = 'sheet' | 'list' // sheet = แผ่นเลือกตำแหน่ง/ระดับกำลังเปิดอยู่ / list = ปิดแผ่นแล้ว โชว์รายการคู่มือ
type SheetStep = 'level' | 'location'

const isLoading = ref(true)
const loadError = ref(false)
const profileId = ref<number | null>(null)

const step = ref<Step>('sheet')
const sheetStep = ref<SheetStep>('level') // แผ่นเริ่มที่ขั้น "ระดับปวด" ก่อน แล้วค่อยไป "ตำแหน่งที่ปวด"
const painLevel = ref<number | null>(null) // ระดับปวดที่บันทึกในรอบนี้ (2/5/8) null = ข้าม/ยังไม่เลือก
const levelChoice = ref<number | null>(null) // ระดับที่กดเลือกอยู่ (ยังไม่บันทึกจนกว่าจะกด "ถัดไป") เริ่มต้นไม่เลือกอะไร
const selectedLocations = ref<string[]>([]) // จุดที่ติ๊กไว้ในแผ่น (ยังไม่บันทึกจนกว่าจะจบขั้นระดับ)
const locations = ref<string[]>([]) // จุดที่บันทึกแล้วในรอบนี้ ([] = ไม่ได้ระบุ ดูคู่มือทั้งหมด)
const saveError = ref('')
const isSaving = ref(false)
const painSaved = ref(false) // true = ความปวดของรอบนี้ถูกบันทึกลงฐานข้อมูลแล้ว (เกิดตอนเลือกคู่มืออันแรก) กันบันทึกซ้ำเมื่อเลือกคู่มืออันถัดไป

const allGuides = ref<GuideItem[]>([])
const goalCodes = ref<string[]>([]) // เป้าหมายที่ผู้ใช้กำลังทำอยู่
const chosenGuideIds = ref<number[]>([]) // คู่มือที่เลือกไว้แล้ววันนี้ (เลือกได้หลายอัน)
const reading = ref<GuideItem | null>(null) // คู่มือที่กำลังโชว์ในการ์ดอ่านวิธีทำ (null = ไม่โชว์)
// true = เปิดอ่านซ้ำจากปุ่ม "อ่านเพิ่มเติม" (เคยบันทึกไปแล้ว) -> ปุ่มในการ์ดเขียนว่า "ปิด" และไม่ขึ้นติ๊กถูก "บันทึกแล้ว" ซ้ำ
const readingOnly = ref(false)
const showSaved = ref(false) // true = กำลังโชว์ติ๊กถูก "บันทึกแล้ว" ครู่หนึ่ง (เล่นจบแล้วปิดเอง ผู้ใช้อยู่หน้าเดิม)

// วันที่วันนี้แบบ YYYY-MM-DD ตามเวลาเครื่อง
function todayString(): string {
  const d = new Date()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

const isSevere = computed(() => painLevel.value !== null && painLevel.value >= SEVERE_PAIN_LEVEL)

// รายการที่โชว์ในขั้นที่ 3 (เรียงแล้ว)
// ยังไม่ได้เลือกตำแหน่ง = ไม่โชว์คู่มืออะไรเลย
const guides = computed(() =>
  locations.value.length ? filterGuidesByLocation(allGuides.value, locations.value, painLevel.value, goalCodes.value) : []
)

// ปวดมาก: คู่มือที่ทำได้ทันที 2 อันแรกในรายการได้ป้าย "เริ่มจากอันนี้"
const startHereIds = computed(() => {
  if (!isSevere.value) return []
  return guides.value.filter(isQuickGuide).slice(0, 2).map(g => g.id)
})

// คู่มือที่ตรงกับเป้าหมายของผู้ใช้ -> ได้ป้าย "แนะนำสำหรับคุณ" (ไม่บอกชื่อเป้าหมาย ให้ป้ายสั้น)
function isRecommended(guide: GuideItem): boolean {
  return !!guide.linked_goal_code && goalCodes.value.includes(guide.linked_goal_code)
}

// เรียงรายการที่โชว์: อันที่ยังไม่เลือกอยู่บน อันที่เลือกแล้ว "ล่นลงไปอยู่ล่างสุด" (ลำดับในกลุ่มเดิมยังเหมือนเดิม)
const orderedGuides = computed(() => [
  ...guides.value.filter(g => !chosenGuideIds.value.includes(g.id)),
  ...guides.value.filter(g => chosenGuideIds.value.includes(g.id))
])

// บันทึกความปวดของรอบนี้ลง pain_logs: 1 จุดต่อ 1 แถว (ระดับเดียวกัน เวลาเดียวกัน) แล้วสรุปค่าของวันลง daily_checkins ให้ตรงกัน สำเร็จคืน true
async function savePain(level: number | null): Promise<boolean> {
  if (profileId.value === null || selectedLocations.value.length === 0) return false
  isSaving.value = true
  saveError.value = ''
  const authed = await getAuthedSupabaseClient()

  const rows = selectedLocations.value.map(code => ({
    user_id: profileId.value,
    log_date: todayString(),
    pain_location: code,
    ...(level !== null ? { pain_level: level } : {})
  }))
  const { error } = await authed.from('pain_logs').insert(rows)
  if (error) {
    isSaving.value = false
    saveError.value = 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'
    return false
  }

  const ok = await syncDailySummary()
  isSaving.value = false
  if (!ok) saveError.value = 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'
  return ok
}

// สรุปของวัน: อ่าน pain_logs ทั้งวัน -> ระดับสูงสุด + จุดที่เคยเลือก (ไม่ซ้ำ เรียงตามเวลา) -> เขียนลง daily_checkins
// ถ้าวันนี้ไม่มีระดับเลย (ข้ามทุกครั้ง) จะไม่แตะ pain_level
async function syncDailySummary(): Promise<boolean> {
  if (profileId.value === null) return false
  const authed = await getAuthedSupabaseClient()
  const { data, error } = await authed
    .from('pain_logs')
    .select('pain_level, pain_location')
    .eq('user_id', profileId.value)
    .eq('log_date', todayString())
    .order('logged_at')
  if (error) return false

  const rows = data ?? []
  const levels = rows.map(r => r.pain_level as number | null).filter((v): v is number => v !== null)
  const places = [...new Set(rows.map(r => r.pain_location as string | null).filter((v): v is string => !!v))]

  const summary: { user_id: number, checkin_date: string, pain_level?: number, pain_location?: string[] } = {
    user_id: profileId.value,
    checkin_date: todayString(),
    pain_location: places
  }
  if (levels.length) summary.pain_level = Math.max(...levels)

  const { error: upsertError } = await authed.from('daily_checkins').upsert(summary, { onConflict: 'user_id,checkin_date' })
  clearPageCache() // เช็คอินวันนี้เปลี่ยน ที่จำไว้เป็นของเก่า
  return !upsertError
}

// ขั้นระดับ: "ถัดไป" (ต้องเลือกระดับก่อน) หรือ "ข้าม" (ไม่ใส่ระดับ) -> ไปขั้นเลือกตำแหน่งในแผ่นเดิม
function goToLocation(skip: boolean) {
  if (!skip && levelChoice.value === null) return
  if (skip) levelChoice.value = null
  saveError.value = ''
  setZoom(ZOOM_MIN) // เข้าขั้นตำแหน่ง เริ่มที่ขนาดปกติเสมอ
  sheetStep.value = 'location'
}

// ขั้นตำแหน่ง: ติ๊ก/เอาออก (เลือกได้กี่จุดก็ได้)
function toggleLocation(code: string) {
  selectedLocations.value = selectedLocations.value.includes(code)
    ? selectedLocations.value.filter(c => c !== code)
    : [...selectedLocations.value, code]
}

// จุดปวดบนรูปตัวคนในแผ่นเลือกตำแหน่ง (ตามฟิกม่า guide new) กดจุดแล้วเท่ากับติ๊กแถวของตำแหน่งนั้น
// left/top = ตำแหน่งมุมซ้ายบนของรูปจุด (56x56) ในกล่องรูปตัวคนกว้าง 380 สูง 370 / ต้นขามี 2 จุด (ซ้าย-ขวา) แต่เป็นตำแหน่งเดียวกัน
// "ไม่ระบุจุดปวด" ไม่มีจุดบนรูป ถ้าเลือกจะทำให้ตัวคนสีเข้มขึ้นแทน
const BODY_DOTS = [
  { key: 'abdomen', code: 'lower_abdomen', label: 'ท้องน้อย', left: 159, top: 206 },
  { key: 'back', code: 'lower_back', label: 'หลังส่วนล่าง', left: 159, top: 178 },
  { key: 'thigh-right', code: 'thigh', label: 'ต้นขา', left: 181, top: 246 },
  { key: 'thigh-left', code: 'thigh', label: 'ต้นขา', left: 139, top: 246 }
]

// ---------- ซูมรูปตัวคน (ในแผ่นเลือกตำแหน่ง) ----------
// ซูมได้ 3 วิธี: เอานิ้วถ่างสองนิ้ว / เลื่อนเส้นด้านขวาของรูปขึ้น(ซูมเข้า)-ลง(ซูมออก) / กด Ctrl ค้างแล้วเลื่อนล้อเมาส์ (หรือถ่างสองนิ้วบนทัชแพด)
// ซูมแล้วลากนิ้วเดียวเพื่อเลื่อนดูส่วนอื่นได้ (ยังไม่ซูม = ลากขึ้นลงเลื่อนแผ่นตามปกติ) จุดปวดและป้ายซูมไปพร้อมรูป
// เลื่อนรูปได้แค่พอเห็นตัวคน: กรอบที่มองอยู่ห้ามหลุดออกนอกกรอบตัวคนจนเห็นขอบขาวว่างๆ (ดู panLimit)
const ZOOM_MIN = 1
const ZOOM_MAX = 3
const FIGURE_W = 380 // กว้าง/สูงของกล่องรูป (ตรงกับ w-[380px] h-[370px] ในเทมเพลต)
const FIGURE_H = 370
// กรอบของตัวคนในกล่องรูป (พิกัดเดียวกับจุดปวด): ซ้าย-ขวา 125..248 / บนสุดที่หัว 8 ลงถึง 300 (ก่อนปลายขาที่เริ่มจางเป็นสีขาว)
const BODY_BOX = { minX: 125, maxX: 248, minY: 8, maxY: 300 }
const SLIDER_H = 200 // ความสูงเส้นเลื่อนซูม (px)
const DRAG_START_PX = 6 // ลากเกินกี่พิกเซลถึงนับว่า "ลาก" (ไม่ใช่แค่กดจุด)

const zoom = ref(ZOOM_MIN)
const panX = ref(0)
const panY = ref(0)
const figureStyle = computed(() => ({
  transform: `translate(${panX.value}px, ${panY.value}px) scale(${zoom.value})`
}))

// นิ้วที่แตะรูปอยู่ตอนนี้ (เก็บตำแหน่งล่าสุด + ระยะที่ขยับรวม)
const figurePointers = new Map<number, { x: number, y: number, travel: number }>()
let pinchStartDist = 0
let pinchStartZoom = ZOOM_MIN
let figureDragged = false // เพิ่งลาก/ถ่างนิ้วมา -> ปล่อยแล้วไม่นับเป็นการกดจุด

// ช่วงที่เลื่อนรูปได้ในแกนหนึ่ง (คืน [ต่ำสุด, สูงสุด] ของ pan)
// - กรอบที่มองอยู่ (กล่อง/ซูม) เล็กกว่าตัวคน -> ต้องอยู่ในกรอบตัวคนเสมอ (ไม่เห็นขอบขาวนอกตัวคน)
// - กรอบกว้างกว่าตัวคน (ซูมน้อย) -> ตัวคนต้องอยู่กลางกรอบ ไม่เลื่อนไปชิดขอบจนมีขอบขาวข้างเดียว
//   (ตอนเริ่มซูมยังขยับได้นิดหน่อย แล้วค่อยๆ ล็อกให้อยู่กลางเมื่อซูมเกิน 1.4 เท่า จะได้ไม่กระตุก)
function panLimit(size: number, min: number, max: number, z: number): [number, number] {
  const view = size / z
  let centerLo: number
  let centerHi: number
  if (view >= max - min) {
    const mid = (min + max) / 2
    const slack = ((view - (max - min)) / 2) * Math.max(0, 1 - (z - 1) / 0.4)
    centerLo = mid - slack
    centerHi = mid + slack
  } else {
    centerLo = min + view / 2
    centerHi = max - view / 2
  }
  // pan = (กลางกล่อง - จุดกลางที่มองอยู่) * ซูม  (จุดกลางมากขึ้น = pan น้อยลง)
  return [(size / 2 - centerHi) * z, (size / 2 - centerLo) * z]
}

function clampPan() {
  const [loX, hiX] = panLimit(FIGURE_W, BODY_BOX.minX, BODY_BOX.maxX, zoom.value)
  const [loY, hiY] = panLimit(FIGURE_H, BODY_BOX.minY, BODY_BOX.maxY, zoom.value)
  panX.value = Math.min(hiX, Math.max(loX, panX.value))
  panY.value = Math.min(hiY, Math.max(loY, panY.value))
}

function setZoom(value: number) {
  const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value))
  zoom.value = next < 1.02 ? ZOOM_MIN : Math.round(next * 100) / 100
  if (zoom.value === ZOOM_MIN) {
    panX.value = 0
    panY.value = 0
  } else {
    clampPan()
  }
}

function pointerDistance(): number {
  const [a, b] = [...figurePointers.values()]
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
}

function onFigureDown(e: PointerEvent) {
  if (figurePointers.size === 0) figureDragged = false
  figurePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, travel: 0 })
  if (figurePointers.size === 2) {
    pinchStartDist = pointerDistance()
    pinchStartZoom = zoom.value
    figureDragged = true
  }
}

function onFigureMove(e: PointerEvent) {
  const p = figurePointers.get(e.pointerId)
  if (!p) return
  const dx = e.clientX - p.x
  const dy = e.clientY - p.y
  p.x = e.clientX
  p.y = e.clientY

  // สองนิ้ว: ถ่าง/หุบ = ซูม
  if (figurePointers.size === 2) {
    if (pinchStartDist > 0) setZoom(pinchStartZoom * (pointerDistance() / pinchStartDist))
    return
  }

  // นิ้วเดียวตอนซูมอยู่: ลากเลื่อนรูป (ลากไกลพอถึงเริ่มเลื่อน และจับนิ้วไว้ไม่ให้หลุด)
  if (zoom.value <= ZOOM_MIN) return
  p.travel += Math.hypot(dx, dy)
  if (p.travel < DRAG_START_PX) return
  if (!figureDragged) {
    figureDragged = true
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  panX.value += dx
  panY.value += dy
  clampPan()
}

function onFigureUp(e: PointerEvent) {
  figurePointers.delete(e.pointerId)
  if (figurePointers.size < 2) pinchStartDist = 0
}

// เพิ่งลาก/ถ่างนิ้วมา ห้ามให้การปล่อยนิ้วไปกดโดนจุดปวด/ป้ายเข้า
function onFigureClickCapture(e: MouseEvent) {
  if (!figureDragged) return
  e.stopPropagation()
  e.preventDefault()
  figureDragged = false
}

// Ctrl + ล้อเมาส์ (ถ่างสองนิ้วบนทัชแพดก็มาเป็นแบบนี้) = ซูม ล้อเมาส์เฉยๆ ปล่อยให้เลื่อนแผ่นตามปกติ
function onFigureWheel(e: WheelEvent) {
  if (!e.ctrlKey) return
  e.preventDefault()
  setZoom(zoom.value - e.deltaY * 0.01)
}

// เส้นเลื่อนซูมด้านขวาของรูป: บนสุด = ซูมเข้าสุด / ล่างสุด = ไม่ซูม
const sliderRef = ref<HTMLElement | null>(null)
const sliderThumbTop = computed(() => (1 - (zoom.value - ZOOM_MIN) / (ZOOM_MAX - ZOOM_MIN)) * SLIDER_H)

function zoomFromSlider(clientY: number) {
  const box = sliderRef.value?.getBoundingClientRect()
  if (!box) return
  const ratio = Math.min(1, Math.max(0, 1 - (clientY - box.top) / box.height))
  setZoom(ZOOM_MIN + ratio * (ZOOM_MAX - ZOOM_MIN))
}
function onSliderDown(e: PointerEvent) {
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  zoomFromSlider(e.clientY)
}
function onSliderMove(e: PointerEvent) {
  if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) zoomFromSlider(e.clientY)
}
// ใช้คีย์บอร์ดได้ด้วย: ลูกศรขึ้น/ลง
function onSliderKey(e: KeyboardEvent) {
  if (e.key === 'ArrowUp' || e.key === 'ArrowRight') setZoom(zoom.value + 0.25)
  else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') setZoom(zoom.value - 0.25)
  else return
  e.preventDefault()
}

// ขั้นตำแหน่ง: "ถัดไป" (ต้องเลือกอย่างน้อย 1 จุด) -> จำระดับ+ตำแหน่งไว้ แล้วปิดแผ่นไปดูรายการคู่มือ
// ตรงนี้ "ยังไม่บันทึก" ลงฐานข้อมูล จะบันทึกตอนผู้ใช้กดเลือกคู่มือจริง ๆ (ดู chooseGuide)
function finishSheet() {
  if (selectedLocations.value.length === 0) return
  painLevel.value = levelChoice.value
  locations.value = [...selectedLocations.value]
  painSaved.value = false
  saveError.value = ''
  step.value = 'list'
}

// เปิดแผ่นใหม่เพื่อเลือกความปวดอีกครั้ง (ถ้ารอบก่อนบันทึกไปแล้วก็คงไว้ ไม่แก้ของเดิม / ถ้ายังไม่ได้เลือกคู่มือ รอบก่อนก็ไม่ถูกบันทึกเลย)
function reopenSheet() {
  painSaved.value = false
  selectedLocations.value = []
  levelChoice.value = null
  saveError.value = ''
  sheetStep.value = 'level'
  step.value = 'sheet'
}

// กด "เลือกอันนี้": เก็บ 1 แถวใน guide_logs (เลือกได้หลายอันต่อวัน) แล้วเด้งการ์ดวิธีทำ
// ถ้าเคยเลือกอันนี้แล้ว (ปุ่มเขียนว่า "เลือกแล้ว") กดอีกทีแค่เปิดการ์ดอ่านซ้ำ ไม่บันทึกซ้ำ
// "ทำแล้ว" และ "รู้สึกยังไง" จะมาอัปเดตแถวเดียวกันนี้ทีหลังที่หน้าเช็คอิน
async function chooseGuide(guide: GuideItem) {
  if (isSaving.value) return
  if (chosenGuideIds.value.includes(guide.id)) {
    readingOnly.value = true
    reading.value = guide
    return
  }
  if (profileId.value === null) return

  // เลือกคู่มืออันแรกของรอบนี้: บันทึกความปวด (ระดับ + ทุกจุดที่เลือก) ลงเช็คอินก่อน แล้วค่อยบันทึกคู่มือ
  // บันทึกไม่สำเร็จก็หยุดตรงนี้ ไม่บันทึกคู่มือต่อ (กดซ้ำได้)
  if (!painSaved.value && locations.value.length) {
    selectedLocations.value = [...locations.value]
    if (!(await savePain(painLevel.value))) return
    painSaved.value = true
  }

  isSaving.value = true
  saveError.value = ''
  const authed = await getAuthedSupabaseClient()
  const { error } = await authed.from('guide_logs').upsert({
    user_id: profileId.value,
    guide_id: guide.id,
    log_date: todayString()
  }, { onConflict: 'user_id,guide_id,log_date', ignoreDuplicates: true })
  isSaving.value = false
  if (error) {
    saveError.value = 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'
    return
  }
  chosenGuideIds.value = [...chosenGuideIds.value, guide.id]
  readingOnly.value = false
  reading.value = guide
}

// ปิดการ์ดอ่านวิธีทำ (กดบันทึกหรือพื้นที่ว่าง) -> โชว์ติ๊กถูกให้รู้ว่าบันทึกแล้ว (SavedOverlay) แล้วอยู่หน้าเดิมต่อ ไม่ไปหน้าเช็คอิน
function closeReading() {
  reading.value = null
  // เปิดอ่านซ้ำ = ไม่ได้บันทึกอะไรใหม่ จึงไม่ขึ้นติ๊กถูก "บันทึกแล้ว"
  if (!readingOnly.value) showSaved.value = true
}

function goBack() {
  navigateTo('/home')
}

// ข้อมูลที่หน้านี้ใช้ รวมเป็นก้อนเดียวเพื่อจำไว้ใน page-cache (กลับมาเร็วภายใน 50 วิ = โชว์ทันที แล้วแอบดึงของใหม่ตามหลัง)
interface GuideSnapshot {
  profileId: number
  guides: GuideItem[]
  goalCodes: string[]
  chosenGuideIds: number[]
}

function applySnapshot(snap: GuideSnapshot) {
  profileId.value = snap.profileId
  allGuides.value = snap.guides
  goalCodes.value = snap.goalCodes
  // ระดับปวด/จุดที่ปวดไม่ดึงของเดิมมาใส่ (เริ่มใหม่ทุกครั้ง) ดึงแค่ว่าวันนี้เลือกคู่มืออันไหนไปแล้ว
  chosenGuideIds.value = snap.chosenGuideIds
}

onMounted(async () => {
  const supabase = useSupabaseClient()
  const { data: sessionData } = await supabase.auth.getSession()
  if (!sessionData.session) {
    navigateTo('/onboarding/signup')
    return
  }
  const authUserId = sessionData.session.user.id

  // เพิ่งเข้าหน้านี้มาไม่นาน -> โชว์ข้อมูลที่จำไว้ทันที (ไม่ขึ้นหน้าโหลด) แล้วดึงของใหม่เงียบๆ ต่อด้านล่าง
  const cached = readPageCache<GuideSnapshot>(authUserId, 'guide')
  const cachedJson = cached ? toCacheJson(cached) : ''
  if (cached) {
    applySnapshot(cached)
    isLoading.value = false
  }

  const authed = await getAuthedSupabaseClient()

  // รายการที่ไม่ขึ้นกับผู้ใช้ เริ่มดึงไปก่อนเลย ระหว่างที่หาเลขโปรไฟล์ (ไม่ต้องรอต่อคิว)
  const guidesReq = authed.from('pain_relief_guides').select('id, guide_code, category, title, short_description, steps, linked_goal_code, body_area').order('id')
  const goalTypesReq = authed.from('goal_types').select('id, goal_code, title')

  // เลขโปรไฟล์: เคยถามมาจากหน้าอื่นแล้วก็ใช้เลย ไม่ต้องถามฐานข้อมูลซ้ำ
  let myProfileId = readProfileId(authUserId)
  if (myProfileId === null) {
    const { data: profile, error: profileError } = await authed
      .from('user_profiles')
      .select('id')
      .eq('auth_user_id', authUserId)
      .maybeSingle()
    if (profileError || !profile) {
      if (!cached) loadError.value = true
      isLoading.value = false
      return
    }
    myProfileId = profile.id as number
    writeProfileId(authUserId, myProfileId)
  }

  const [guidesRes, goalTypesRes, userGoalsRes, chosenRes] = await Promise.all([
    guidesReq,
    goalTypesReq,
    authed.from('user_goals').select('goal_type_id').eq('user_id', myProfileId).eq('is_active', true),
    authed.from('guide_logs').select('guide_id').eq('user_id', myProfileId).eq('log_date', todayString())
  ])
  if (guidesRes.error) {
    if (!cached) loadError.value = true
    isLoading.value = false
    return
  }

  // ดึงบางอย่างไม่สำเร็จ (เช่นเน็ตหลุด): ถ้ามีของที่จำไว้โชว์อยู่ก็คงไว้ ไม่เอาข้อมูลโหว่ไปทับ
  const hasQueryError = [goalTypesRes, userGoalsRes, chosenRes].some(r => r.error)
  if (hasQueryError && cached) return

  const typeById = new Map((goalTypesRes.data ?? []).map(g => [g.id, g]))
  const activeTypes = (userGoalsRes.data ?? [])
    .map(g => typeById.get(g.goal_type_id))
    .filter((g): g is NonNullable<typeof g> => !!g)

  const fresh: GuideSnapshot = {
    profileId: myProfileId,
    guides: (guidesRes.data ?? []) as GuideItem[],
    goalCodes: activeTypes.map(g => g.goal_code as string),
    chosenGuideIds: (chosenRes.data ?? []).map(r => r.guide_id as number)
  }
  if (!hasQueryError) writePageCache(authUserId, 'guide', fresh)

  // ข้อมูลใหม่เหมือนที่โชว์อยู่แล้ว = ไม่ต้องวาดซ้ำ
  if (toCacheJson(fresh) !== cachedJson) applySnapshot(fresh)
  isLoading.value = false
})
</script>

<template>
  <div class="relative flex min-h-dvh flex-col bg-gradient-to-b from-moon-bg to-moon-bg-end px-6 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-16 text-moon-ink">
    <!-- ปุ่มย้อนกลับ -->
    <button
      type="button"
      class="absolute left-6 top-6 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-moon-gray shadow-[0_4px_6px_rgba(0,0,0,0.12)] transition active:scale-95"
      aria-label="ย้อนกลับ"
      @click="goBack"
    >
      <FaIcon name="chevron-left" class="h-[14px] w-2" />
    </button>

    <h1 class="text-center text-2xl font-semibold">คู่มือบรรเทาปวด</h1>

    <LoadingOverlay v-if="isLoading" />

    <div v-else-if="loadError" class="mt-20 text-center">
      <p class="text-sm text-moon-muted">
        โหลดข้อมูลไม่สำเร็จ
      </p>
      <button type="button" class="mt-4 rounded-full bg-moon-ink px-6 py-2 text-sm font-medium text-moon-on-ink" @click="navigateTo('/home')">
        กลับหน้าหลัก
      </button>
    </div>

    <template v-else>
      <!-- สรุปที่บันทึกไว้รอบนี้ (ตำแหน่ง + ระดับ) เป็นการ์ดมีกรอบ หน้าตาเหมือนการ์ด "อาหารที่แพ้" ในหน้า snack
           ไม่ใช้ปุ่มทรงแคปซูลแล้ว เพราะดูเหมือนปุ่มกดได้ ทั้งที่กดไม่ได้ / ปุ่มข้างขวาเปลี่ยนเป็น "เลือกใหม่" หรือ "เลือกตำแหน่ง" ถ้ายังไม่ได้เลือก -->
      <div class="mt-[25px] rounded-2xl border border-moon-pink-soft bg-moon-card py-[11px] pl-5 pr-[10px] shadow-[0_1px_2px_rgba(0,0,0,0.1)]">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="text-xs leading-[18px] text-moon-muted">
              ตำแหน่งที่ปวด
            </p>
            <p class="mt-1 text-sm font-medium leading-[21px]">
              {{ locations.length ? locations.map(painLocationLabel).join(', ') : 'ยังไม่ได้เลือก' }}
            </p>
            <template v-if="locations.length && painLevel !== null">
              <p class="mt-2 text-xs leading-[18px] text-moon-muted">
                ระดับปวด
              </p>
              <p class="mt-1 text-sm font-medium leading-[21px]">
                {{ painLevelLabel(painLevel) }}
              </p>
            </template>
          </div>
          <button
            type="button"
            class="shrink-0 rounded-full border border-moon-coral bg-moon-pink px-4 py-[6px] text-xs font-medium leading-[18px] text-moon-ink shadow-sm transition active:scale-95"
            @click="reopenSheet"
          >
            {{ locations.length ? 'เลือกใหม่' : 'เลือกตำแหน่ง' }}
          </button>
        </div>
      </div>
      <p v-if="saveError && step === 'list'" class="mt-3 text-center text-xs text-moon-coral">
        {{ saveError }}
      </p>

      <hr class="mt-[33px] border-t border-moon-muted/30">

      <!-- รายการคู่มือ: ในการ์ดไม่มีวิธีทำ ต้องกด "เลือกอันนี้" -> บันทึก แล้วเด้งการ์ดวิธีทำให้อ่าน -->
      <p
        v-if="isSevere && locations.length"
        class="mt-[25px] rounded-2xl bg-moon-coral/10 p-4 text-xs leading-relaxed text-moon-ink/80"
      >
        วันนี้ปวดมาก เราเรียงวิธีที่ทำได้ทันทีไว้ด้านบน ถ้าปวดจนทนไม่ไหว หรือปวดผิดจากที่เคยเป็น ควรปรึกษาแพทย์
      </p>

      <div class="mt-[25px] flex flex-col gap-[10px]">
        <div
          v-for="guide in orderedGuides"
          :key="guide.id"
          class="relative flex items-center gap-4 rounded-2xl bg-moon-card py-5 pl-8 pr-5 shadow-[0_1px_2px_rgba(0,0,0,0.1)]"
        >
          <!-- แถบสีด้านซ้ายของการ์ด -->
          <span class="absolute bottom-4 left-2 top-4 w-1 rounded-sm bg-moon-yellow" />
          <div class="flex min-w-0 flex-1 flex-col">
            <div v-if="startHereIds.includes(guide.id) || isRecommended(guide)" class="mb-1 flex flex-wrap gap-1">
              <span
                v-if="startHereIds.includes(guide.id)"
                class="rounded-full bg-moon-pink-soft px-2 py-[2px] text-xxs font-medium"
              >
                เริ่มจากอันนี้
              </span>
              <RecommendBadge v-if="isRecommended(guide)" />
            </div>
            <h3 class="text-base font-semibold leading-6">
              {{ guide.title }}
            </h3>
            <p v-if="guide.short_description" class="line-clamp-2 text-sm leading-[21px] text-moon-muted">
              {{ guide.short_description }}
            </p>
          </div>

          <button
            type="button"
            :disabled="isSaving"
            class="shrink-0 rounded-full px-5 py-2 text-sm font-medium leading-[21px] transition active:scale-95"
            :class="chosenGuideIds.includes(guide.id) ? 'border border-moon-ink bg-moon-card text-moon-ink' : 'bg-moon-ink text-moon-on-ink'"
            @click="chooseGuide(guide)"
          >
            {{ chosenGuideIds.includes(guide.id) ? 'อ่านเพิ่มเติม' : 'เลือกอันนี้' }}
          </button>
        </div>

        <p v-if="locations.length && !guides.length" class="text-center text-sm text-moon-muted">
          ยังไม่มีคู่มือสำหรับจุดนี้
        </p>
      </div>

      <p class="mt-8 text-center text-xs leading-relaxed text-moon-muted">
        คำแนะนำทั่วไปเพื่อบรรเทาอาการเบื้องต้น ผลของแต่ละคนไม่เหมือนกัน
        ไม่ใช่การวินิจฉัยหรือแทนคำแนะนำของแพทย์
      </p>
    </template>

    <!-- แผ่นเลือกตำแหน่ง -> ระดับปวด: เด้งขึ้นจากด้านล่างตอนเข้าหน้านี้ ทำต่อเนื่องในแผ่นเดียว (แถบเมนูล่างอยู่เหนือแผ่นนี้ตามฟิกม่า) -->
    <Transition name="sheet">
      <div v-if="step === 'sheet' && !isLoading && !loadError" class="fixed inset-0 z-20 flex items-end bg-moon-ink/30">
        <div class="sheet-panel max-h-[92vh] w-full overflow-y-auto rounded-t-[24px] bg-moon-card px-6 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-3">
          <div class="mx-auto h-1 w-10 rounded-sm bg-moon-handle" />

          <!-- ขั้นที่ 1: ระดับปวด -->
          <template v-if="sheetStep === 'level'">
            <h2 class="mt-7 text-xl font-semibold leading-7">ระดับปวด</h2>
            <p class="mt-[19px] text-sm text-moon-ink/50">
              ตอนนี้ปวดระดับไหน (ไม่อยากระบุกด "ข้าม" ได้)
            </p>

            <div class="mt-[19px] flex flex-col gap-3">
              <button
                v-for="level in PAIN_LEVELS"
                :key="level.value"
                type="button"
                class="flex items-center justify-between gap-3 rounded-2xl border bg-moon-card px-5 py-[11px] text-left transition active:scale-[0.98]"
                :class="levelChoice === level.value ? 'border-moon-period' : 'border-moon-pink-soft'"
                @click="levelChoice = level.value"
              >
                <span class="flex flex-col gap-1">
                  <span class="text-base font-semibold leading-6">{{ level.description }}</span>
                  <span class="text-xs leading-[18px] text-moon-muted">{{ level.title }}</span>
                </span>
                <span
                  class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2"
                  :class="levelChoice === level.value ? 'border-moon-period bg-moon-period' : 'border-moon-pink-soft bg-moon-card'"
                >
                  <FaIcon v-if="levelChoice === level.value" name="check" class="h-3 w-3 text-moon-on-ink" />
                </span>
              </button>
            </div>

            <div class="mt-[32px] flex gap-3">
              <button
                type="button"
                class="flex h-[59px] flex-1 items-center justify-center rounded-3xl border-2 border-moon-pink bg-moon-card text-lg font-semibold transition active:scale-95"
                @click="goToLocation(true)"
              >
                ข้าม
              </button>
              <button
                type="button"
                :disabled="levelChoice === null"
                class="btn-primary flex-1"
                @click="goToLocation(false)"
              >
                ถัดไป
              </button>
            </div>
          </template>

          <!-- ขั้นที่ 2: ตำแหน่งที่ปวด (เลือกได้หลายจุด ข้ามไม่ได้) ตามฟิกม่า guide new: ตัวคน + จุดปวด + แถวตำแหน่ง 2x2 -->
          <template v-else>
            <div class="mt-6 flex items-center gap-3">
              <button
                type="button"
                class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-moon-gray transition active:scale-95"
                aria-label="กลับไปเลือกระดับปวด"
                @click="sheetStep = 'level'"
              >
                <FaIcon name="chevron-left" class="h-3 w-[7px] text-moon-ink" />
              </button>
              <h2 class="text-xl font-semibold">ตำแหน่งที่ปวด</h2>
            </div>
            <p class="ml-11 mt-[13px] text-sm leading-[18px] text-moon-ink/50">
              เลือกได้หลายจุด
            </p>

            <!-- ตัวคน + จุดปวด: กล่องกว้าง 380 วางกลางแผ่น (พิกัดจุดคิดจากกล่องนี้) -->
            <div
              class="relative h-[370px] w-full select-none overflow-hidden"
              :style="{ touchAction: zoom > 1 ? 'none' : 'pan-y' }"
              @pointerdown="onFigureDown"
              @pointermove="onFigureMove"
              @pointerup="onFigureUp"
              @pointercancel="onFigureUp"
              @click.capture="onFigureClickCapture"
              @wheel="onFigureWheel"
            >
              <!-- ชั้นที่ซูม/เลื่อน (รูป จุด เส้นชี้ ป้ายอยู่ในชั้นนี้ทั้งหมด ซูมไปพร้อมกัน) -->
              <div class="absolute inset-0 origin-center" :style="figureStyle">
              <div class="absolute left-1/2 top-0 h-full w-[380px] -translate-x-1/2">
                <img
                  src="/guide/body-silhouette.svg"
                  alt=""
                  width="188"
                  height="463"
                  class="pointer-events-none absolute left-[106px] top-[-93px] h-[463px] w-[188px] max-w-none transition"
                  :class="selectedLocations.includes('whole_body') ? 'saturate-[1.8]' : ''"
                >

                <!-- เส้นประชี้จากจุดหลังส่วนล่างไปป้าย "ด้านหลัง" (จุดนี้อยู่ด้านหลังของร่างกาย) -->
                <img
                  src="/guide/leader-back.svg"
                  alt=""
                  width="86"
                  height="2"
                  class="pointer-events-none absolute left-[194px] top-[204.5px] h-[2px] w-[86px] max-w-none"
                >
                <button
                  type="button"
                  class="absolute left-[282px] top-[192px] flex h-[27px] w-[61px] items-center justify-center whitespace-nowrap rounded-full border border-moon-coral bg-moon-pink text-xs font-medium leading-[18px] shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition active:scale-95"
                  aria-label="หลังส่วนล่าง (ด้านหลัง)"
                  @click="toggleLocation('lower_back')"
                >
                  ด้านหลัง
                </button>

                <!-- จุดปวด: กดได้ (ปุ่มกดเล็ก 28px อยู่กลางจุด ไม่ให้จุดที่ซ้อนกันบังกัน) / จุดที่เลือกแล้วเป็นวงมีรัศมี -->
                <button
                  v-for="dot in BODY_DOTS"
                  :key="dot.key"
                  type="button"
                  class="absolute h-7 w-7"
                  :style="{ left: `${dot.left + 14}px`, top: `${dot.top + 14}px` }"
                  :aria-label="dot.label"
                  :aria-pressed="selectedLocations.includes(dot.code)"
                  @click="toggleLocation(dot.code)"
                >
                  <img
                    :src="selectedLocations.includes(dot.code) ? '/guide/dot-on.svg' : '/guide/dot-off.svg'"
                    alt=""
                    width="56"
                    height="56"
                    class="pointer-events-none absolute -left-[14px] -top-[14px] h-14 w-14 max-w-none"
                  >
                </button>
              </div>
              </div>

              <!-- เส้นเลื่อนซูม (ด้านขวาของรูป): เลื่อนขึ้น = ซูมเข้า / เลื่อนลง = ซูมออก -->
              <div
                ref="sliderRef"
                class="absolute right-0 top-[85px] z-10 w-8 cursor-pointer touch-none"
                :style="{ height: `${SLIDER_H}px` }"
                role="slider"
                tabindex="0"
                aria-label="ซูมรูป"
                aria-orientation="vertical"
                :aria-valuemin="ZOOM_MIN"
                :aria-valuemax="ZOOM_MAX"
                :aria-valuenow="zoom"
                @pointerdown.stop="onSliderDown"
                @pointermove="onSliderMove"
                @keydown="onSliderKey"
              >
                <span class="absolute left-1/2 top-0 h-full w-1 -translate-x-1/2 rounded-full bg-moon-pink-soft" />
                <span
                  class="absolute left-1/2 w-1 -translate-x-1/2 rounded-full bg-moon-period"
                  :style="{ top: `${sliderThumbTop}px`, height: `${SLIDER_H - sliderThumbTop}px` }"
                />
                <span
                  class="absolute left-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-moon-period bg-moon-card shadow-[0_1px_3px_rgba(0,0,0,0.15)]"
                  :style="{ top: `${sliderThumbTop}px` }"
                />
              </div>
            </div>

            <!-- แถวตำแหน่ง 2x2 -->
            <div class="mt-[9px] grid grid-cols-2 gap-x-[18px] gap-y-[27px]">
              <button
                v-for="loc in PAIN_LOCATIONS"
                :key="loc.code"
                type="button"
                class="flex h-14 items-center justify-between gap-2 rounded-2xl border bg-moon-card px-5 text-left transition active:scale-[0.98]"
                :class="selectedLocations.includes(loc.code) ? 'border-moon-period' : 'border-moon-pink-soft'"
                @click="toggleLocation(loc.code)"
              >
                <span class="text-base font-medium">{{ loc.label }}</span>
                <span
                  class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2"
                  :class="selectedLocations.includes(loc.code) ? 'border-moon-period bg-moon-period' : 'border-moon-pink-soft bg-moon-card'"
                >
                  <FaIcon v-if="selectedLocations.includes(loc.code)" name="check" class="h-3.5 w-3.5 text-moon-on-ink" />
                </span>
              </button>
            </div>

            <button
              type="button"
              :disabled="isSaving || selectedLocations.length === 0"
              class="btn-primary mt-[27px] w-full"
              @click="finishSheet"
            >
              ถัดไป
            </button>
          </template>

          <p v-if="saveError" class="mt-3 text-center text-xs text-moon-coral">
            {{ saveError }}
          </p>
        </div>
      </div>
    </Transition>

    <!-- การ์ดวิธีทำ: กด "บันทึก" หรือพื้นที่ว่าง -> ขึ้นติ๊กถูก "บันทึกแล้ว" แล้วอยู่หน้าเดิม (ชื่อปุ่มแก้ที่ button-label ด้านล่าง) -->
    <GuideDetailDialog
      v-if="reading"
      :title="reading.title"
      :short-description="reading.short_description"
      :steps="splitSteps(reading.steps)"
      :recommended="isRecommended(reading)"
      :guide-code="reading.guide_code"
      :button-label="readingOnly ? 'ปิด' : 'บันทึก'"
      @close="closeReading"
    />

    <!-- กด "บันทึก" แล้วขึ้นติ๊กถูก "บันทึกแล้ว" ครู่หนึ่ง จากนั้นปิดเอง ผู้ใช้ยังอยู่หน้าคู่มือเดิม (อยากไปเช็คอินใช้เมนูล่าง) -->
    <SavedOverlay v-if="showSaved" @done="showSaved = false" />

    <BottomNav active="none" />

    <!-- กำลังบันทึกตำแหน่งที่ปวด -> กระต่ายรอโหลดเต็มจอ -->
    <LoadingOverlay v-if="isSaving" text="กำลังบันทึก..." />
  </div>
</template>

<style scoped>
/* แผ่นเด้งขึ้นจากด้านล่าง + พื้นมืดค่อยๆ ขึ้น (ปิดก็เลื่อนลงกลับ) */
.sheet-enter-active,
.sheet-leave-active {
  transition: background-color 0.3s ease;
}

.sheet-enter-from,
.sheet-leave-to {
  background-color: transparent;
}

.sheet-enter-active .sheet-panel,
.sheet-leave-active .sheet-panel {
  transition: transform 0.3s ease-out;
}

.sheet-enter-from .sheet-panel,
.sheet-leave-to .sheet-panel {
  transform: translateY(100%);
}

@media (prefers-reduced-motion: reduce) {
  .sheet-enter-active .sheet-panel,
  .sheet-leave-active .sheet-panel {
    transition: none;
  }
}
</style>
