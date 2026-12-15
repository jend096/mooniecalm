<script setup lang="ts">
// ===== การ์ดอ่านวิธีทำคู่มือ (app/components/GuideDetailDialog.vue) =====
// ใช้ 2 ที่: หน้าคู่มือ (กด "เลือกอันนี้" แล้วเด้งขึ้นมา) และหน้าเช็คอิน (กดอ่านซ้ำ) -> ได้การ์ดหน้าตาเดียวกัน
// คอมโพเนนต์นี้แค่โชว์ แล้วส่งสัญญาณ "close" เมื่อกดปุ่มหรือกดพื้นที่ว่างข้างนอกกล่อง
// ว่าปิดแล้วจะไปไหน (เช่น ไปหน้าเช็คอิน) ให้หน้าที่เรียกใช้เป็นคนตัดสินใจเอง
const props = defineProps<{
  title: string // ชื่อคู่มือ
  shortDescription?: string | null // คำอธิบายสั้นๆ
  steps: string[] // ขั้นตอนที่แยกเป็นข้อๆ แล้ว (ใช้ splitSteps)
  recommended?: boolean // true = โชว์ป้าย "แนะนำสำหรับคุณ" (คู่มือนี้ตรงกับเป้าหมายของผู้ใช้)
  buttonLabel: string // ชื่อปุ่ม เช่น "ถัดไป" หรือ "ปิด"
  guideCode?: string | null // รหัสคู่มือ (guide_code) ไว้เลือกภาพประกอบ chibi ไม่ส่ง/ไม่อยู่ในตาราง = ไม่โชว์บล็อกรูป
}>()

const emit = defineEmits<{
  close: [] // กดปุ่ม หรือกดพื้นที่ว่าง
}>()

// ===== ภาพประกอบ chibi =====
// รูปอยู่ที่ /guide/chibi/<guide_code>/pose1.svg และ pose2.svg (ประคบร้อนมีแค่ pose1.svg)
// arrow = พิกัด path ของลูกศรในกรอบ 332x190 (SVG path d) ว่าง/ไม่ใส่ = ท่านั้นไม่มีลูกศร
// พิกัดลูกศรด้านล่างประมาณจากรูปแต่ละท่า (กรอบ 332x190) ถ้าตำแหน่งไม่ตรงใจ แก้ค่า arrow ได้เลย
interface GuidePose { arrow?: string }
interface GuideVisual {
  label: string // ใช้ทำ alt ภาษาไทย เช่น "ท่ายืดแมว-วัว ท่าที่ 1"
  animated: boolean // false = รูปนิ่งไม่มีลูกศรและไม่มีแอนิเมชัน
  poses: GuidePose[]
}
const GUIDE_VISUALS: Record<string, GuideVisual> = {
  heat_pack: { label: 'ท่าประคบร้อน', animated: false, poses: [{}] },
  cat_cow_stretch: { label: 'ท่ายืดแมว-วัว', animated: true, poses: [{ arrow: 'M182 44 Q216 22 252 58' }, { arrow: 'M165 34 Q210 24 234 56' }] },
  breathing_exercise: { label: 'ท่าฝึกหายใจ', animated: true, poses: [{ arrow: 'M262 140 C274 120 274 96 262 74' }, { arrow: 'M262 74 C274 96 274 120 262 140' }] },
  childs_pose: { label: 'ท่าเด็ก', animated: true, poses: [{ arrow: 'M224 34 Q276 46 288 104' }, { arrow: 'M276 126 Q288 70 226 48' }] },
  supine_twist: { label: 'ท่าบิดตัวนอนหงาย', animated: true, poses: [{ arrow: 'M252 38 Q202 8 150 46' }, { arrow: 'M160 20 Q216 2 262 36' }] },
  // กดจุด SP6: ท่า 1 ไม่มีลูกศร ท่า 2 เป็นลูกศรโค้งวนเป็นวง
  acupressure_sp6: { label: 'ท่ากดจุด SP6', animated: true, poses: [{}, { arrow: 'M165 92 A28 28 0 1 1 137 120' }] }
}

const visual = computed(() => (props.guideCode ? GUIDE_VISUALS[props.guideCode] ?? null : null))
const poseSrc = (i: number) => `/guide/chibi/${props.guideCode}/pose${i + 1}.svg`
const poseAlt = (i: number) => `${visual.value?.label ?? ''} ท่าที่ ${i + 1}`

// โหลดรูปล่วงหน้า: ครบทุกท่าถึงจะโชว์บล็อก ถ้าไฟล์ยังไม่มี/โหลดไม่ได้ ซ่อนทั้งบล็อกไม่ให้เหลือช่องว่างหรือรูปแตก
const imagesReady = ref(false)
let preloadToken = 0
watch(visual, (v) => {
  const token = ++preloadToken
  imagesReady.value = false
  if (!v || !import.meta.client) return
  let loaded = 0
  v.poses.forEach((_, i) => {
    const img = new Image()
    img.onload = () => { if (token === preloadToken && ++loaded === v.poses.length) imagesReady.value = true }
    img.src = poseSrc(i)
  })
}, { immediate: true })
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-moon-ink/30 px-6" @click.self="emit('close')">
    <div class="relative flex max-h-[85dvh] w-full max-w-[380px] flex-col overflow-hidden rounded-[24px] bg-moon-card px-6 pb-6 pt-7 text-moon-ink shadow-[0_25px_50px_rgba(0,0,0,0.25)]">
      <!-- ลายครีมจางๆ ด้านหลัง (รูปหัวกระต่ายตามฟิกม่า) -->
      <RabbitBlob class="pointer-events-none absolute right-[-48px] top-[95px] h-[190px] w-[190px] text-moon-cream" />

      <div class="relative min-h-0 flex-1 overflow-y-auto">
        <!-- ชื่อคู่มือ (ซ้าย) + ป้ายแนะนำ (ชิดขวา) อยู่บรรทัดเดียวกัน -->
        <div class="flex items-start justify-between gap-2">
          <p class="min-w-0 text-lg font-semibold leading-[26px]">{{ title }}</p>
          <RecommendBadge v-if="recommended" large class="mt-[2px]" />
        </div>
        <p v-if="shortDescription" class="mt-1 text-base font-medium text-moon-muted">{{ shortDescription }}</p>

        <!-- ภาพประกอบ chibi: กว้างเต็มการ์ด สูง 190px (ออกแบบ 332x190) ไม่มีในตาราง/ไฟล์ยังไม่มี = ไม่โชว์บล็อก -->
        <div v-if="visual && imagesReady" class="gd-stage relative mt-3 h-[190px] w-full overflow-hidden">
          <div
            v-for="(pose, i) in visual.poses"
            :key="i"
            class="gd-layer absolute inset-0"
            :class="[visual.animated ? 'is-anim' : '', i === 1 ? 'is-b' : 'is-a']"
          >
            <img :src="poseSrc(i)" :alt="poseAlt(i)" class="h-full w-full object-contain" draggable="false">
            <!-- ลูกศร: path แยกจากรูปตัวละคร วาดทีละส่วนด้วย mask (pathLength=1) แล้วเส้นประอยู่ใต้ mask -->
            <svg
              v-if="visual.animated && pose.arrow"
              class="gd-arrow absolute inset-0 h-full w-full"
              viewBox="0 0 332 190"
              preserveAspectRatio="xMidYMid meet"
              aria-hidden="true"
            >
              <defs>
                <mask :id="`gd-mask-${i}`" maskUnits="userSpaceOnUse" x="0" y="0" width="332" height="190">
                  <path class="gd-reveal" :d="pose.arrow" pathLength="1" fill="none" stroke="#fff" stroke-width="10" />
                </mask>
              </defs>
              <g :mask="`url(#gd-mask-${i})`">
                <path class="gd-dash" :d="pose.arrow" fill="none" stroke="#FF6E8A" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="5 5" />
              </g>
              <!-- หัวลูกศรวิ่งนำที่ปลายเส้นที่วาดไปถึง -->
              <g class="gd-head" :style="{ offsetPath: `path('${pose.arrow}')` }">
                <path d="M-4,-4 L1,0 L-4,4" fill="none" stroke="#FF6E8A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
              </g>
            </svg>
          </div>
        </div>

        <p class="mt-3 text-sm">วิธีใช้</p>
        <ol class="mt-1 flex flex-col gap-2 text-sm leading-[23px]">
          <li v-for="(line, i) in steps" :key="i">{{ i + 1 }}. {{ line }}</li>
        </ol>

        <p class="mt-6 rounded-2xl bg-moon-coral/10 p-[10px] text-xs leading-[20px] text-moon-ink/80">
          เป็นคำแนะนำทั่วไปเพื่อบรรเทาอาการเบื้องต้น ผลของแต่ละคนไม่เหมือนกัน ไม่ใช่การวินิจฉัยหรือแทนคำแนะนำของแพทย์
        </p>
      </div>

      <button
        type="button"
        class="btn-primary relative mt-5 w-full"
        @click="emit('close')"
      >
        {{ buttonLabel }}
      </button>
    </div>
  </div>
</template>

<style scoped>
/* ===== แอนิเมชันสลับท่า 1 <-> ท่า 2 =====
   รอบต่อท่า 1.87s = ค้างเฟรม0 0.4 + ลูกศรยาว 3 เฟรม 0.39 + เต็มเส้น 0.18 + ค้างโชว์ 0.6 + cross-fade 0.3
   2 ท่า = 3.74s ท่า 2 ใช้คีย์เฟรมเดียวกันแต่เลื่อนไปครึ่งรอบ (animation-delay ติดลบ) */
.gd-layer { --gd-delay: 0s; }
.gd-layer.is-b { --gd-delay: -1.87s; }
/* ค่าเริ่มต้น = ภาพนิ่งลูกศรเต็มเส้น (ใช้กับรูปนิ่งและโหมดลดการเคลื่อนไหว) */
.gd-layer.is-anim.is-b { opacity: 0; }
.gd-reveal { stroke-dasharray: 1 1; stroke-dashoffset: 0; }
.gd-head { offset-distance: 100%; offset-rotate: auto; }

@media (prefers-reduced-motion: no-preference) {
  .gd-layer.is-anim { animation: gd-swap 3.74s linear infinite; animation-delay: var(--gd-delay); }
  .gd-layer.is-anim.is-b { opacity: 1; }
  .gd-reveal { stroke-dashoffset: 1; animation: gd-draw 3.74s linear infinite; animation-delay: var(--gd-delay); }
  .gd-head { opacity: 0; animation: gd-head 3.74s linear infinite, gd-head-show 3.74s linear infinite; animation-delay: var(--gd-delay); }
  .gd-dash { animation: gd-march 3.74s linear infinite; animation-delay: var(--gd-delay); }
}

/* สลับภาพ: เต็ม -> ค้างจนครบ 1.57s -> จางออก 0.3s -> ซ่อน -> จางเข้า 0.3s ก่อนเริ่มรอบใหม่ */
@keyframes gd-swap {
  0%, 41.98% { opacity: 1; }
  50%, 91.98% { opacity: 0; }
  100% { opacity: 1; }
}
/* วาดเส้น: ซ่อน 0.4s -> 35% / 60% / 85% เฟรมละ 0.13s -> เต็ม 0.18s -> ค้าง (วาดต่อเนื่อง ไม่กระโดดเป็นขั้น) */
@keyframes gd-draw {
  0%, 10.7% { stroke-dashoffset: 1; }
  14.17% { stroke-dashoffset: 0.65; }
  17.65% { stroke-dashoffset: 0.4; }
  21.12% { stroke-dashoffset: 0.15; }
  25.94%, 50% { stroke-dashoffset: 0; }
  50.01%, 100% { stroke-dashoffset: 1; }
}
/* หัวลูกศรวิ่งตามปลายเส้นที่วาด */
@keyframes gd-head {
  0%, 10.7% { offset-distance: 0%; }
  14.17% { offset-distance: 35%; }
  17.65% { offset-distance: 60%; }
  21.12% { offset-distance: 85%; }
  25.94%, 100% { offset-distance: 100%; }
}
@keyframes gd-head-show {
  0%, 10.7% { opacity: 0; }
  10.8%, 50% { opacity: 1; }
  50.01%, 100% { opacity: 0; }
}
/* เส้นประเดินเบาๆ ตั้งแต่เฟรม 4 ถึงจบเฟรม 5 */
@keyframes gd-march {
  0%, 21.12% { stroke-dashoffset: 0; }
  41.98%, 100% { stroke-dashoffset: -10; }
}
</style>
