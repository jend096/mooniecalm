<script setup lang="ts">
// ===== หน้ารายการแจ้งเตือน (/notifications) =====
// แสดงแจ้งเตือน 50 อันล่าสุดจากตาราง notification_log จัดกลุ่ม วันนี้ / เมื่อวาน / ก่อนหน้านี้ (ตามวันท้องถิ่นของเครื่อง)
// กดการ์ด = ตั้งอ่านแล้ว แล้วไปหน้าของชนิดนั้น (links_to_screen) / ไม่มีเมนูล่าง
import { readProfileId, writeProfileId } from '~/utils/page-cache'
import { getLocalDateString } from '~/utils/date-helpers'
import { useNotifications } from '~/composables/useNotifications'
import type { NotificationItem } from '~/composables/useNotifications'

const { busy, refreshUnread, listNotifications, markRead, markAllRead } = useNotifications()

const isLoading = ref(true)
const profileId = ref<number | null>(null)
const items = ref<NotificationItem[]>([])

// วันนี้ / เมื่อวาน เป็น YYYY-MM-DD ท้องถิ่น (เทียบกับวันท้องถิ่นของ sent_at)
function localDayOf(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : getLocalDateString(d)
}
function timeOf(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const groups = computed(() => {
  const today = getLocalDateString()
  const yesterday = getLocalDateString(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() - 1))
  const buckets: { label: string, rows: NotificationItem[] }[] = [
    { label: 'วันนี้', rows: [] },
    { label: 'เมื่อวาน', rows: [] },
    { label: 'ก่อนหน้านี้', rows: [] }
  ]
  for (const item of items.value) {
    const day = localDayOf(item.sent_at)
    const bucket = day === today ? buckets[0] : day === yesterday ? buckets[1] : buckets[2]
    bucket!.rows.push(item)
  }
  return buckets.filter(b => b.rows.length > 0)
})

const hasUnread = computed(() => items.value.some(i => !i.read_at))

async function load() {
  items.value = await listNotifications(profileId.value)
  await refreshUnread(profileId.value)
}

onMounted(async () => {
  const supabase = useSupabaseClient()
  const { data: sessionData } = await supabase.auth.getSession()
  if (!sessionData.session) {
    navigateTo('/onboarding/signup')
    return
  }
  const authUserId = sessionData.session.user.id
  profileId.value = readProfileId(authUserId)
  if (profileId.value === null) {
    try {
      const authed = await getAuthedSupabaseClient()
      const { data } = await authed.from('user_profiles').select('id').eq('auth_user_id', authUserId).maybeSingle()
      if (data) {
        profileId.value = data.id as number
        writeProfileId(authUserId, data.id as number)
      }
    } catch {
      // หาไม่เจอก็แสดงหน้าว่าง
    }
  }
  await load()
  isLoading.value = false
})

// กดการ์ด: ตั้งอ่านแล้ว (พลาดก็ข้าม) แล้วไปหน้าของชนิดนั้น
async function openItem(item: NotificationItem) {
  if (busy.value) return
  if (!item.read_at) {
    item.read_at = new Date().toISOString() // เปลี่ยนสีการ์ดทันที
    await markRead(item.id)
  }
  if (item.links_to_screen) navigateTo(item.links_to_screen)
  else void refreshUnread(profileId.value)
}

async function readAll() {
  if (busy.value || !hasUnread.value) return
  const now = new Date().toISOString()
  for (const item of items.value) if (!item.read_at) item.read_at = now
  await markAllRead(profileId.value)
  await refreshUnread(profileId.value)
}
</script>

<template>
  <div v-if="!isLoading" class="flex min-h-dvh flex-col bg-gradient-to-b from-moon-bg to-moon-bg-end pb-10 text-moon-ink">
    <!-- หัวหน้า: ย้อนกลับ / ชื่อหน้า (ปุ่ม "อ่านทั้งหมด" ย้ายไปอยู่แถวเดียวกับหัวกลุ่มแรกด้านล่าง)
         วางเหมือนหน้าอื่น: ปุ่มย้อนกลับห่างซ้าย 24px ห่างบน 24px สูง 40px (กึ่งกลางอยู่ที่ 44px จากขอบบนเท่าโลโก้)
         pr-[76px] เว้นที่ให้โลโก้มุมขวาบนที่ BrandCorner วางไว้ / pb-6 ทำให้หัวสูง 88px เท่าเดิม เนื้อหาด้านล่างไม่ขยับ -->
    <header class="flex items-center gap-3 pb-6 pl-6 pr-[76px] pt-6">
      <button
        type="button"
        aria-label="กลับหน้าหลัก"
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-moon-gray shadow-[0_4px_6px_rgba(0,0,0,0.12)] transition active:scale-90"
        @click="navigateTo('/home')"
      >
        <FaIcon name="chevron-left" class="h-[14px] w-2" />
      </button>
      <h1 class="text-lg font-semibold">แจ้งเตือน</h1>
    </header>

    <!-- ยังไม่มีแจ้งเตือน -->
    <div v-if="items.length === 0" class="flex flex-1 flex-col items-center justify-center px-10 text-center">
      <p class="text-base font-semibold">ยังไม่มีแจ้งเตือน</p>
      <p class="mt-2 text-sm text-moon-muted">วันนี้ใจเย็นๆ ดูแลตัวเองไปทีละนิดก็พอนะ</p>
    </div>

    <div v-else class="px-[20px]">
      <section v-for="(group, gi) in groups" :key="group.label" class="mt-4">
        <!-- หัวกลุ่ม: กลุ่มแรกเสมอ (ไม่ว่าจะเป็นวันนี้/เมื่อวาน/ก่อนหน้านี้) มีปุ่ม "อ่านทั้งหมด" ชิดขวา ขอบขวาตรงกับขอบการ์ด (-mr-1 ชดเชย px-1 ของแถว)
             อ่านครบแล้ว = แสดงเป็นสีเทากดไม่ได้ (ปุ่มนี้ไม่มีตอนไม่มีแจ้งเตือนเลย เพราะหน้านั้นไม่มีกลุ่ม) -->
        <div class="mb-2 flex items-center justify-between px-1">
          <h2 class="text-sm font-semibold text-moon-muted">{{ group.label }}</h2>
          <button
            v-if="gi === 0"
            type="button"
            class="-mr-1 text-sm font-medium text-moon-period transition active:scale-95 disabled:text-moon-muted/50"
            :disabled="!hasUnread || busy"
            @click="readAll"
          >อ่านทั้งหมด</button>
        </div>
        <div class="flex flex-col gap-2">
          <button
            v-for="item in group.rows"
            :key="item.id"
            type="button"
            class="relative w-full rounded-[18px] border px-4 py-3 text-left transition active:scale-[0.99]"
            :class="item.read_at ? 'border-moon-chip bg-moon-card' : 'border-moon-pink-soft bg-moon-pink-soft'"
            @click="openItem(item)"
          >
            <!-- ป้ายหมวด (ความปลอดภัย = แดงเข้มกว่า) -->
            <p
              v-if="item.category_label"
              class="text-[11px] font-medium leading-4"
              :class="item.category_label === 'ความปลอดภัย' ? 'text-moon-error' : 'text-moon-period'"
            >{{ item.category_label }}</p>
            <div class="flex items-start gap-2">
              <p class="min-w-0 flex-1 text-base font-semibold leading-6">{{ item.title }}</p>
              <span v-if="!item.read_at" aria-label="ยังไม่อ่าน" class="mt-[9px] h-2 w-2 shrink-0 rounded-full bg-moon-coral" />
            </div>
            <p class="mt-0.5 text-sm leading-relaxed text-moon-ink/70">{{ item.message }}</p>
            <p class="mt-1 text-right text-xs text-moon-muted">{{ timeOf(item.sent_at) }}</p>
          </button>
        </div>
      </section>
    </div>
  </div>

  <LoadingOverlay v-else />
</template>
