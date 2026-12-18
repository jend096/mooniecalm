<script setup lang="ts">
// ===== พื้นหลังแบรนด์ (ใช้ร่วมกันทุกหน้า) แก้ที่ไฟล์นี้ที่เดียว ทุกหน้าเปลี่ยนตาม =====
// มี 3 ชั้น เปิด/ปิดแต่ละชั้นด้วย prop
//   1) พื้นไล่เฉดสี ขาว -> ครีม -> ชมพูอ่อน (gradient, เปิดเป็นค่าเริ่มต้น)
//   2) กระต่ายลอยจางๆ (เปิดเสมอ นี่คือตัวแทนประกายดาวเดิมทั้งแอป ตามฟิกม่า Section 7)
//   3) ฉากเมฆซ้าย/ขวา + พื้นพระจันทร์ล่าง (scenery, ปิดเป็นค่าเริ่มต้น ใช้เฉพาะหน้า index)
// วิธีใช้
//   หน้า index                  <BrandBackdrop scenery />
//   หน้า signup / loading       <BrandBackdrop />
//   หน้า home / profile (มีพื้นหลังของตัวเองอยู่แล้ว)  <BrandBackdrop :gradient="false" fixed />
// fixed = ตรึงกับจอ ไม่เลื่อนตามหน้า (ค่าเริ่มต้นวางตามกรอบหน้า ต้องมี position: relative และ overflow: hidden)
// หน้าที่เรียกใช้ซ่อน/เล่นอนิเมชันชั้นตกแต่งได้ด้วย :deep(.backdrop-deco)
// เนื้อหาของหน้าต้องมี z-index สูงกว่า 0

withDefaults(defineProps<{
  gradient?: boolean
  scenery?: boolean
  fixed?: boolean
}>(), { gradient: true, scenery: false, fixed: false })

// กระต่ายลอย 12 ตัว: ตำแหน่งเป็น % ของจอ, op = ความเข้มสูงสุด, dur/delay = วินาที
const bunnies = [
  { left: '4%', top: '6%', size: 22, dur: 9, delay: 0, color: 'text-moon-coral', op: 0.4 },
  { left: '90%', top: '5%', size: 16, dur: 8, delay: 1.5, color: 'text-moon-lavender', op: 0.6 },
  { left: '50%', top: '3%', size: 9, dur: 7, delay: 3.4, color: 'text-moon-period-predicted', op: 0.5 },
  { left: '8%', top: '30%', size: 14, dur: 8, delay: 2.6, color: 'text-moon-period-predicted', op: 0.5 },
  { left: '92%', top: '28%', size: 26, dur: 11, delay: 0.8, color: 'text-moon-coral', op: 0.35 },
  { left: '3%', top: '48%', size: 18, dur: 10, delay: 4.2, color: 'text-moon-lavender', op: 0.6 },
  { left: '94%', top: '50%', size: 11, dur: 7, delay: 2.2, color: 'text-moon-coral', op: 0.5 },
  { left: '6%', top: '68%', size: 24, dur: 11, delay: 2.8, color: 'text-moon-coral', op: 0.35 },
  { left: '91%', top: '70%', size: 14, dur: 8, delay: 0.4, color: 'text-moon-lavender', op: 0.6 },
  { left: '12%', top: '88%', size: 10, dur: 7, delay: 3.6, color: 'text-moon-lavender', op: 0.6 },
  { left: '86%', top: '90%', size: 20, dur: 9, delay: 1.9, color: 'text-moon-period-predicted', op: 0.5 },
  { left: '48%', top: '94%', size: 8, dur: 8, delay: 4.6, color: 'text-moon-coral', op: 0.5 }
]
</script>

<template>
  <div class="backdrop" :class="{ 'is-fixed': fixed }" aria-hidden="true">
    <div v-if="gradient" class="backdrop-bg" />
    <div class="backdrop-deco">
      <template v-if="scenery">
        <img class="cloud cloud-left" src="/brand/index-cloud.svg" alt="" draggable="false">
        <img class="cloud cloud-right" src="/brand/index-cloud.svg" alt="" draggable="false">
      </template>
      <BunnyHead
        v-for="(s, i) in bunnies"
        :key="i"
        :variant="bunnyVariant(i)"
        :height="s.size * BUNNY_HEIGHT_RATIO"
        class="ambient"
        :class="s.color"
        :style="{ left: s.left, top: s.top, '--op': s.op, animationDuration: `${s.dur}s`, animationDelay: `${s.delay}s` }"
      />
      <div v-if="scenery" class="moon-ground">
        <img class="moon-ground-bg" src="/brand/index-moon.svg" alt="" draggable="false">
        <img class="crater crater-1" src="/brand/index-crater-1.svg" alt="" draggable="false">
        <img class="crater crater-2" src="/brand/index-crater-2.svg" alt="" draggable="false">
        <img class="crater crater-3" src="/brand/index-crater-3.svg" alt="" draggable="false">
        <svg class="moon-spark" viewBox="0 0 20 20" fill="var(--color-coral)">
          <path d="M10 0C10.778 5.889 14.111 9.222 20 10C14.111 10.778 10.778 14.111 10 20C9.222 14.111 5.889 10.778 0 10C5.889 9.222 9.222 5.889 10 0Z" />
        </svg>
      </div>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.backdrop.is-fixed {
  position: fixed;
}

/* ไล่เฉดตามฟิกม่า Section 7: ขาว -> ครีมอ่อน -> ชมพูอ่อน (ทุกสีมาจากโทเค็น) */
.backdrop-bg {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, var(--color-card) 0%, color-mix(in srgb, var(--color-pink-soft) 40%, var(--color-card)) 30.4%, color-mix(in srgb, var(--color-pink-soft) 70%, var(--color-card)) 53.5%, var(--color-pink-soft) 84.1%, var(--color-pink-soft) 100%);
}

.backdrop-deco {
  position: absolute;
  inset: 0;
}

/* กระต่ายลอย: ค่อยๆ ปรากฏ หมุนเบาๆ ลอยขึ้น แล้วจางหาย แต่ละตัวเริ่มไม่พร้อมกัน */
.ambient {
  position: absolute;
  opacity: 0;
  animation-name: ambient-float;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
}

@keyframes ambient-float {
  0% {
    opacity: 0;
    transform: translateY(0) scale(0.5) rotate(0deg);
  }
  30%,
  70% {
    opacity: var(--op);
  }
  100% {
    opacity: 0;
    transform: translateY(-60px) scale(1) rotate(70deg);
  }
}

/* เมฆซ้าย/ขวา: ตำแหน่งตามฟิกม่า (ซ้ายโผล่ออกนอกจอ -66px, ขวาโผล่ออกนอกจอ ~77px) นับจากขอบล่างของหน้า */
.cloud {
  position: absolute;
  z-index: 0;
  width: 223.22px;
  height: 119.87px;
  max-width: none;
  pointer-events: none;
  user-select: none;
  -webkit-user-drag: none;
}

.cloud-left {
  bottom: 320px; /* ฟิกม่า: เมฆซ้ายอยู่เหนือขอบล่าง 296px แล้วขยับขึ้นอีก 24px */
  left: -66px;
}

.cloud-right {
  bottom: 239px; /* ฟิกม่า: เมฆขวาอยู่เหนือขอบล่าง 215px แล้วขยับขึ้นอีก 24px */
  right: -77.2px;
}

/* พื้นพระจันทร์ชิดขอบล่าง (กว้าง 428 x สูง 245 ตามฟิกม่า วางกลางจอ) หลุมกับประกายวางตามพิกัดในฟิกม่า (นับจากมุมซ้ายบนของพื้น) */
.moon-ground {
  position: absolute;
  bottom: -36px; /* ฟิกม่าชิดขอบล่างพอดี (0) ขยับลง 36px ให้พระจันทร์เล็กลงในจอ */
  left: 50%;
  z-index: 0;
  width: 428px;
  height: 245px;
  transform: translateX(-50%);
  pointer-events: none;
}

.moon-ground-bg,
.crater {
  position: absolute;
  max-width: none;
  user-select: none;
  -webkit-user-drag: none;
}

.moon-ground-bg {
  top: 0;
  left: 0;
  width: 428px;
  height: 245px;
}

.crater-1 {
  top: 79px;
  left: 46px;
  width: 61px;
  height: 61px;
}

.crater-2 {
  top: 51px;
  left: 311px;
  width: 32px;
  height: 32px;
}

.crater-3 {
  top: 172px;
  left: 81px;
  width: 21px;
  height: 21px;
}

.moon-spark {
  position: absolute;
  top: 23px;
  left: 394px;
  width: 14px;
  height: 14px;
  opacity: 0.8;
  animation: spark-twinkle 3.2s ease-in-out infinite;
}

@keyframes spark-twinkle {
  0%,
  100% {
    opacity: 0.8;
    transform: scale(1) rotate(0deg);
  }
  50% {
    opacity: 0.4;
    transform: scale(0.8) rotate(18deg);
  }
}

/* คนที่ตั้งค่าลดการเคลื่อนไหว: กระต่ายนิ่งๆ ไม่ขยับ ประกายบนพระจันทร์ไม่กะพริบ */
@media (prefers-reduced-motion: reduce) {
  .ambient {
    animation: none;
    opacity: 0.25;
  }
  .moon-spark {
    animation: none;
  }
}
</style>
