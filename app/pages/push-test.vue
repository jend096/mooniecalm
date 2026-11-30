<script setup lang="ts">
// ===== หน้าทดสอบพุช (/push-test) : ชั่วคราว =====
// !!! ต้องลบไฟล์นี้ก่อนส่งงานจริง (ลบ app/pages/push-test.vue) !!!
// ไว้ลองขอสิทธิ์ + สมัครรับพุช + ยกเลิก บนเครื่องจริง ใช้ได้เฉพาะคนที่ล็อกอินแล้ว
// พุชใช้ได้เฉพาะตอน build จริง (npm run build แล้ว preview หรือขึ้น Vercel) ไม่ใช่ npm run dev เพราะตอน dev ไม่ลง Service Worker
import { usePush } from '~/composables/usePush'

const { supported, permission, subscribed, busy, refreshStatus, subscribe, unsubscribe } = usePush()

const ready = ref(false)
const resultMessage = ref('')
const resultOk = ref(true)

const permissionText = computed(() => {
  if (permission.value === 'granted') return 'อนุญาตแล้ว'
  if (permission.value === 'denied') return 'ปฏิเสธแล้ว'
  if (permission.value === 'default') return 'ยังไม่ได้เลือก'
  return 'ไม่รองรับ'
})

onMounted(async () => {
  const supabase = useSupabaseClient()
  const { data } = await supabase.auth.getSession()
  if (!data.session) {
    navigateTo('/onboarding/signup') // ต้องล็อกอินก่อน
    return
  }
  await refreshStatus()
  ready.value = true
})

async function onSubscribe() {
  const result = await subscribe()
  resultOk.value = result.ok
  resultMessage.value = result.message
}

async function onUnsubscribe() {
  const result = await unsubscribe()
  resultOk.value = result.ok
  resultMessage.value = result.message
}
</script>

<template>
  <div v-if="ready" class="flex min-h-dvh flex-col bg-gradient-to-b from-moon-bg to-moon-bg-end px-6 pb-10 pt-6 text-moon-ink">
    <div class="flex items-center gap-3">
      <button
        type="button"
        aria-label="กลับหน้าหลัก"
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-moon-gray shadow-[0_4px_6px_rgba(0,0,0,0.12)] transition active:scale-90"
        @click="navigateTo('/home')"
      >
        <FaIcon name="chevron-left" class="h-[14px] w-2" />
      </button>
      <h1 class="text-lg font-semibold">ทดสอบพุช (ชั่วคราว)</h1>
    </div>

    <div class="mt-6 rounded-[18px] bg-moon-card p-4 text-sm leading-7 shadow-[0_1px_6px_rgba(0,0,0,0.08)]">
      <p>เครื่องนี้รองรับพุช: <b>{{ supported ? 'ใช่' : 'ไม่' }}</b></p>
      <p>สิทธิ์แจ้งเตือน: <b>{{ permissionText }}</b></p>
      <p>สมัครรับพุชอยู่: <b>{{ subscribed ? 'ใช่' : 'ยังไม่ได้สมัคร' }}</b></p>
    </div>

    <div class="mt-4 flex flex-col gap-2">
      <button type="button" class="btn-primary w-full disabled:opacity-50" :disabled="busy || !supported" @click="onSubscribe">
        ขออนุญาตและสมัคร
      </button>
      <button type="button" class="btn-secondary w-full disabled:opacity-50" :disabled="busy || !supported" @click="onUnsubscribe">
        ยกเลิกการสมัคร
      </button>
    </div>

    <p v-if="resultMessage" class="mt-4 text-sm" :class="resultOk ? 'text-moon-ink' : 'text-moon-error'">{{ resultMessage }}</p>
  </div>

  <LoadingOverlay v-else />
</template>
