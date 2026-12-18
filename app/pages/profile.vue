<script setup lang="ts">
// ===== หน้าโปรไฟล์ (บัตร MOONIE ID CARD ตามเฟรม profile-id-card ใน Figma) =====
// แสดงข้อมูลจริงจาก Supabase (รูป ชื่อเล่น วันเกิด น้ำหนัก ส่วนสูง) กดดินสอเพื่อไปแก้ที่หน้าเดิมของ onboarding ด้วย ?mode=edit
// (หน้าวันเกิด / น้ำหนัก-ส่วนสูง / รูปโปรไฟล์ ไม่ได้สร้างหน้าแก้ไขใหม่ ใช้หน้าเดิมซ้ำ) บันทึกแล้วจะกลับมาที่หน้านี้
// สีทั้งหมดดึงจาก token ใน assets/css/tokens.css
import { clearPageCache, forgetProfileIds } from '~/utils/page-cache'

interface ProfileRow {
  nickname: string | null
  profile_image_url: string | null
  birth_date: string | null
  weight_kg: number | null
  height_cm: number | null
}

const loading = ref(true)
const profile = ref<ProfileRow | null>(null)
const loggingOut = ref(false)

const THAI_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']

// "2005-03-14" -> "14 มี.ค. 2548"
const birthText = computed(() => {
  const match = profile.value?.birth_date?.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return '—'
  return `${Number(match[3])} ${THAI_MONTHS_SHORT[Number(match[2]) - 1] ?? ''} ${Number(match[1]) + 543}`
})
const weightText = computed(() => (profile.value?.weight_kg != null ? `${profile.value.weight_kg} กก.` : '—'))
const heightText = computed(() => (profile.value?.height_cm != null ? `${profile.value.height_cm} ซม.` : '—'))

// แถวข้อมูลที่แก้ไขได้ แต่ละแถวพาไปหน้าเดิมของมัน
const fields = computed(() => [
  { label: 'วันเดือนปีเกิด', value: birthText.value, to: '/onboarding/step-3?mode=edit', aria: 'แก้ไขวันเดือนปีเกิด' },
  { label: 'น้ำหนัก', value: weightText.value, to: '/onboarding/step-4?mode=edit', aria: 'แก้ไขน้ำหนักและส่วนสูง' },
  { label: 'ส่วนสูง', value: heightText.value, to: '/onboarding/step-4?mode=edit', aria: 'แก้ไขน้ำหนักและส่วนสูง' }
])

onMounted(async () => {
  const { data } = await useSupabaseClient().auth.getSession()
  if (!data.session) {
    navigateTo('/onboarding/signup')
    return
  }
  try {
    profile.value = await fetchMyProfile<ProfileRow>('nickname, profile_image_url, birth_date, weight_kg, height_cm')
  } finally {
    loading.value = false
  }
})

async function logout() {
  if (loggingOut.value) return
  loggingOut.value = true
  clearPageCache()
  forgetProfileIds()
  await useSupabaseClient().auth.signOut()
  loggingOut.value = false
  await navigateTo('/')
}
</script>

<template>
  <div class="relative min-h-dvh overflow-hidden bg-gradient-to-b from-moon-bg to-moon-bg-end">
    <BrandBackdrop :gradient="false" fixed />

    <!-- ปุ่มย้อนกลับ (แบบเดียวกับ checkin / symptoms / hospital ฯลฯ) -->
    <button
      type="button"
      class="absolute left-6 top-6 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-moon-gray shadow-[0_4px_6px_rgba(0,0,0,0.12)] transition active:scale-95"
      aria-label="ย้อนกลับ"
      @click="navigateTo('/home')"
    >
      <FaIcon name="chevron-left" class="h-[14px] w-2 text-moon-ink" />
    </button>

    <div class="relative z-10 flex flex-col px-[38px] pb-[calc(8rem+env(safe-area-inset-bottom))] pt-[88px]">
      <h1 class="mb-8 text-center text-2xl font-semibold text-moon-ink">
        โปรไฟล์ของฉัน
      </h1>

      <!-- บัตร: ใต้การ์ดมีแผ่นสีม่วง/ชมพูเอียงซ้อนอยู่ตามฟิกม่า -->
      <div class="relative">
        <div class="absolute inset-0 rotate-3 rounded-[28px] bg-moon-lavender" aria-hidden="true" />
        <div class="absolute inset-0 -rotate-2 rounded-[28px] bg-moon-pink" aria-hidden="true" />

        <div class="relative overflow-hidden rounded-[28px] bg-moon-pink-soft px-6 pb-6 pt-8 shadow-[0_3px_10px_color-mix(in_srgb,var(--color-ink)_20%,transparent)]">
          <!-- ลายตกแต่งมุมการ์ด: เงากระต่าย (RabbitBlob ตัวเดียวกับหน้า /snack) สีพาสเทลจาก token อยู่หลังเนื้อหา ไม่ทับตัวหนังสือ/ปุ่ม -->
          <RabbitBlob class="pointer-events-none absolute -right-12 -top-14 h-[150px] w-[150px] rotate-180 text-moon-cream" />
          <RabbitBlob class="pointer-events-none absolute -bottom-10 -left-8 h-[120px] w-[120px] -rotate-[14deg] text-moon-lavender-soft" />
          <RabbitBlob class="pointer-events-none absolute -bottom-12 -right-6 h-[110px] w-[110px] rotate-[10deg] text-moon-pink" />

          <div v-if="loading" class="relative flex h-[360px] items-center justify-center text-sm text-moon-muted">
            กำลังโหลด...
          </div>

          <div v-else class="relative flex flex-col items-center">
            <!-- รูปโปรไฟล์ + ดินสอ (ดินสอแบบเดียวกับหน้า /profile-photo) -->
            <div class="relative h-[132px] w-[132px]">
              <div class="h-full w-full overflow-hidden rounded-full border-4 border-moon-card bg-moon-lavender-soft shadow-sm">
                <img v-if="profile?.profile_image_url" :src="profile.profile_image_url" alt="" class="h-full w-full object-cover">
                <div v-else class="flex h-full w-full items-center justify-center">
                  <FaIcon name="user" class="h-[48%] w-[48%] text-moon-lavender" />
                </div>
              </div>
              <NuxtLink
                to="/profile-photo?mode=edit"
                aria-label="แก้ไขรูปโปรไฟล์และชื่อเล่น"
                class="absolute bottom-0 right-0 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-moon-ink text-moon-on-ink shadow-[0_2px_6px_rgba(0,0,0,0.25)] transition active:scale-95"
              >
                <FaIcon name="pencil" class="h-[18px] w-[18px]" />
              </NuxtLink>
            </div>

            <p class="mt-4 max-w-full truncate text-2xl font-semibold text-moon-ink">
              {{ profile?.nickname || 'ยังไม่ได้ตั้งชื่อ' }}
            </p>

            <div class="mt-4 flex w-full flex-col">
              <div
                v-for="field in fields"
                :key="field.label"
                class="flex items-center gap-3 border-b-2 border-dashed border-moon-period-predicted/60 py-2"
              >
                <span class="w-24 text-xs font-normal text-moon-muted">{{ field.label }}</span>
                <span class="flex-1 text-sm font-semibold text-moon-ink">{{ field.value }}</span>
                <NuxtLink
                  :to="field.to"
                  :aria-label="field.aria"
                  class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-moon-ink text-moon-on-ink transition active:scale-95"
                >
                  <FaIcon name="pencil" class="h-3.5 w-3.5" />
                </NuxtLink>
              </div>
            </div>

            <button
              type="button"
              class="mt-6 w-full cursor-pointer rounded-3xl border-2 border-moon-pink bg-moon-card px-4 py-[11px] text-base font-semibold text-moon-ink transition active:scale-[0.98] disabled:opacity-60"
              :disabled="loggingOut"
              @click="logout"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>
      </div>

      <!-- แถวชวนติดตั้งแอป: อยู่ท้ายเนื้อหา เหนือ BottomNav (แสดงเมื่อยังไม่ได้ติดตั้ง ไม่ผูกกับการปิดการ์ดที่หน้า Home) -->
      <InstallBanner variant="row" class="mt-8" />
    </div>

    <BottomNav active="none" />
  </div>
</template>
