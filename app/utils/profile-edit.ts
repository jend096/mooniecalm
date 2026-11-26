import { clearPageCache } from '~/utils/page-cache'

// ===== โหมดแก้ไขข้อมูลจากหน้าโปรไฟล์ (app/utils/profile-edit.ts) =====
// หน้าวันเกิด / น้ำหนัก-ส่วนสูง / รูปโปรไฟล์ ใช้หน้าเดียวกับ onboarding
// เปิดด้วย ?mode=edit (มาจากหน้า /profile) -> ดึงค่าปัจจุบันมาใส่ฟอร์ม, ปุ่มเป็น "บันทึก" + มีปุ่ม "ยกเลิก",
// บันทึกแล้วกลับ /profile ทันที ถ้าไม่มี query นี้ทุกหน้าทำงานตามโฟลว์ onboarding เดิม
export const PROFILE_PAGE = '/profile'

export function useProfileEditMode() {
  const route = useRoute()
  return computed(() => route.query.mode === 'edit')
}

// อ่านแถวโปรไฟล์ของผู้ใช้ที่ล็อกอินอยู่ (ไม่มี session -> null)
export async function fetchMyProfile<T = Record<string, unknown>>(columns: string): Promise<T | null> {
  const { data: sessionData } = await useSupabaseClient().auth.getSession()
  const userId = sessionData.session?.user.id
  if (!userId) return null
  const authed = await getAuthedSupabaseClient()
  const { data } = await authed.from('user_profiles').select(columns).eq('auth_user_id', userId).maybeSingle()
  return (data as T | null) ?? null
}

// อัปเดตเฉพาะคอลัมน์ที่ส่งมา แล้วล้างข้อมูลที่จำไว้ (หน้าหลักจะได้ไม่โชว์ของเก่า)
export async function updateMyProfile(patch: Record<string, unknown>) {
  const { data: sessionData } = await useSupabaseClient().auth.getSession()
  const userId = sessionData.session?.user.id
  if (!userId) throw new Error('ยังไม่ได้เข้าสู่ระบบ')
  const authed = await getAuthedSupabaseClient()
  const { error } = await authed.from('user_profiles').update(patch).eq('auth_user_id', userId)
  if (error) throw error
  clearPageCache()
}
