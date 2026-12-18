// ===== ตรรกะแจ้งเตือนในแอป (app/utils/notification-rules.ts) =====
// ไม่มีหน้าจอในไฟล์นี้: มีแค่ "ดึงข้อความจากตาราง notification_types" และ "ตรวจเงื่อนไขว่าตอนนี้ควรมีแจ้งเตือนอะไรบ้าง"
// ข้อความทั้งหมดมาจากฐานข้อมูล โค้ดกำหนดแค่เงื่อนไขเด้ง (ท่าทางของปุ่มอยู่ใน home.vue)
// ทุกการเรียกฐานข้อมูลครอบ try/catch: ถ้าอ่านไม่ได้ให้เงียบๆ ข้าม ห้ามทำให้หน้า home พัง
import type { SupabaseClient } from '@supabase/supabase-js'
import { getLocalDateString } from '~/utils/date-helpers'
import { isCycleFinished } from '~/utils/goal-claim'
import { predictNextPeriod } from '~/utils/period-prediction'
import type { PeriodRow } from '~/utils/period-prediction'

// แถวจากตาราง notification_types
export interface NotificationType {
  id: number
  notif_code: string
  category: string | null
  title: string | null
  message_template: string | null
  trigger_description: string | null
  links_to_screen: string | null
  category_label: string | null
  primary_label: string | null
  secondary_label: string | null
  note_text: string | null
  // เวลาเริ่ม/หยุดส่งเป็นชั่วโมงทศนิยม เช่น 20 = 20:00, 21.5 = 21:30 (Supabase ส่ง numeric กลับมาเป็นข้อความ เช่น "20.00" จึงรับได้ทั้ง number และ string)
  send_from_hour: number | string | null
  send_until_hour: number | string | null
}

// "ผู้สมัครแจ้งเตือน" = ตรวจแล้วว่าตอนนี้เข้าเงื่อนไข
export interface NotificationCandidate {
  code: string // = notif_code
  dedupeKey: string // กันเกิดซ้ำ (unique ที่ user_id + dedupe_key)
  vars: Record<string, string | number> // ค่าที่แทนตัวแทนในข้อความ เช่น { months: 1, days: 30 }
  refId?: number // id แถวต้นทางที่ปุ่มต้องใช้ (เช่น id ของ guide_logs)
  title?: string // ใส่เมื่อต้องการใช้ข้อความของตัวเองแทนข้อความจากฐานข้อมูล (ใช้กับป๊อปอัพประจำเดือนเดิม)
  message?: string
}

// ลำดับความสำคัญของป๊อปอัพ (ตัวบนสุดมาก่อน) ไม่รวมป๊อปอัพประจำเดือนเดิมที่ตัดสินใน home.vue
export const NOTIFICATION_PRIORITY = [
  'severe_pain_recheck',
  'missed_period_3m',
  'missed_period_2m',
  'missed_period_1m',
  'goal_cycle_ready_to_claim',
  'guide_followup',
  'snack_followup',
  'checkin_reminder'
]

// ---------- ข้อความจากฐานข้อมูล ----------
// จำไว้ในหน่วยความจำ 5 นาที (ข้อความแทบไม่เปลี่ยน) ไม่ต้องดึงซ้ำทุกครั้งที่เปิดหน้า
const TYPES_CACHE_MS = 5 * 60 * 1000
let typesCache: { savedAt: number, map: Map<string, NotificationType> } | null = null

// ดึง notification_types ทั้งหมด เก็บเป็นแผนที่ตาม notif_code (ดึงไม่ได้ = แผนที่ว่าง)
export async function loadNotificationTypes(authed: SupabaseClient): Promise<Map<string, NotificationType>> {
  if (typesCache && Date.now() - typesCache.savedAt < TYPES_CACHE_MS) return typesCache.map
  try {
    const { data, error } = await authed
      .from('notification_types')
      .select('id, notif_code, category, title, message_template, trigger_description, links_to_screen, category_label, primary_label, secondary_label, note_text, send_from_hour, send_until_hour')
    if (error || !data) return new Map()
    const map = new Map<string, NotificationType>()
    for (const row of data as NotificationType[]) map.set(row.notif_code, row)
    typesCache = { savedAt: Date.now(), map }
    return map
  } catch {
    return new Map()
  }
}

// แทนตัวแทน เช่น {days} {months} {ชื่อเป้าหมาย} ด้วยค่าจริง (ตัวแทนที่ไม่มีค่า ปล่อยไว้ตามเดิม)
export function fillTemplate(text: string | null | undefined, vars: Record<string, string | number>): string {
  if (!text) return ''
  return text.replace(/\{([^{}]+)\}/g, (whole, key: string) => {
    const value = vars[key.trim()]
    return value === undefined ? whole : String(value)
  })
}

// ---------- ตัวช่วยวันที่ ----------
function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number) as [number, number, number]
  return getLocalDateString(new Date(y, m - 1, d + delta))
}

// ---------- ตรวจเงื่อนไขแต่ละชนิด (แต่ละอันพังแล้วคืน null/ว่าง ไม่โยน error) ----------
interface CheckContext {
  authed: SupabaseClient
  profileId: number
  today: string // วันท้องถิ่น YYYY-MM-DD
  allRows: PeriodRow[] // รอบประจำเดือน (ผ่าน dropStrayRows แล้ว รวมแถวสมมติ)
  cycleDays: number // ความยาวรอบที่ใช้จริง
  hasPeriodData: boolean
  goalTitles: string[] // ชื่อเป้าหมายที่เปิดอยู่ (ไว้แทน {ชื่อเป้าหมาย})
}

// แปลงค่าเวลาจากฐานข้อมูลเป็นชั่วโมงทศนิยม รับได้ 2 แบบ:
//  - ตัวเลข / ข้อความตัวเลขล้วน เช่น 20.5 หรือ "20.00" -> ใช้ Number() ตรงๆ
//  - ข้อความเวลา (ชนิด time) เช่น "19:30:00" หรือ "20:00" -> ชั่วโมง + นาที/60 + วินาที/3600 (ได้ 19.5 และ 20)
// ว่าง / แปลงไม่ได้ / ไม่ใช่ตัวเลข = null
function toHour(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'string' && value.includes(':')) {
    const parts = value.trim().split(':')
    if (parts.length < 2 || parts.length > 3 || parts.some(p => p.trim() === '')) return null
    const [h, m, sec] = parts.map(Number) as [number, number, number | undefined]
    if (![h, m].every(Number.isFinite) || (sec !== undefined && !Number.isFinite(sec))) return null
    return h + m / 60 + (sec ?? 0) / 3600
  }
  if (value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

// เลยเวลาเริ่มส่ง (send_from_hour ของชนิดนั้นในตาราง notification_types) แล้วหรือยัง (ว่าง = ไม่จำกัด คืน true)
// ใช้กับถามผลของว่าง (15:00) และถามผลคู่มือ (18:00) ให้ป๊อปอัพในแอปรอเวลาเดียวกับพุช
// (ถ้าป๊อปอัพขึ้นก่อนเวลา พุชจะถูกข้ามเพราะแจ้งเตือนอันเดียวกันถูกบันทึกไปแล้ว)
async function isAfterFromHour(c: CheckContext, code: string): Promise<boolean> {
  const type = (await loadNotificationTypes(c.authed)).get(code)
  const from = toHour(type?.send_from_hour)
  if (from === null) return true
  const now = new Date()
  return now.getHours() + now.getMinutes() / 60 >= from
}

// 1) เตือนเช็คอิน: เลยเวลาเริ่ม (ค่า send_from_hour ของ checkin_reminder ในตาราง notification_types, ว่าง = 20:00) และวันนี้ยังไม่มีแถวใน daily_checkins
// ใช้ค่าที่โหลดไว้แล้ว (cache 5 นาที) ไม่ยิงคำขอเพิ่ม / ถ้ามี send_until_hour ให้หยุดเตือนเมื่อถึงเวลานั้น (ว่าง = ไม่จำกัด)
async function checkCheckinReminder(c: CheckContext): Promise<NotificationCandidate | null> {
  const type = (await loadNotificationTypes(c.authed)).get('checkin_reminder')
  const from = toHour(type?.send_from_hour) ?? 20
  const until = toHour(type?.send_until_hour)
  const now = new Date()
  const nowHour = now.getHours() + now.getMinutes() / 60 // เวลาปัจจุบันแบบทศนิยม
  if (nowHour < from) return null
  if (until !== null && nowHour >= until) return null
  const { data, error } = await c.authed
    .from('daily_checkins')
    .select('id')
    .eq('user_id', c.profileId)
    .eq('checkin_date', c.today)
    .limit(1)
  if (error) throw error // query พลาด = ตรวจพลาด (ไม่ใช่เงื่อนไขไม่เป็นจริง)
  if ((data ?? []).length > 0) return null
  return { code: 'checkin_reminder', dedupeKey: `checkin_reminder:${c.today}`, vars: {} }
}

// 2) ถามผลขนม: มีแถว snack_logs ของเมื่อวานที่ eaten_at ยังว่าง (ตามที่กำหนดในพรอมต์) และเลยเวลาเริ่มส่ง (ตอนนี้ตั้งไว้ 15:00)
async function checkSnackFollowup(c: CheckContext): Promise<NotificationCandidate | null> {
  if (!(await isAfterFromHour(c, 'snack_followup'))) return null
  const { data, error } = await c.authed
    .from('snack_logs')
    .select('id')
    .eq('user_id', c.profileId)
    .eq('log_date', addDays(c.today, -1))
    .is('eaten_at', null)
    .order('id', { ascending: false })
    .limit(1)
  if (error) throw error
  const row = (data ?? [])[0] as { id: number } | undefined
  if (!row) return null
  return { code: 'snack_followup', dedupeKey: `snack_followup:${row.id}`, vars: {}, refId: row.id }
}

// 3) ถามผลคู่มือ: คู่มือของวันนี้/เมื่อวานที่ทำเสร็จแล้ว (done_at มีค่า) แต่ felt_better ยังว่าง และเลยเวลาเริ่มส่ง (ตอนนี้ตั้งไว้ 18:00)
async function checkGuideFollowup(c: CheckContext): Promise<NotificationCandidate | null> {
  if (!(await isAfterFromHour(c, 'guide_followup'))) return null
  const { data, error } = await c.authed
    .from('guide_logs')
    .select('id')
    .eq('user_id', c.profileId)
    .in('log_date', [c.today, addDays(c.today, -1)])
    .not('done_at', 'is', null)
    .is('felt_better', null)
    .order('done_at', { ascending: false })
    .limit(1)
  if (error) throw error
  const row = (data ?? [])[0] as { id: number } | undefined
  if (!row) return null
  return { code: 'guide_followup', dedupeKey: `guide_followup:${row.id}`, vars: {}, refId: row.id }
}

// 4) ถามซ้ำเรื่องปวดมาก: แถวล่าสุดใน pain_logs ปวด >= 7 และผ่านมา >= 2 ชั่วโมง (ไม่มีแถวใหม่กว่า เพราะดูแค่แถวล่าสุด)
const SEVERE_PAIN_LEVEL = 7
const SEVERE_PAIN_WAIT_MS = 2 * 60 * 60 * 1000
// เพดานเวลา: ถามเฉพาะเมื่อผ่านมาไม่เกิน 24 ชั่วโมง (ใช้กับตอนเปิดแอปเอง ไม่ให้ถามเรื่องปวดที่ผ่านไปนานแล้ว)
// แจ้งเตือนเก่าที่อยู่ในกล่องแล้วไม่ถูกลบหรือแก้ แค่ไม่สร้างอันใหม่
// (ตอนทำพุชในอนาคต กรณีผู้ใช้กดมาจากพุชจะข้ามเพดานนี้ ยังไม่ได้ทำตอนนี้)
const SEVERE_PAIN_MAX_AGE_MS = 24 * 60 * 60 * 1000
async function checkSeverePain(c: CheckContext): Promise<NotificationCandidate | null> {
  const { data, error } = await c.authed
    .from('pain_logs')
    .select('id, pain_level, logged_at')
    .eq('user_id', c.profileId)
    .order('logged_at', { ascending: false })
    .limit(1)
  if (error) throw error
  const row = (data ?? [])[0] as { id: number, pain_level: number | null, logged_at: string } | undefined
  if (!row || (row.pain_level ?? 0) < SEVERE_PAIN_LEVEL) return null
  const loggedMs = Date.parse(row.logged_at)
  if (Number.isNaN(loggedMs)) return null
  const age = Date.now() - loggedMs
  if (age < SEVERE_PAIN_WAIT_MS || age > SEVERE_PAIN_MAX_AGE_MS) return null // ต้องอยู่ระหว่าง 2 ถึง 24 ชั่วโมง
  return { code: 'severe_pain_recheck', dedupeKey: `severe_pain_recheck:${row.id}`, vars: {}, refId: row.id }
}

// 5) ประจำเดือนขาดหาย: ระดับสูงสุดที่ถึงเท่านั้น (30 / 60 / 90 วัน) ข้ามถ้าแถวล่าสุดเป็นแถวสมมติ
function checkMissedPeriod(c: CheckContext): NotificationCandidate | null {
  if (!c.hasPeriodData) return null
  const latest = [...c.allRows].sort((a, b) => a.cycle_start_date.localeCompare(b.cycle_start_date)).at(-1)
  if (!latest || latest.assumed) return null
  const daysLate = predictNextPeriod(latest.cycle_start_date, c.cycleDays).daysLate
  const months = daysLate >= 90 ? 3 : daysLate >= 60 ? 2 : daysLate >= 30 ? 1 : 0
  if (months === 0) return null
  const code = `missed_period_${months}m`
  return { code, dedupeKey: `${code}:${latest.cycle_start_date}`, vars: { days: daysLate, months } }
}

// 6) ครบรอบเป้าหมายแล้ว: มี goal_cycles ที่ยังไม่รับรางวัล และรอบจบแล้ว
async function checkGoalReady(c: CheckContext): Promise<NotificationCandidate | null> {
  const { data, error } = await c.authed
    .from('goal_cycles')
    .select('id, cycle_end_date')
    .eq('user_id', c.profileId)
    .is('claimed_at', null)
    .order('cycle_start_date', { ascending: false })
    .limit(1)
  if (error) throw error
  const row = (data ?? [])[0] as { id: number, cycle_end_date: string | null } | undefined
  if (!row || !isCycleFinished(row.cycle_end_date, c.today)) return null
  return {
    code: 'goal_cycle_ready_to_claim',
    dedupeKey: `goal_cycle_ready_to_claim:${row.id}`,
    vars: { 'ชื่อเป้าหมาย': c.goalTitles.join(', ') },
    refId: row.id
  }
}

// รันทุกเงื่อนไขครั้งเดียว (ตอนเปิดหน้า home) คืนรายการผู้สมัครเรียงตามลำดับความสำคัญ
// ตัวไหนพังก็ข้ามเฉพาะตัวนั้น และบอกใน failedCodes ว่าชนิดไหน "ตรวจพลาด" (query error หรือโยน exception)
// ชนิดที่ query สำเร็จแต่ไม่เข้าเงื่อนไข ไม่อยู่ใน failedCodes (ถือว่าไม่มีผู้สมัครตามปกติ)
export async function collectCandidates(input: {
  authed: SupabaseClient
  profileId: number
  allRows: PeriodRow[]
  cycleDays: number
  hasPeriodData: boolean
  goalTitles: string[]
}): Promise<{ candidates: NotificationCandidate[], failedCodes: string[] }> {
  const c: CheckContext = { ...input, today: getLocalDateString() }
  const failedCodes: string[] = []
  const safe = async (code: string, fn: () => Promise<NotificationCandidate | null> | NotificationCandidate | null) => {
    try {
      return await fn()
    } catch {
      failedCodes.push(code)
      return null
    }
  }
  const results = await Promise.all([
    safe('severe_pain_recheck', () => checkSeverePain(c)),
    safe('missed_period', () => checkMissedPeriod(c)),
    safe('goal_cycle_ready_to_claim', () => checkGoalReady(c)),
    safe('guide_followup', () => checkGuideFollowup(c)),
    safe('snack_followup', () => checkSnackFollowup(c)),
    safe('checkin_reminder', () => checkCheckinReminder(c))
  ])
  const found = results.filter((r): r is NotificationCandidate => !!r)
  const candidates = found.sort((a, b) => NOTIFICATION_PRIORITY.indexOf(a.code) - NOTIFICATION_PRIORITY.indexOf(b.code))
  return { candidates, failedCodes }
}
