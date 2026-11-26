<script setup lang="ts">
const onboarding = useOnboardingStore()

const days = Array.from({ length: 31 }, (_, i) => i + 1)
const thaiMonths = THAI_MONTHS
const currentYearBE = new Date().getFullYear() + 543
const years = Array.from({ length: 100 }, (_, i) => currentYearBE - 99 + i)

const today = new Date()
const dayIndex = ref(today.getDate() - 1)
const monthIndex = ref(today.getMonth())
const yearIndex = ref(Math.max(years.indexOf(currentYearBE - 20), 0))

const isEdit = useProfileEditMode()
const saving = ref(false)
const errorMessage = ref('')

// โหมดแก้ไข: ตั้งวงล้อเป็นวันเกิดปัจจุบันที่บันทึกไว้
onMounted(async () => {
  if (!isEdit.value) return
  const profile = await fetchMyProfile<{ birth_date: string | null }>('birth_date')
  const match = profile?.birth_date?.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return
  dayIndex.value = Math.max(days.indexOf(Number(match[3])), 0)
  monthIndex.value = Number(match[2]) - 1
  yearIndex.value = Math.max(years.indexOf(Number(match[1]) + 543), 0)
})

async function next() {
  // โปรเจกต์เปิด noUncheckedIndexedAccess: อ่านค่าจากลิสต์ด้วย [index] จะได้ "ตัวเลข หรือ undefined"
  // จึงใส่ค่าสำรอง (??) กันไว้ให้ TypeScript หายแดง (ปกติวงล้อไม่เลือกเกินลิสต์อยู่แล้ว)
  const day = days[dayIndex.value] ?? 1
  const yearBE = years[yearIndex.value] ?? currentYearBE - 20
  const iso = thaiDateToIso(day, monthIndex.value, yearBE)

  if (isEdit.value) {
    if (saving.value) return
    saving.value = true
    errorMessage.value = ''
    try {
      await updateMyProfile({ birth_date: iso })
      onboarding.birthDate = iso
      await navigateTo(PROFILE_PAGE)
    } catch (err) {
      console.error('[step-3] update failed:', err)
      errorMessage.value = err instanceof Error ? err.message : 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง'
    } finally {
      saving.value = false
    }
    return
  }

  onboarding.birthDate = iso
  navigateTo('/onboarding/step-4')
}
</script>

<template>
  <div class="relative flex min-h-dvh flex-col bg-gradient-to-b from-moon-bg to-moon-bg-end">
    <button
      v-if="isEdit"
      type="button"
      class="absolute left-6 top-14 z-20 text-base font-medium text-moon-muted transition-opacity duration-100 active:opacity-50"
      @click="navigateTo(PROFILE_PAGE)"
    >
      ยกเลิก
    </button>

    <div class="flex flex-1 flex-col px-6 pt-24">
      <h1 class="text-left text-2xl font-semibold text-moon-ink">
        โปรดบันทึกวันเกิดของคุณ
      </h1>
      <p class="mt-0.5 text-center text-base font-normal text-moon-muted">
        วัน / เดือน / ปี เกิดของคุณ
      </p>
    </div>

    <!-- วงล้อ 3 คอลัมน์: อยู่กึ่งกลางจอ สูง 300px (5 แถว x 60px) กึ่งกลางคอลัมน์ = 78 / 190 / 302 px จากขอบกล่อง (เดือนอยู่กลางจอพอดี วัน-ปีห่างจากเดือนเท่ากันข้างละ 112px) -->
    <div class="absolute inset-x-6 top-1/2 h-[300px] -translate-y-1/2">
      <div class="absolute left-[calc(50%-112px)] top-0 -translate-x-1/2">
        <WheelPicker v-model="dayIndex" :items="days" width="w-24" />
      </div>
      <div class="absolute left-1/2 top-0 -translate-x-1/2">
        <WheelPicker v-model="monthIndex" :items="thaiMonths" width="w-[124px]" />
      </div>
      <div class="absolute left-[calc(50%+112px)] top-0 -translate-x-1/2">
        <WheelPicker v-model="yearIndex" :items="years" width="w-24" />
      </div>
    </div>

    <div class="px-9 pb-[calc(2.4rem+env(safe-area-inset-bottom))]">
      <p v-if="errorMessage" class="mb-2 text-center text-xs font-normal text-moon-error">
        {{ errorMessage }}
      </p>
      <BaseButton :label="isEdit ? 'บันทึก' : undefined" :loading="saving" @click="next" />
    </div>

    <LoadingOverlay v-if="saving" text="กำลังบันทึก..." />
  </div>
</template>
