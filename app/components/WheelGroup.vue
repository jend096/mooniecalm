<script setup lang="ts">
// ===== กรอบวงล้อมาตรฐานของทุกหน้า onboarding (app/components/WheelGroup.vue) =====
// ใช้กรอบเดียวกันทุกหน้า: กว้างเต็มจอเว้นขอบ 24px (ตรงกับขอบซ้าย-ขวาของหัวข้อ) สูง 300px อยู่กึ่งกลางจอ
// แบ่งคอลัมน์ด้วย CSS grid ตามสัดส่วน cols (ใส่ WheelPicker ที่ width="w-full" เรียงเป็นลูกๆ)
//   วันเกิด:            cols="0.85fr 1.9fr 1.15fr"  (เดือนกว้างสุด ให้ "พฤศจิกายน" ไม่โดนตัดขอบ / ปี 4 หลักกว้างกว่าวัน 2 หลัก)
//   น้ำหนัก/ส่วนสูง:    cols="1fr 1fr"
//   ระยะเวลาประจำเดือน: cols="1fr"
defineProps<{ cols: string }>()
</script>

<template>
  <div
    class="absolute inset-x-6 top-1/2 grid h-[300px] -translate-y-1/2 items-start"
    :style="{ gridTemplateColumns: cols }"
  >
    <slot />
  </div>
</template>
