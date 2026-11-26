<script setup lang="ts">
const onboarding = useOnboardingStore()

const weights = Array.from({ length: 121 }, (_, i) => i + 30) // 30-150 kg
const heights = Array.from({ length: 121 }, (_, i) => i + 100) // 100-220 cm

const weightIndex = ref(Math.max(weights.indexOf(55), 0))
const heightIndex = ref(Math.max(heights.indexOf(160), 0))

const isEdit = useProfileEditMode()
const saving = ref(false)
const errorMessage = ref('')

// โหมดแก้ไข: ตั้งวงล้อเป็นน้ำหนัก/ส่วนสูงปัจจุบันที่บันทึกไว้
onMounted(async () => {
  if (!isEdit.value) return
  const profile = await fetchMyProfile<{ weight_kg: number | null, height_cm: number | null }>('weight_kg, height_cm')
  if (profile?.weight_kg != null) weightIndex.value = Math.max(weights.indexOf(Math.round(Number(profile.weight_kg))), 0)
  if (profile?.height_cm != null) heightIndex.value = Math.max(heights.indexOf(Math.round(Number(profile.height_cm))), 0)
})

async function next() {
  // โปรเจกต์เปิด noUncheckedIndexedAccess จึงมองว่า weights[i] อาจเป็น undefined ได้ ใส่ค่าเริ่มต้นไว้ (ปกติไม่ถูกใช้ เพราะวงล้อเลือกได้แค่ค่าในลิสต์)
  const weight = weights[weightIndex.value] ?? 55
  const height = heights[heightIndex.value] ?? 160

  if (isEdit.value) {
    if (saving.value) return
    saving.value = true
    errorMessage.value = ''
    try {
      await updateMyProfile({ weight_kg: weight, height_cm: height })
      onboarding.weightKg = weight
      onboarding.heightCm = height
      await navigateTo(PROFILE_PAGE)
    } catch (err) {
      console.error('[step-4] update failed:', err)
      errorMessage.value = err instanceof Error ? err.message : 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง'
    } finally {
      saving.value = false
    }
    return
  }

  onboarding.weightKg = weight
  onboarding.heightCm = height
  navigateTo('/onboarding/step-5')
}
</script>

<template>
  <div class="relative flex min-h-dvh flex-col bg-gradient-to-b from-moon-bg to-moon-bg-end">
    <button
      v-if="isEdit"
      type="button"
      class="absolute left-6 top-11 z-20 text-base font-medium text-moon-muted transition-opacity duration-100 active:opacity-50"
      @click="navigateTo(PROFILE_PAGE)"
    >
      ยกเลิก
    </button>

    <div class="flex flex-1 flex-col px-6 pt-20">
      <h1 class="text-left text-2xl font-semibold text-moon-ink">
        ตอนนี้คุณน้ำหนักส่วนสูง<br>เท่าไหร่แล้ว?
      </h1>
    </div>

    <!-- วงล้อ 2 คอลัมน์: กึ่งกลางคอลัมน์ 114 / 266 px จากขอบกล่อง (ซ้าย-ขวาสมมาตรรอบกลางจอ) -->
    <div class="absolute inset-x-6 top-1/2 h-[300px] -translate-y-1/2">
      <div class="absolute left-[calc(50%-76px)] top-0 -translate-x-1/2">
        <WheelPicker v-model="weightIndex" :items="weights" unit="kg" width="w-32" />
      </div>
      <div class="absolute left-[calc(50%+76px)] top-0 -translate-x-1/2">
        <WheelPicker v-model="heightIndex" :items="heights" unit="cm" width="w-32" />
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
