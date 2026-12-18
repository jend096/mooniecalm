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
// arrows = พิกัด path ของลูกศร (SVG path d) ในกรอบ 332x190 ตรงกับรูป pose1.svg/pose2.svg (ไม่ต้องปรับสเกล)
// ท่าหนึ่งมีได้หลายลูกศร ทิศของ path = จากหางลูกศรไปหาหัวลูกศร / ไม่ใส่ arrows = ท่านั้นไม่มีลูกศร
// พิกัดทั้งหมดตามฟิกม่า
interface GuidePose { arrows?: string[] }
interface GuideVisual {
  label: string // ใช้ทำ alt ภาษาไทย เช่น "ท่ายืดแมว-วัว ท่าที่ 1"
  animated: boolean // false = รูปนิ่งไม่มีลูกศรและไม่มีแอนิเมชัน
  poses: GuidePose[]
}
const GUIDE_VISUALS: Record<string, GuideVisual> = {
  heat_pack: { label: 'ท่าประคบร้อน', animated: false, poses: [{}] },
  cat_cow_stretch: {
    label: 'ท่ายืดแมว-วัว',
    animated: true,
    poses: [
      { arrows: ['M63.3 100.5L79.9 80.6', 'M162.6 26.9L162.6 68.1'] },
      { arrows: ['M172.9 153.5L173.5 123.9', 'M77.7 134L68.5 166.7'] }
    ]
  },
  breathing_exercise: {
    label: 'ท่าฝึกหายใจ',
    animated: true,
    poses: [
      { arrows: [
        'M83.6 82.9L93.3 85.3L102.2 85.2L107.1 84.2L110.9 82.8L115.3 80.5L121.2 76.2',
        'M237.7 87.9L228 90.3L219 90.2L214.1 89.2L210.4 87.8L205.9 85.5L200 81.2',
        'M149.4 135.3L116.9 135.3',
        'M183.1 135.3L213.9 135.3'
      ] },
      { arrows: [
        'M198.1 86.1L207.9 84.5L216.9 84.6L225.8 86.2L234.9 89.5',
        'M122 135.3L160.2 134.7',
        'M216.8 134.7L176.3 134.7',
        'M134 86.7L125 82.3L120.2 81L116.2 80.5L111.2 80.6L107.3 81.3L102.5 82.7L97.3 85'
      ] }
    ]
  },
  childs_pose: {
    label: 'ท่าเด็ก',
    animated: true,
    poses: [
      { arrows: ['M127.3 51.9L102.9 103.2', 'M226.6 74.6L265.6 114.5'] },
      { arrows: [
        'M93.1 83.2L99.5 75.6L106.2 69.6L114 65.1L118.7 63.5L122.7 62.9L129.6 63.3L138.1 66.1L146.5 71.5L154.9 79.2',
        'M239.6 116.5L278.9 133.9'
      ] }
    ]
  },
  supine_twist: {
    label: 'ท่าบิดตัวนอนหงาย',
    animated: true,
    poses: [
      { arrows: [
        'M174.7 76.8L174.7 43.7',
        'M237.4 56L234.3 48.6L230.4 42.8L227.6 40L223.5 37.2L219.8 35.6L214.9 34.5L210.9 34.3L203 35'
      ] },
      { arrows: ['M176.6 52.6L184.3 50.2L191.2 49.1L195.2 49L200.1 49.6L203.9 50.8L210 54.3L214.9 59.3L219.5 67L222 73'] }
    ]
  },
  // กดจุด SP6: ท่า 1 ไม่มีลูกศร ท่า 2 เป็นลูกศรโค้งวนเป็นวง
  acupressure_sp6: {
    label: 'ท่ากดจุด SP6',
    animated: true,
    poses: [
      {},
      { arrows: ['M203.3 110.8L206.8 115.7L209.7 118.4L214.3 120.3L216.3 120.5L218.2 120.2L222.6 117.9L225.3 114.9L227.5 110.4L228.2 106.5L227.5 101.6L225.7 98.1L222 94.7L218.8 93.2L213.5 91.8L208.3 91.3'] }
    ]
  }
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
              v-if="visual.animated && pose.arrows?.length"
              class="gd-arrow absolute inset-0 h-full w-full"
              viewBox="0 0 332 190"
              preserveAspectRatio="xMidYMid meet"
              aria-hidden="true"
            >
              <!-- ลูกศรแต่ละเส้นมีชุดของตัวเอง: mask (id ไม่ซ้ำ) + เส้นประ + หัวลูกศร ทุกเส้นวาดพร้อมกันตามจังหวะเดียวกัน -->
              <template v-for="(d, k) in pose.arrows" :key="k">
                <defs>
                  <mask :id="`gd-mask-${i}-${k}`" maskUnits="userSpaceOnUse" x="0" y="0" width="332" height="190">
                    <path class="gd-reveal" :d="d" pathLength="1" fill="none" stroke="#fff" stroke-width="10" />
                  </mask>
                </defs>
                <g :mask="`url(#gd-mask-${i}-${k})`">
                  <path class="gd-dash" :d="d" fill="none" style="stroke: var(--color-period-day)" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="5.6 3" />
                </g>
                <!-- หัวลูกศรสามเหลี่ยมทึบ วิ่งนำที่ปลายเส้นที่วาดไปถึง -->
                <g class="gd-head" :style="{ offsetPath: `path('${d}')` }">
                  <path d="M1.2 0L-10.8 -6.93L-10.8 6.93Z" style="fill: var(--color-period-day)" />
                </g>
              </template>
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
.gd-dash { stroke-dashoffset: 2.87; }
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
/* เส้นประเดินเบาๆ ตั้งแต่เฟรม 4 ถึงจบเฟรม 5 (2.87 -> -5.73 = ครบ 1 คาบ 8.6 ของ 5.6+3) */
@keyframes gd-march {
  0%, 21.12% { stroke-dashoffset: 2.87; }
  41.98%, 100% { stroke-dashoffset: -5.73; }
}
</style>
