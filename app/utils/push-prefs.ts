// ===== ค่าที่จำไว้ในเครื่องเรื่องขอสิทธิ์แจ้งเตือนแบบพุช (app/utils/push-prefs.ts) =====
// เก็บใน localStorage แยกตามโปรไฟล์ (เหมือนป๊อปอัพอื่นๆ ของแอป) อ่าน/เขียนพลาดก็ไม่เป็นไร แค่อาจถามซ้ำ

// โหมดของกล่องถามเปิดแจ้งเตือน (ใช้ร่วมกันระหว่าง PushPermissionDialog กับหน้าที่เรียกใช้)
export type PushDialogMode = 'ask' | 'install' | 'denied'

// ถามซ้ำได้อีกกี่ครั้งหลังกด "ไว้ทีหลัง" และต้องรอกี่วัน (แก้เลขตรงนี้ที่เดียว)
// ตอนนี้: ถามครั้งแรกทันที -> กดไว้ทีหลัง -> ถามอีก 1 ครั้งหลังผ่าน 3 วัน -> กดไว้ทีหลังอีกก็หยุดถามถาวร
export const PUSH_ASK_REPEAT_DAYS = 3
export const PUSH_ASK_MAX_LATER = 2 // กด "ไว้ทีหลัง" ครบกี่ครั้งแล้วหยุดถามถาวร

const MS_PER_DAY = 86400000

interface AskRecord {
  count: number // กด "ไว้ทีหลัง" มาแล้วกี่ครั้ง
  last: number // เวลาที่กดครั้งล่าสุด (timestamp มิลลิวินาที)
}

const askKey = (profileId: number) => `moonie-push-ask-${profileId}`
const offKey = (profileId: number) => `moonie-push-off-${profileId}`

function readAsk(profileId: number): AskRecord {
  try {
    const saved = JSON.parse(localStorage.getItem(askKey(profileId)) ?? 'null')
    if (saved && Number.isFinite(saved.count) && Number.isFinite(saved.last)) return { count: saved.count, last: saved.last }
  } catch {
    // อ่านไม่ได้ = ถือว่ายังไม่เคยถาม
  }
  return { count: 0, last: 0 }
}

// ถึงเวลาถามหรือยัง: ยังไม่เคยกดไว้ทีหลัง = ถามเลย / กดมาแล้วแต่ยังไม่ครบจำนวน = ถามเมื่อผ่านครบกี่วัน / ครบแล้ว = ไม่ถามอีก
export function shouldAskPush(profileId: number): boolean {
  const rec = readAsk(profileId)
  if (rec.count === 0) return true
  if (rec.count >= PUSH_ASK_MAX_LATER) return false
  return Date.now() - rec.last >= PUSH_ASK_REPEAT_DAYS * MS_PER_DAY
}

// ผู้ใช้กด "ไว้ทีหลัง": นับเพิ่ม 1 + จำเวลา
export function markPushAskLater(profileId: number) {
  const rec = readAsk(profileId)
  try {
    localStorage.setItem(askKey(profileId), JSON.stringify({ count: rec.count + 1, last: Date.now() }))
  } catch {
    // เก็บไม่ได้ก็ปล่อย
  }
}

// ผู้ใช้ปิดแจ้งเตือนเองจากหน้าแจ้งเตือน = ห้ามสมัครเงียบๆ ให้อีก
export function isPushTurnedOffByUser(profileId: number): boolean {
  try {
    return localStorage.getItem(offKey(profileId)) === '1'
  } catch {
    return false
  }
}

export function setPushTurnedOffByUser(profileId: number, off: boolean) {
  try {
    if (off) localStorage.setItem(offKey(profileId), '1')
    else localStorage.removeItem(offKey(profileId))
  } catch {
    // เก็บไม่ได้ก็ปล่อย
  }
}
