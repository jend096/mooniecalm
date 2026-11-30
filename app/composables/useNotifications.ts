// ===== กล่องแจ้งเตือนในแอป (app/composables/useNotifications.ts) =====
// อ่าน/เขียนตาราง notification_log ของผู้ใช้ที่ล็อกอินอยู่ ทุกอย่างครอบ try/catch: พลาดแล้วเงียบๆ ข้าม ไม่ทำให้หน้าพัง
// ทุก query ผูกกับ profileId (user_profiles.id) เสมอ
import { fillTemplate, loadNotificationTypes } from '~/utils/notification-rules'
import type { NotificationCandidate, NotificationType } from '~/utils/notification-rules'

// แถวใน notification_log
export interface NotificationRow {
  id: number
  user_id: number
  notification_type_id: number | null
  sent_at: string
  dedupe_key: string | null
  title: string | null
  message: string | null
  read_at: string | null
}

// แถวพร้อมข้อมูลชนิด (ไว้โชว์ในหน้ารายการ)
export interface NotificationItem extends NotificationRow {
  notif_code: string | null
  category_label: string | null
  links_to_screen: string | null
}

// ชนิดที่ "เคลียร์เองได้" เมื่อเรื่องจบแล้ว (ไม่รวมประจำเดือนขาดหาย missed_period_* และป๊อปอัพประจำเดือนเดิม 3 ชนิด)
export const RESOLVABLE_CODES = [
  'checkin_reminder',
  'snack_followup',
  'guide_followup',
  'severe_pain_recheck',
  'goal_cycle_ready_to_claim'
]

// หน้ารายการโชว์แถวที่ "อ่านแล้ว" ย้อนหลังกี่วัน (แถวที่ยังไม่อ่านโชว์หมดไม่จำกัดวัน) ปรับเลขนี้ที่เดียว
// แถวเก่ากว่านี้ไม่ถูกลบ ยังอยู่ในฐานข้อมูลเพื่อให้ระบบกันซ้ำ (dedupe_key) ทำงาน แค่ไม่แสดง
export const NOTIFICATION_READ_HISTORY_DAYS = 14
const LIST_LIMIT = 50 // จำนวนสูงสุดต่อกลุ่ม (ยังไม่อ่าน / อ่านแล้ว)

const LOG_COLUMNS = 'id, user_id, notification_type_id, sent_at, dedupe_key, title, message, read_at'

export function useNotifications() {
  // ตัวเลขบนกระดิ่ง (ใช้ร่วมกันทุกหน้า) / unreadOwner = เป็นของผู้ใช้คนไหน (ไม่ให้เลขของคนก่อนหน้าค้าง)
  const unreadCount = useState<number>('notif-unread-count', () => 0)
  const unreadOwner = useState<number | null>('notif-unread-owner', () => null)
  // กำลังบันทึกอยู่ = กันกดซ้ำ
  const busy = ref(false)

  // ล้างตัวเลข (เรียกตอนเริ่มหน้า/เปลี่ยนผู้ใช้)
  function resetUnread() {
    unreadCount.value = 0
    unreadOwner.value = null
  }

  // นับแจ้งเตือนที่ยังไม่อ่านของผู้ใช้นี้ "ทุกแถว" ไม่จำกัดวัน (ให้ตรงกับกลุ่ม "รอคุณอยู่" ที่โชว์ทั้งหมด)
  async function refreshUnread(profileId: number | null) {
    if (profileId === null) {
      resetUnread()
      return
    }
    if (unreadOwner.value !== profileId) {
      unreadCount.value = 0
      unreadOwner.value = profileId
    }
    try {
      const authed = await getAuthedSupabaseClient()
      const { count, error } = await authed
        .from('notification_log')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', profileId)
        .is('read_at', null)
      if (!error && unreadOwner.value === profileId) unreadCount.value = count ?? 0
    } catch {
      // อ่านไม่ได้ก็ปล่อยตัวเลขเดิม
    }
  }

  // รายการแจ้งเตือน (ใหม่ -> เก่า) พร้อมข้อมูลชนิด: (ก) ทุกแถวที่ยังไม่อ่าน สูงสุด 50 + (ข) แถวที่อ่านแล้วภายใน NOTIFICATION_READ_HISTORY_DAYS วัน สูงสุด 50
  async function listNotifications(profileId: number | null): Promise<NotificationItem[]> {
    if (profileId === null) return []
    try {
      const authed = await getAuthedSupabaseClient()
      const cutoff = new Date(Date.now() - NOTIFICATION_READ_HISTORY_DAYS * 24 * 60 * 60 * 1000).toISOString()
      const [unreadRes, readRes] = await Promise.all([
        authed
          .from('notification_log')
          .select(LOG_COLUMNS)
          .eq('user_id', profileId)
          .is('read_at', null)
          .order('sent_at', { ascending: false })
          .limit(LIST_LIMIT),
        authed
          .from('notification_log')
          .select(LOG_COLUMNS)
          .eq('user_id', profileId)
          .not('read_at', 'is', null)
          .gte('sent_at', cutoff)
          .order('sent_at', { ascending: false })
          .limit(LIST_LIMIT)
      ])
      // อันไหนดึงไม่ได้ก็ข้าม (ใช้เท่าที่ได้) / ได้ทั้งคู่ไม่ได้ = รายการว่าง
      const data = [
        ...(unreadRes.error ? [] : unreadRes.data ?? []),
        ...(readRes.error ? [] : readRes.data ?? [])
      ] as NotificationRow[]
      data.sort((a, b) => b.sent_at.localeCompare(a.sent_at))
      if (data.length === 0) return []
      const types = await loadNotificationTypes(authed)
      const byId = new Map<number, NotificationType>()
      for (const t of types.values()) byId.set(t.id, t)
      return data.map((row) => {
        const type = row.notification_type_id === null ? undefined : byId.get(row.notification_type_id)
        return {
          ...row,
          notif_code: type?.notif_code ?? null,
          category_label: type?.category_label ?? null,
          links_to_screen: type?.links_to_screen ?? null
        }
      })
    } catch {
      return []
    }
  }

  // บันทึกแจ้งเตือนลงกล่อง 2 ขั้น: (1) upsert แบบไม่ทับของเดิม (2) select แถวนั้นกลับมาเสมอ (ชนกันแล้ว upsert ไม่คืนอะไร)
  // คืนแถวจริง (มี id และ read_at) หรือ null ถ้าพลาด
  async function recordNotification(
    profileId: number,
    candidate: NotificationCandidate,
    types: Map<string, NotificationType>
  ): Promise<NotificationRow | null> {
    try {
      const type = types.get(candidate.code)
      if (!type) return null
      const authed = await getAuthedSupabaseClient()
      const title = candidate.title ?? fillTemplate(type.title, candidate.vars)
      const message = candidate.message ?? fillTemplate(type.message_template, candidate.vars)
      const { error: upsertError } = await authed
        .from('notification_log')
        .upsert(
          {
            user_id: profileId,
            notification_type_id: type.id,
            dedupe_key: candidate.dedupeKey,
            title,
            message,
            sent_at: new Date().toISOString()
          },
          { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true }
        )
      if (upsertError) return null
      const { data, error } = await authed
        .from('notification_log')
        .select(LOG_COLUMNS)
        .eq('user_id', profileId)
        .eq('dedupe_key', candidate.dedupeKey)
        .maybeSingle()
      if (error || !data) return null
      return data as NotificationRow
    } catch {
      return null
    }
  }

  // ตั้งว่าอ่านแล้ว (เฉพาะแถวที่ id ตรง และยังไม่อ่าน) พลาดแล้วเงียบ
  async function markRead(id: number | null | undefined) {
    if (!id) return
    busy.value = true
    try {
      const authed = await getAuthedSupabaseClient()
      await authed
        .from('notification_log')
        .update({ read_at: new Date().toISOString() })
        .eq('id', id)
        .is('read_at', null)
    } catch {
      // ข้ามเงียบๆ ห้ามขวางการปิดป๊อปอัพ/ไปหน้าถัดไป
    } finally {
      busy.value = false
    }
  }

  // เคลียร์อัตโนมัติ: ชนิดไหนใน RESOLVABLE_CODES ที่ "ไม่มีผู้สมัครเลย" ในรอบนี้ (เรื่องจบแล้ว) ตั้งอ่านแล้วกับแถวที่ยังไม่อ่านของชนิดนั้น
  // activeCodes = รหัสชนิดที่ยังเข้าเงื่อนไขอยู่ / types = ข้อความชนิดทั้งหมด (ไว้แปลงรหัสเป็น notification_type_id)
  // อัปเดตเฉพาะแถวที่ user_id ตรง + ยังไม่อ่าน + ชนิดตรง / พลาดแล้วเงียบๆ ข้าม
  async function resolveFinished(
    profileId: number | null,
    activeCodes: string[],
    types: Map<string, NotificationType>
  ) {
    if (profileId === null) return
    try {
      const typeIds = RESOLVABLE_CODES
        .filter(code => !activeCodes.includes(code))
        .map(code => types.get(code)?.id)
        .filter((id): id is number => typeof id === 'number')
      if (typeIds.length === 0) return
      const authed = await getAuthedSupabaseClient()
      await authed
        .from('notification_log')
        .update({ read_at: new Date().toISOString() })
        .eq('user_id', profileId)
        .is('read_at', null)
        .in('notification_type_id', typeIds)
    } catch {
      // ข้ามเงียบๆ
    }
  }

  // อ่านทั้งหมด: เฉพาะแถวของผู้ใช้นี้ที่ยังไม่อ่าน
  async function markAllRead(profileId: number | null) {
    if (profileId === null) return
    busy.value = true
    try {
      const authed = await getAuthedSupabaseClient()
      await authed
        .from('notification_log')
        .update({ read_at: new Date().toISOString() })
        .eq('user_id', profileId)
        .is('read_at', null)
    } catch {
      // ข้ามเงียบๆ
    } finally {
      busy.value = false
    }
  }

  return { unreadCount, busy, resetUnread, refreshUnread, listNotifications, recordNotification, markRead, markAllRead, resolveFinished }
}
