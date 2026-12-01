<script setup lang="ts">
// ===== หน้ารายการแจ้งเตือน (/notifications) =====
// แสดงแจ้งเตือนจากตาราง notification_log: กลุ่มบนสุด "รอคุณอยู่" = ทุกอันที่ยังไม่อ่าน (ไม่จำกัดวัน)
// ต่อด้วยอันที่อ่านแล้ว (ย้อนหลังตาม NOTIFICATION_READ_HISTORY_DAYS) จัดกลุ่ม วันนี้ / เมื่อวาน / ก่อนหน้านี้ (ตามวันท้องถิ่นของเครื่อง)
// ไม่มีปุ่ม "อ่านทั้งหมด" ตั้งใจ: อาจมีเรื่องความปลอดภัยที่ผู้ใช้ยังไม่เคยเห็น ไม่ควรมีปุ่มล้างทิ้งทีเดียว
// กดการ์ด = ตั้งอ่านแล้ว แล้วไปหน้าของชนิดนั้น (links_to_screen) / ไม่มีเมนูล่าง
import { readProfileId, writeProfileId } from '~/utils/page-cache'
import { getLocalDateString } from '~/utils/date-helpers'
import { useNotifications } from '~/composables/useNotifications'
import type { NotificationItem } from '~/composables/useNotifications'
import { usePush } from '~/composables/usePush'
import { useInstallApp } from '~/utils/use-install-app'
import { setPushTurnedOffByUser } from '~/utils/push-prefs'
import type { PushDialogMode } from '~/utils/push-prefs'

const { busy, refreshUnread, listNotifications, markRead } = useNotifications()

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
  // กลุ่มแรก "รอคุณอยู่" = แถวที่ยังไม่อ่านทั้งหมด (แสดงที่นี่ที่เดียว ไม่ซ้ำในกลุ่มวัน) / กลุ่มวันมีเฉพาะแถวที่อ่านแล้ว
  const buckets: { label: string, rows: NotificationItem[] }[] = [
    { label: 'รอคุณอยู่', rows: [] },
    { label: 'วันนี้', rows: [] },
    { label: 'เมื่อวาน', rows: [] },
    { label: 'ก่อนหน้านี้', rows: [] }
  ]
  for (const item of items.value) {
    if (!item.read_at) {
      buckets[0]!.rows.push(item)
      continue
    }
    const day = localDayOf(item.sent_at)
    const bucket = day === today ? buckets[1] : day === yesterday ? buckets[2] : buckets[3]
    bucket!.rows.push(item)
  }
  return buckets.filter(b => b.rows.length > 0)
})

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
  await refreshPushStatus()
  isLoading.value = false
})

// ---------- สวิตช์ "แจ้งเตือนเมื่อปิดแอป" (พุช) ----------
const { supported: pushSupported, permission: pushPermission, subscribed: pushSubscribed, busy: pushBusy, refreshStatus: refreshPushStatus, subscribe: pushSubscribe, unsubscribe: pushUnsubscribe } = usePush()
const { isIos, isInstalled } = useInstallApp()
const pushDialogMode = ref<PushDialogMode | null>(null) // กล่องที่เปิดอยู่ (ไม่มี = ปิด)
const pushError = ref('') // ข้อความตอนสมัคร/ยกเลิกไม่สำเร็จ แสดงใต้สวิตช์

// iPhone ที่ยังไม่ได้ติดตั้งแอป: เบราว์เซอร์ไม่รองรับพุชจนกว่าจะติดตั้งลงหน้าจอโฮม
const needsInstall = computed(() => isIos.value && !pushSupported.value && !isInstalled.value)
const pushOn = computed(() => pushSupported.value && pushPermission.value === 'granted' && pushSubscribed.value)
const pushStatusText = computed(() => {
  if (pushPermission.value === 'denied') return 'ถูกบล็อก'
  if (pushOn.value) return 'เปิดอยู่'
  if (!pushSupported.value && !needsInstall.value) return 'เครื่องนี้ยังไม่รองรับ'
  return 'ปิดอยู่'
})

function onPushToggle() {
  if (pushBusy.value) return
  pushError.value = ''
  // ลำดับ: ต้องติดตั้งก่อน -> ถูกบล็อก -> ไม่รองรับ -> ปิดอยู่ (เปิด) -> เปิดอยู่ (ปิด)
  if (needsInstall.value) { pushDialogMode.value = 'install'; return }
  if (pushPermission.value === 'denied') { pushDialogMode.value = 'denied'; return }
  if (!pushSupported.value) { pushError.value = 'เครื่องนี้ยังไม่รองรับการแจ้งเตือนแบบพุช'; return }

  if (pushOn.value) {
    void pushUnsubscribe().then((res) => {
      if (res.ok) { if (profileId.value !== null) setPushTurnedOffByUser(profileId.value, true) } // จำว่าผู้ใช้ปิดเอง
      else pushError.value = res.message
    })
    return
  }

  // เปิด: subscribe() ต้องเป็นคำสั่งแรกสุดของการกด (ห้ามมี await คั่นก่อน) ไม่ต้องขึ้นกล่องถามซ้ำ
  const pending = pushSubscribe()
  void pending.then((res) => {
    if (res.ok) { if (profileId.value !== null) setPushTurnedOffByUser(profileId.value, false) }
    else if (pushPermission.value === 'denied') pushDialogMode.value = 'denied' // เพิ่งกดไม่อนุญาต
    else pushError.value = res.message
  })
}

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
</script>

<template>
  <div v-if="!isLoading" class="flex min-h-dvh flex-col bg-gradient-to-b from-moon-bg to-moon-bg-end pb-10 text-moon-ink">
    <!-- หัวหน้า: ย้อนกลับ / ชื่อหน้า (ไม่มีปุ่ม "อ่านทั้งหมด")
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

    <!-- สวิตช์แจ้งเตือนเมื่อปิดแอป (พุช) สไตล์เรียบเหมือนการ์ดในหน้านี้ -->
    <div class="px-[20px]">
      <div class="flex items-center gap-3 rounded-[18px] border border-moon-chip bg-moon-card px-4 py-3">
        <div class="min-w-0 flex-1">
          <p class="text-base font-semibold leading-6">แจ้งเตือนเมื่อปิดแอป</p>
          <p class="text-sm text-moon-muted">{{ pushStatusText }}</p>
        </div>
        <button
          type="button"
          role="switch"
          :aria-checked="pushOn"
          aria-label="แจ้งเตือนเมื่อปิดแอป"
          :disabled="pushBusy"
          class="relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60"
          :class="pushOn ? 'bg-moon-coral' : 'bg-moon-placeholder'"
          @click="onPushToggle"
        >
          <span
            class="absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform"
            :class="pushOn ? 'translate-x-5' : ''"
          />
        </button>
      </div>
      <!-- ข้อความตอนไม่สำเร็จ (ไม่ให้เงียบ) -->
      <p v-if="pushError" class="mt-2 px-1 text-xs text-moon-error">{{ pushError }}</p>
    </div>

    <!-- ยังไม่มีแจ้งเตือน -->
    <div v-if="items.length === 0" class="flex flex-1 flex-col items-center justify-center px-10 text-center">
      <p class="text-base font-semibold">ยังไม่มีแจ้งเตือน</p>
      <p class="mt-2 text-sm text-moon-muted">วันนี้ใจเย็นๆ ดูแลตัวเองไปทีละนิดก็พอนะ</p>
    </div>

    <div v-else class="px-[20px]">
      <section v-for="group in groups" :key="group.label" class="mt-4">
        <h2 class="mb-2 px-1 text-sm font-semibold text-moon-muted">{{ group.label }}</h2>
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

  <!-- กล่องบอกให้ติดตั้งแอป / วิธีเปิดแจ้งเตือนที่ถูกบล็อก (ไว้ทีหลัง/ปิด = ปิดกล่อง) -->
  <PushPermissionDialog
    v-if="pushDialogMode"
    :mode="pushDialogMode"
    @later="pushDialogMode = null"
    @close="pushDialogMode = null"
  />
  </div>

  <LoadingOverlay v-else />
</template>
