<script setup lang="ts">
// ===== กล่องถามเปิดแจ้งเตือนแบบพุช (app/components/PushPermissionDialog.vue) =====
// ตัวกล่องใช้ PromptDialog เดิม มี 3 โหมด:
//   ask     = ชั้นของแอป ถามว่าจะเปิดแจ้งเตือนไหม (กดปุ่มหลัก -> ส่งสัญญาณ subscribe ให้หน้าแม่เรียก subscribe() ทันที)
//   install = iPhone ที่ยังไม่ได้ติดตั้งแอป -> ปุ่มหลักเปิด InstallSheet
//   denied  = เคยกดไม่อนุญาตไว้ -> ปุ่มหลักเปิดชีตวิธีเปิด (PushHowToSheet)
// ที่นี่ไม่ได้เรียก subscribe() เอง: ส่งสัญญาณกลับ แล้วหน้าแม่ (home / notifications) เรียก subscribe() เป็นคำสั่งแรกในตัวจัดการ
// เพื่อให้เบราว์เซอร์ยังนับเป็นการกดของผู้ใช้ (ห้ามมี await อื่นคั่น)
import { useInstallApp } from '~/utils/use-install-app'

import type { PushDialogMode } from '~/utils/push-prefs'

const props = defineProps<{
  mode: PushDialogMode
  error?: string // ข้อความตอนสมัครไม่สำเร็จ แสดงเป็นข้อความเล็กในกล่อง
}>()

const emit = defineEmits<{
  subscribe: [] // โหมด ask: กดปุ่มหลัก
  later: [] // โหมด ask / install: กด "ไว้ทีหลัง" (หน้าแม่เป็นคนจำเวลา)
  close: [] // โหมด denied: กด "ปิด"
}>()

const { isIos, isInAppBrowser } = useInstallApp()
const showInstall = ref(false) // เปิด InstallSheet (โหมด install)
const showHowTo = ref(false) // เปิดชีตวิธีเปิด (โหมด denied)

const COPY = {
  ask: {
    title: 'เปิดแจ้งเตือนไหมคะ',
    message: 'เราจะเตือนเรื่องเช็คอิน เป้าหมาย และช่วงประจำเดือน ให้ไม่พลาดแม้ปิดแอปอยู่',
    primary: 'เปิดแจ้งเตือน',
    secondary: 'ไว้ทีหลัง',
    note: 'เปลี่ยนใจได้ภายหลังที่หน้าแจ้งเตือน'
  },
  install: {
    title: 'ติดตั้งแอปก่อนนะคะ',
    message: 'บน iPhone จะรับแจ้งเตือนได้เมื่อติดตั้งแอปไว้บนหน้าจอโฮมแล้ว',
    primary: 'ดูวิธีติดตั้ง',
    secondary: 'ไว้ทีหลัง',
    note: undefined
  },
  denied: {
    title: 'แจ้งเตือนถูกปิดไว้อยู่',
    message: 'ต้องเปิดที่การตั้งค่าของเบราว์เซอร์ก่อน แล้วกลับมาที่แอปอีกครั้ง',
    primary: 'ดูวิธีเปิด',
    secondary: 'ปิด',
    note: undefined
  }
} as const

const copy = computed(() => COPY[props.mode])
// ข้อความที่ใต้ปุ่ม: ถ้ามีข้อผิดพลาดให้ข้อผิดพลาดมาก่อน ไม่งั้นใช้หมายเหตุปกติ
const noteText = computed(() => props.error || copy.value.note)

function onPrimary() {
  if (props.mode === 'ask') emit('subscribe') // ส่งสัญญาณทันที ไม่มี await
  else if (props.mode === 'install') showInstall.value = true
  else showHowTo.value = true
}
function onSecondary() {
  if (props.mode === 'denied') emit('close')
  else emit('later')
}
</script>

<template>
  <div>
    <!-- กดพื้นหลังมืด = ปุ่มรอง (ไว้ทีหลัง / ปิด) ตามที่ PromptDialog ทำอยู่แล้ว -->
    <PromptDialog
      :title="copy.title"
      :message="copy.message"
      :primary-label="copy.primary"
      :secondary-label="copy.secondary"
      :note="noteText"
      @primary="onPrimary"
      @secondary="onSecondary"
    />
    <InstallSheet v-if="showInstall" :ios="isIos" :in-app="isInAppBrowser" @close="showInstall = false" />
    <PushHowToSheet v-if="showHowTo" @close="showHowTo = false" />
  </div>
</template>
