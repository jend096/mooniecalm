<script setup lang="ts">
import { painLevelLabel } from '~/utils/guide-picker'
import { computePainStats, SHORT_THAI_MONTHS, type CycleDetails, type CycleOption, type PainPoint } from '~/utils/monthly-summary'
import { parseLocalDate } from '~/utils/period-prediction'
import { THAI_MONTHS } from '~/utils/thai-calendar'

// ===== เอกสาร A4 "สรุปผลประจำเดือน" สำหรับส่งออก PDF (app/components/MonthlySummaryDocument.vue) =====
// ตามเฟรม monthly-summary-document ใน Figma (กว้าง A4 = 794px) ไม่โชว์บนหน้าจอ: โชว์เฉพาะตอนสั่งพิมพ์ (ดู summary.vue)
// ข้อมูลทุกตัวเลขมาจาก props ชุดเดียวกับหน้าจอ (เดือนแรกที่เลือก) จึงตรงกับที่เห็นบนหน้าเสมอ
// ส่วนที่นับเฉพาะช่วงมีประจำเดือน / นับตลอดทั้งรอบ มีข้อความเล็กๆ กำกับท้ายหัวข้อ
const props = defineProps<{
  profile: { nickname: string | null, birthDate: string | null, weightKg: number | null, heightCm: number | null } | null
  cycle: CycleOption
  points: PainPoint[]
  details: CycleDetails
}>()

const stats = computed(() => computePainStats(props.points))
const dash = '–'

// วันที่ออกเอกสาร = วันนี้ เช่น "23 พ.ย. 2569"
const issuedText = computed(() => {
  const d = new Date()
  return `${d.getDate()} ${SHORT_THAI_MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`
})

const birth = computed(() => (props.profile?.birthDate ? parseLocalDate(props.profile.birthDate) : null))
const birthText = computed(() => birth.value ? `${birth.value.getDate()} ${THAI_MONTHS[birth.value.getMonth()]} ${birth.value.getFullYear() + 543}` : dash)
const ageText = computed(() => {
  const b = birth.value
  if (!b) return dash
  const now = new Date()
  let age = now.getFullYear() - b.getFullYear()
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) age--
  return `${age} ปี`
})

const personalRows = computed(() => [
  { label: 'ชื่อ', value: props.profile?.nickname || dash, strong: true },
  { label: 'อายุ', value: ageText.value },
  { label: 'วันเดือนปีเกิด', value: birthText.value },
  { label: 'น้ำหนัก', value: props.profile?.weightKg != null ? `${props.profile.weightKg} กก.` : dash },
  { label: 'ส่วนสูง', value: props.profile?.heightCm != null ? `${props.profile.heightCm} ซม.` : dash }
])

const painRows = computed(() => [
  { label: 'ระยะเวลาที่มีประจำเดือน', value: `${props.cycle.length} วัน (${props.cycle.rangeText})` },
  { label: 'ปวดสูงสุด', value: stats.value.maxDay !== null ? `วันที่ ${stats.value.maxDay} · ระดับ ${stats.value.maxLevel} (${painLevelLabel(stats.value.maxLevel)})` : dash },
  { label: 'ปวดเฉลี่ย', value: stats.value.average !== null ? `${stats.value.average} จากระดับ 0–10` : dash },
  { label: 'จำนวนวันที่มีบันทึก', value: `${stats.value.recordedDays} วัน` }
])

const usageRows = computed(() => [
  { label: 'คู่มือบรรเทาปวด', value: `ทำไป ${props.details.guideTotal.total} ครั้ง · รู้สึกดีขึ้น ${props.details.guideTotal.felt} ครั้ง (${props.details.guideTotal.percent}%)` },
  { label: 'ของว่างทดแทน', value: `เลือกไป ${props.details.snackTotal.total} เมนู · รู้สึกดีขึ้น ${props.details.snackTotal.felt} เมนู (${props.details.snackTotal.percent}%)` }
])

// ท่า/เมนูที่ทำแล้วรู้สึกดีขึ้นอย่างน้อย 1 ครั้ง
const helpedGuides = computed(() => props.details.guides.filter(g => g.felt > 0))
const snackMenus = computed(() => props.details.snackCategories.flatMap(c =>
  c.items.map(it => ({ name: it.label, category: c.name, total: it.total, felt: it.felt }))
))
const helpedSnacks = computed(() => snackMenus.value.filter(m => m.felt > 0))

const pct = (felt: number, total: number) => (total > 0 ? Math.round((felt / total) * 100) : 0)

const periodNote = computed(() => `นับเฉพาะช่วงมีประจำเดือน ${props.cycle.rangeText}`)
const cycleNote = computed(() => `นับตลอดทั้งรอบ ${props.cycle.cycleRangeText}`)
</script>

<template>
  <!-- เอกสาร A4 ที่ใช้จับภาพส่งออก PDF (กว้าง 794px ตั้งโดยหน้า summary.vue)
       จัดแบบกระชับ: ส่วนที่วางคู่กันได้อยู่ 2 คอลัมน์ เพื่อให้จบในประมาณ 1–2 หน้า A4 -->
  <article class="doc box-border w-full max-w-full bg-moon-card text-moon-ink">
    <div class="flex h-[8px]">
      <span class="flex-1 bg-moon-period" />
      <span class="flex-1 bg-moon-pink" />
      <span class="flex-1 bg-moon-lavender" />
    </div>

    <div class="doc-body">
      <!-- หัวเอกสาร -->
      <header class="doc-block flex items-start justify-between gap-4">
        <div class="flex min-w-0 flex-col gap-[2px] whitespace-nowrap">
          <p class="text-[11px] font-semibold leading-4 text-moon-period">MOONIECALM</p>
          <p class="text-[26px] font-semibold leading-[34px]">สรุปผลประจำเดือน</p>
          <p class="text-[11px] leading-4 text-moon-muted">ของเดือน {{ cycle.fullLabel }} · รอบวันที่ {{ cycle.rangeText }}</p>
        </div>
        <div class="flex shrink-0 flex-col items-end gap-[2px] whitespace-nowrap text-right text-[11px] leading-4">
          <p class="text-moon-muted">ออกเอกสารเมื่อ</p>
          <p class="font-semibold">{{ issuedText }}</p>
        </div>
      </header>

      <!-- แถว 1: ข้อมูลส่วนตัว | ภาพรวมความปวด -->
      <div class="doc-grid doc-block">
        <section class="doc-section">
          <div class="doc-head"><div class="doc-heading"><span class="bg-moon-period" /><h2>ข้อมูลส่วนตัว</h2></div><div class="doc-rule" /></div>
          <div v-for="r in personalRows" :key="r.label" class="doc-row">
            <p class="doc-label">{{ r.label }}</p>
            <p :class="r.strong ? 'font-semibold' : 'font-medium'">{{ r.value }}</p>
          </div>
        </section>

        <section class="doc-section">
          <div class="doc-head">
            <div class="doc-heading"><span class="bg-moon-lavender" /><h2>ภาพรวมความปวด</h2><small>{{ periodNote }}</small></div>
            <div class="doc-rule" />
          </div>
          <div v-for="r in painRows" :key="r.label" class="doc-row">
            <p class="doc-label">{{ r.label }}</p>
            <p class="font-medium">{{ r.value }}</p>
          </div>
          <div class="doc-row">
            <p class="doc-label">ระดับรายวัน</p>
            <div class="flex flex-wrap gap-[6px]">
              <span v-if="!points.length" class="text-moon-muted">ยังไม่มีบันทึกความปวด</span>
              <span
                v-for="p in points"
                :key="p.day"
                class="doc-chip"
                :class="p.day === stats.maxDay ? 'bg-moon-pink' : 'bg-moon-pink-soft'"
              >วันที่ {{ p.day }} · {{ p.level }}</span>
            </div>
          </div>
        </section>
      </div>

      <!-- แถว 2: ผลหลังทำตามคู่มือและของว่าง | ท่าและเมนูที่รู้สึกดีขึ้น -->
      <div class="doc-grid doc-block">
        <section class="doc-section" :class="helpedGuides.length || helpedSnacks.length ? '' : 'col-span-2'">
          <div class="doc-head">
            <div class="doc-heading"><span class="bg-moon-period" /><h2>ผลหลังทำตามคู่มือและของว่าง</h2><small>{{ periodNote }}</small></div>
            <div class="doc-rule" />
          </div>
          <div v-for="r in usageRows" :key="r.label" class="doc-row doc-row--stack">
            <p class="doc-label">{{ r.label }}</p>
            <p class="font-semibold">{{ r.value }}</p>
          </div>
        </section>

        <section v-if="helpedGuides.length || helpedSnacks.length" class="doc-section">
          <div class="doc-head">
            <div class="doc-heading"><span class="bg-moon-period" /><h2>ท่าและเมนูที่รู้สึกดีขึ้น</h2><small>{{ periodNote }}</small></div>
            <div class="doc-rule" />
          </div>
          <div v-if="helpedGuides.length" class="doc-row doc-row--stack">
            <p class="doc-label">ท่า / วิธีบรรเทาปวด</p>
            <div class="flex flex-wrap gap-[6px]">
              <span v-for="g in helpedGuides" :key="g.id" class="doc-chip gap-[5px] bg-moon-pink">
                <span class="doc-check"><FaIcon name="check" class="h-[8px] w-[8px]" /></span>{{ g.name }}
              </span>
            </div>
          </div>
          <div v-if="helpedSnacks.length" class="doc-row doc-row--stack">
            <p class="doc-label">เมนูของว่าง</p>
            <div class="flex flex-wrap gap-[6px]">
              <span v-for="m in helpedSnacks" :key="m.category + m.name" class="doc-chip gap-[5px] bg-moon-lavender-soft">
                <span class="doc-check"><FaIcon name="check" class="h-[8px] w-[8px]" /></span>{{ m.name }}
              </span>
            </div>
          </div>
        </section>
      </div>

      <!-- แถว 3: คู่มือที่เลือกทั้งหมด | ของว่างที่เลือกทั้งหมด -->
      <div class="doc-grid doc-block">
        <section class="doc-section">
          <div class="doc-head">
            <div class="doc-heading"><span class="bg-moon-lavender" /><h2>คู่มือที่เลือก ({{ details.guideTotal.total }} ครั้ง)</h2><small>{{ periodNote }}</small></div>
            <div class="doc-rule" />
          </div>
          <p v-if="!details.guides.length" class="py-2 text-moon-muted">ไม่มีคู่มือที่ทำในเดือนนี้</p>
          <div v-for="g in details.guides" :key="g.id" class="doc-item">
            <div class="min-w-0 flex-1">
              <p class="font-medium">{{ g.name }}</p>
              <p class="text-moon-muted">{{ g.category ? `หมวด${g.category} · ` : '' }}ทำ {{ g.total }} ครั้ง</p>
            </div>
            <span v-if="g.felt > 0" class="doc-chip gap-[5px] bg-moon-pink font-semibold">
              <span class="doc-check"><FaIcon name="check" class="h-[8px] w-[8px]" /></span>ดีขึ้น {{ g.felt }}/{{ g.total }} · {{ pct(g.felt, g.total) }}%
            </span>
            <span v-else class="doc-chip bg-moon-cream-soft">ยังไม่ดีขึ้น 0/{{ g.total }}</span>
          </div>
        </section>

        <section class="doc-section">
          <div class="doc-head">
            <div class="doc-heading"><span class="bg-moon-period" /><h2>ของว่างที่เลือก ({{ details.snackTotal.total }} เมนู)</h2><small>{{ periodNote }}</small></div>
            <div class="doc-rule" />
          </div>
          <p v-if="!snackMenus.length" class="py-2 text-moon-muted">ไม่มีของว่างที่เลือกในเดือนนี้</p>
          <div v-for="m in snackMenus" :key="m.category + m.name" class="doc-item">
            <div class="min-w-0 flex-1">
              <p class="font-medium">{{ m.name }}</p>
              <p class="text-moon-muted">{{ m.category }} · เลือก {{ m.total }} ครั้ง</p>
            </div>
            <span v-if="m.felt > 0" class="doc-chip gap-[5px] bg-moon-pink font-semibold">
              <span class="doc-check"><FaIcon name="check" class="h-[8px] w-[8px]" /></span>ดีขึ้น {{ m.felt }}/{{ m.total }} · {{ pct(m.felt, m.total) }}%
            </span>
            <span v-else class="doc-chip bg-moon-cream-soft">ยังไม่ดีขึ้น 0/{{ m.total }}</span>
          </div>
        </section>
      </div>

      <!-- อาการเพิ่มเติม (ตลอดทั้งรอบ) : เต็มความกว้าง -->
      <section v-if="details.extras.length" class="doc-section doc-block">
        <div class="doc-head">
          <div class="doc-heading"><span class="bg-moon-lavender" /><h2>อาการเพิ่มเติมที่พบรอบนี้</h2><small>{{ cycleNote }}</small></div>
          <div class="doc-rule" />
        </div>
        <div v-for="g in details.extras" :key="g.title" class="doc-row doc-row--wide">
          <p class="doc-label">{{ g.title }}</p>
          <div class="flex flex-wrap gap-[6px]">
            <span v-for="it in g.items" :key="it.code" class="doc-chip gap-[5px] bg-moon-lavender-soft">
              <span v-if="it.dot" class="h-[8px] w-[8px] rounded-full" :style="{ background: it.dot }" />
              {{ g.title === 'ยาแก้ปวด' ? it.label : `${it.label}(${it.count})` }}
            </span>
          </div>
        </div>
      </section>

      <!-- Notes (ตลอดทั้งรอบ) : เต็มความกว้าง -->
      <section v-if="details.notes.length" class="doc-section doc-block">
        <div class="doc-head">
          <div class="doc-heading"><span class="bg-moon-period" /><h2>บันทึกเพิ่มเติม (Notes)</h2><small>{{ cycleNote }}</small></div>
          <div class="doc-rule" />
        </div>
        <div v-for="n in details.notes" :key="n.date" class="doc-row doc-row--wide">
          <p class="doc-label">{{ n.dateText }}</p>
          <p class="whitespace-pre-line font-medium">{{ n.text }}</p>
        </div>
      </section>

      <!-- คำเตือน -->
      <div class="doc-block flex items-start gap-2 rounded-[12px] bg-moon-cream-soft px-3 py-2">
        <span class="mt-[5px] h-[7px] w-[7px] shrink-0 rounded-full bg-moon-coral" />
        <p class="text-[11px] leading-4 text-moon-muted">
          ตัวเลขทั้งหมดสรุปจากที่คุณกดบันทึกเอง ใช้ดูแนวโน้มของตัวเองเท่านั้น ไม่ใช่ผลการรักษาหรือคำวินิจฉัยทางการแพทย์ หากปวดมากผิดปกติควรปรึกษาแพทย์
        </p>
      </div>
    </div>
  </article>
</template>

<style scoped>
/* เอกสารนี้ใช้เฉพาะตอนส่งออก PDF จึงตั้งขนาดแบบกระชับสำหรับ A4 โดยตรง (ตัวหนังสือ 11px)
   กันหัวข้อค้างท้ายหน้า: หัวข้อ+เส้น (.doc-head) ติดกับแถวแรกเสมอ / แถวและบล็อกเล็กไม่ถูกตัดคร่อมหน้า */
.doc { min-width: 794px; font-size: 11px; line-height: 16px; }
.doc-body { box-sizing: border-box; width: 100%; padding: 14px 28px 18px; display: block; }
.doc-block { margin-bottom: 12px; }
.doc-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 24px; row-gap: 12px; align-items: start; break-inside: avoid; }
.doc-section { display: block; min-width: 0; }
.doc-head { break-after: avoid; break-inside: avoid; margin-bottom: 4px; }
.doc-heading { display: flex; flex-wrap: wrap; align-items: center; gap: 0 7px; break-after: avoid; }
.doc-heading span { width: 8px; height: 8px; border-radius: 9999px; flex-shrink: 0; }
.doc-heading h2 { font-size: 15px; line-height: 22px; font-weight: 600; white-space: nowrap; break-after: avoid; }
.doc-heading small { flex-basis: 100%; font-size: 10px; line-height: 14px; white-space: nowrap; color: var(--color-muted); }
.doc-rule { height: 2px; margin-top: 4px; background: var(--color-pink); }
.doc-row { display: flex; gap: 10px; padding: 4px 0; border-bottom: 1px solid var(--color-pink-soft); break-inside: avoid; }
.doc-row > :last-child { flex: 1 1 0; min-width: 0; overflow-wrap: anywhere; }
.doc-row--stack { flex-direction: column; gap: 3px; }
.doc-label { width: 112px; flex-shrink: 0; color: var(--color-muted); }
.doc-row--wide .doc-label { width: 150px; }
.doc-row--stack .doc-label { width: auto; }
.doc-item { display: flex; align-items: center; gap: 8px; padding: 4px 0; border-bottom: 1px solid var(--color-pink-soft); break-inside: avoid; }
.doc-chip { display: inline-flex; align-items: center; max-width: 100%; padding: 3px 9px; border-radius: 9999px; white-space: nowrap; }
.doc-item > .doc-chip { flex-shrink: 0; margin-left: auto; }
.doc-check { display: inline-flex; align-items: center; justify-content: center; width: 15px; height: 15px; border-radius: 9px; background: var(--color-period-day); color: var(--color-on-ink); }
</style>
