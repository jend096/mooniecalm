<script setup lang="ts">
// ===== การ์ด/แถวชวนติดตั้งแอป (app/components/InstallBanner.vue) =====
// ใช้ 2 แบบ ตาม Figma:
//   variant="card" = การ์ดหน้า Home (มีปุ่ม X ปิดการ์ด จำเวลาที่กดไว้ แล้วกลับมาแสดงเมื่อครบเวลา)
//   variant="row"  = แถวหน้า Profile (ไม่มีปุ่ม X และไม่ผูกกับการปิดการ์ด)
// กดปุ่ม "ติดตั้ง": ถ้าเบราว์เซอร์มีหน้าต่างติดตั้งให้เรียกก็เรียกเลย ถ้าไม่มีก็เปิด InstallSheet
import { useInstallApp } from '~/utils/use-install-app'

const props = withDefaults(defineProps<{ variant?: 'card' | 'row' }>(), { variant: 'card' })

const { isIos, isInAppBrowser, canShowInstall, showHomeCard, refreshDismissed, dismissCard, promptInstall } = useInstallApp()

const isCard = computed(() => props.variant === 'card')
// card: ต้องยังไม่เคยปิดด้วย / row: แค่ยังไม่ติดตั้งก็พอ
const visible = computed(() => (isCard.value ? showHomeCard.value : canShowInstall.value))

// ทุกครั้งที่การ์ดหน้า Home ถูกสร้าง (เข้าหน้านี้) ให้ตรวจเวลาที่เคยกดปิดใหม่ ครบเวลาแล้วการ์ดจะกลับมา
// (ตรวจแค่ตอนเข้าหน้า ไม่มี timer ถ้าผู้ใช้อยู่หน้าเดิมและการ์ดซ่อนอยู่ ก็ไม่เด้งขึ้นกลางหน้า)
onMounted(() => {
  if (isCard.value) refreshDismissed()
})

// สถานะเปิด/ปิดชีตเก็บใน component นี้เอง (ไม่ใช้ state กลาง)
const showSheet = ref(false)

async function onInstallClick() {
  const result = await promptInstall()
  if (result === 'unavailable') showSheet.value = true
}
</script>

<template>
  <div v-if="visible" class="relative">
    <div
      class="flex items-center gap-3 rounded-card border-[1.5px] border-moon-pink bg-moon-card shadow-[0_3px_10px_rgba(41,41,41,0.1)]"
      :class="isCard ? 'p-[14px]' : 'px-[14px] py-3'"
    >
      <!-- ไอคอนแอป: โลโก้วงกลมของ MoonieCalm (favicon.svg เป็นวงกลมอยู่แล้ว เลยไม่ต้องมีพื้นหลัง/กรอบสี่เหลี่ยม) -->
      <div
        class="shrink-0 overflow-hidden rounded-full"
        :class="isCard ? 'h-[52px] w-[52px]' : 'h-11 w-11'"
      >
        <img src="/favicon.svg" alt="" class="h-full w-full">
      </div>

      <div class="min-w-0 flex-1">
        <p class="text-[15px] font-semibold text-moon-ink">{{ isCard ? 'ติดตั้งแอปไว้บนหน้าจอ' : 'ติดตั้งแอปลงเครื่อง' }}</p>
        <p class="mt-0.5 text-xs font-normal text-moon-muted">{{ isCard ? 'เปิดใช้ง่ายเหมือนแอปทั่วไป' : 'เปิดจากหน้าจอโฮมได้เลย' }}</p>
      </div>

      <button
        type="button"
        class="shrink-0 cursor-pointer whitespace-nowrap rounded-card bg-moon-ink px-[14px] py-[9px] text-sm font-medium text-moon-on-ink transition active:scale-95"
        @click="onInstallClick"
      >
        ติดตั้ง
      </button>
    </div>

    <!-- ปุ่ม X ปิดการ์ด (เฉพาะแบบ card) -->
    <button
      v-if="isCard"
      type="button"
      aria-label="ปิดการ์ดติดตั้งแอป"
      class="absolute -right-2 -top-2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-moon-period text-moon-on-ink transition active:scale-95"
      @click="dismissCard"
    >
      <!-- ไอคอน X จาก Font Awesome Free (ข้อมูลรูปอยู่ใน app/utils/fa-icons.ts) -->
      <FaIcon name="xmark" class="h-3 w-3" />
    </button>

    <!-- ชีตวิธีติดตั้ง: Teleport ไป body กันโดนกรอบแม่ครอบ -->
    <Teleport to="body">
      <InstallSheet v-if="showSheet" :ios="isIos" :in-app="isInAppBrowser" @close="showSheet = false" />
    </Teleport>
  </div>
</template>
