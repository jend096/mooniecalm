<script setup lang="ts">
// ===== กรอบวงล้อมาตรฐานของทุกหน้า onboarding (app/components/WheelGroup.vue) =====
// ใช้กรอบเดียวกันทุกหน้า: กว้างเต็มจอเว้นขอบ 24px (ตรงกับขอบซ้าย-ขวาของหัวข้อ) สูง 300px อยู่กึ่งกลางจอ
// แบ่งคอลัมน์ด้วย CSS grid ตามสัดส่วน cols (ใส่ WheelPicker ที่ width="w-full" เรียงเป็นลูกๆ)
//   วันเกิด:            cols="1fr 1.8fr 1fr"  (เดือนกว้างกว่า ให้ "พฤศจิกายน" ไม่โดนตัดขอบ)
//   น้ำหนัก/ส่วนสูง:    cols="1fr 1fr"
//   ระยะเวลาประจำเดือน: cols="1fr"
defineProps<{ cols: string }>()
</script>

<template>
  <div
    class="absolute inset-x-6 top-1/2 grid h-[300px] -translate-y-1/2 items-start"
    :style="{ gridTemplateColumns: cols }"
  >
    <!-- แถบไฮไลต์แถวที่เลือก: อยู่กลางกรอบ (แถวที่ 3 จาก 5 แถว สูง 60px = ตรงกับ ITEM_HEIGHT ของ WheelPicker) คาดรองหลังทุกคอลัมน์
         สี = token ชมพู (bg-moon-pink) โปร่ง 50% / อยากให้เข้ม-จางลงแก้เลข /50 / -z-10 = อยู่หลังตัวเลขทั้งหมด -->
    <div
      class="pointer-events-none absolute inset-x-0 top-[120px] -z-10 h-[60px] rounded-2xl bg-moon-pink/50"
      aria-hidden="true"
    />
    <slot />
  </div>
</template>
