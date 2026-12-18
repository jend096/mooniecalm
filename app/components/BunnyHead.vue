<script setup lang="ts">
// ===== หัวกระต่ายลอยตกแต่ง (app/components/BunnyHead.vue) =====
// ใช้แทนประกายดาว 4 แฉก (ฟรุ้งฟริ้ง) ตามฟิกม่า Section 7 หน้า index (ชั้น "bunny-head (lavender)")
// รูปทรง 3 แบบส่งออกจากฟิกม่าตรงๆ (หมุนมุมต่างกัน) ใช้สลับกันให้ดูไม่ซ้ำ
// สีตามตัวอักษรรอบข้าง (ใส่ class text-moon-xxx หรือ style color ที่ตัวคอมโพเนนต์) เหมือนที่ประกายดาวเคยใช้
// height = ความสูงเป็น px (ไม่ใส่ = ขนาดเดิมในฟิกม่า) ความกว้างคำนวณตามสัดส่วนให้เอง
// รูปทรงเก็บที่ ~/utils/bunny-shapes.ts (auto-import) ที่เดียว ส่วนนี้แค่เอามาวาด
const props = withDefaults(defineProps<{ variant?: 'a' | 'b' | 'c', height?: number }>(), { variant: 'a', height: undefined })

const shape = computed(() => BUNNY_SHAPES[props.variant])
const heightPx = computed(() => props.height ?? shape.value.h)
const widthPx = computed(() => (heightPx.value * shape.value.w) / shape.value.h)
</script>

<template>
  <svg
    :viewBox="`0 0 ${shape.w} ${shape.h}`"
    :style="{ width: `${widthPx}px`, height: `${heightPx}px` }"
    fill="currentColor"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="shape.d" />
  </svg>
</template>
