<script setup lang="ts">
// ===== ชีตบอกวิธีเปิดแจ้งเตือนที่ถูกปิดไว้ (app/components/PushHowToSheet.vue) =====
// ใช้ตอนผู้ใช้เคยกดไม่อนุญาต เบราว์เซอร์จะไม่ถามอีก ต้องไปเปิดเองที่การตั้งค่า
// รูปแบบเดียวกับ InstallSheet (พื้นหลังมืดกดปิดได้ + แผ่นขาวมุมบนโค้ง 24) ที่นี่แค่แสดงผลแล้วส่งสัญญาณ close กลับ
const emit = defineEmits<{ close: [] }>()

const IOS_STEPS = [
  'เปิด “การตั้งค่า” ของเครื่อง',
  'เลือก “แจ้งเตือน” แล้วเลือก “MoonieCalm”',
  'เปิด “อนุญาตการแจ้งเตือน”'
]
const OTHER_STEPS = [
  'กดไอคอนข้างชื่อเว็บในแถบที่อยู่',
  'เลือก “การตั้งค่าไซต์”',
  'ที่ “การแจ้งเตือน” เลือก “อนุญาต”'
]
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-end bg-moon-ink/30"
    @click.self="emit('close')"
  >
    <div
      class="flex max-h-[90dvh] w-full flex-col gap-4 overflow-y-auto rounded-t-[24px] bg-moon-card px-6 pb-[calc(2.25rem+env(safe-area-inset-bottom))] pt-3 text-moon-ink"
      role="dialog"
      aria-modal="true"
    >
      <div class="mx-auto h-1 w-10 shrink-0 rounded-sm bg-moon-placeholder" />

      <h2 class="text-xl font-semibold">วิธีเปิดแจ้งเตือน</h2>

      <p class="text-sm font-semibold">iPhone ที่ติดตั้งแอปแล้ว</p>
      <div v-for="(step, i) in IOS_STEPS" :key="step" class="flex items-start gap-3">
        <span class="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-moon-pink text-[15px] font-semibold">{{ i + 1 }}</span>
        <p class="min-w-0 flex-1 text-[15px] font-normal">{{ step }}</p>
      </div>

      <p class="mt-2 text-sm font-semibold">Android / คอมพิวเตอร์</p>
      <div v-for="(step, i) in OTHER_STEPS" :key="step" class="flex items-start gap-3">
        <span class="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-moon-pink text-[15px] font-semibold">{{ i + 1 }}</span>
        <p class="min-w-0 flex-1 text-[15px] font-normal">{{ step }}</p>
      </div>

      <p class="text-xs font-normal text-moon-muted">เปิดเสร็จแล้วกลับมาที่แอปอีกครั้ง</p>

      <BaseButton label="เข้าใจแล้ว" @click="emit('close')" />
    </div>
  </div>
</template>
