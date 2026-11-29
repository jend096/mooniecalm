<script setup lang="ts">
// ===== ชีตบอกวิธีติดตั้งแอป (app/components/InstallSheet.vue) =====
// เด้งขึ้นจากด้านล่างเฉพาะตอนผู้ใช้กดปุ่มติดตั้ง และเบราว์เซอร์ไม่มีหน้าต่างติดตั้งให้เรียกเอง
// ตัวเปิด/ปิดชีตอยู่ที่ component แม่ (InstallBanner) ที่นี่แค่แสดงผลแล้วส่งสัญญาณ close กลับ
// รูปแบบเดียวกับ PeriodDaySheet (พื้นหลังมืดกดปิดได้ + แผ่นขาวมุมบนโค้ง 24)
defineProps<{
  ios: boolean // true = iPhone/iPad (ขั้นตอนของ Safari) / false = เบราว์เซอร์อื่น
  inApp?: boolean // true = เปิดอยู่ในเบราว์เซอร์ของแอป LINE / Facebook / Instagram (ติดตั้งจากตรงนั้นไม่ได้)
}>()
const emit = defineEmits<{ close: [] }>()

const IOS_STEPS = [
  'กดปุ่ม “แชร์” (สี่เหลี่ยมมีลูกศรชี้ขึ้น) ที่แถบด้านล่างของ Safari',
  'เลื่อนหาแล้วกด “เพิ่มลงในหน้าจอโฮม”',
  'กด “เพิ่ม” ที่มุมขวาบน จะมีไอคอนกระต่ายอยู่บนหน้าจอ'
]
const OTHER_STEPS = [
  'เปิดเมนูของ Browser (ปุ่มจุดสามจุด)',
  'เลือก “ติดตั้งแอป” หรือ “เพิ่มลงหน้าจอหลัก”',
  'กดยืนยันตามขั้นตอนของ Browser'
]
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-end bg-moon-ink/30"
    @click.self="emit('close')"
  >
    <div
      class="flex w-full flex-col gap-4 rounded-t-[24px] bg-moon-card px-6 pb-[calc(2.25rem+env(safe-area-inset-bottom))] pt-3 text-moon-ink"
      role="dialog"
      aria-modal="true"
    >
      <!-- ขีดจับด้านบน (Figma ใช้สีเทา #D9D9D9 ตรงกับ moon-placeholder พอดี) -->
      <div class="mx-auto h-1 w-10 rounded-sm bg-moon-placeholder" />

      <h2 class="text-xl font-semibold">{{ ios ? 'ติดตั้งแอปบน iPhone' : 'ติดตั้งแอปบนเครื่อง' }}</h2>

      <!-- ข้อความที่เพิ่มเอง (ไม่มีใน Figma): โชว์เฉพาะตอนเปิดในแอปอื่น ใช้สไตล์ข้อความเดิมของชีต -->
      <p v-if="inApp" class="text-sm font-normal text-moon-ink">ตอนนี้เปิดอยู่ในแอปอื่น (เช่น ไลน์หรือเฟซบุ๊ก) ให้เปิดลิงก์นี้ในเบราว์เซอร์ (Safari หรือ Chrome) ก่อน จึงจะติดตั้งได้</p>

      <!-- ขั้นตอน 1-3: วงกลมเลขสีชมพู + ข้อความ -->
      <div
        v-for="(step, i) in (ios ? IOS_STEPS : OTHER_STEPS)"
        :key="step"
        class="flex items-start gap-3"
      >
        <span class="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-moon-pink text-[15px] font-semibold">{{ i + 1 }}</span>
        <p class="min-w-0 flex-1 text-[15px] font-normal">{{ step }}</p>
      </div>

      <!-- หมายเหตุ (เฉพาะ iPhone ตามที่กำหนดข้อความใหม่) -->
      <p v-if="ios" class="text-xs font-normal text-moon-muted">ถ้าไม่เห็นตัวเลือก ให้ลองเปิดจาก Safari</p>

      <BaseButton label="เข้าใจแล้ว" @click="emit('close')" />
    </div>
  </div>
</template>
