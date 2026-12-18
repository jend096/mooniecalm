// ===== ประกายดาวแวบ ๆ ตอนกดปุ่ม (app/utils/sparkle-burst.ts) =====
// ใช้: sparkleBurst(event.currentTarget as HTMLElement) หรือ sparkleBurstAt(x, y)  -> มีกระต่ายตัวเล็กๆ (ค่าเริ่มต้น 5 ตัว) พุ่งออกจากกลางปุ่ม แล้วจางหายใน ~0.8 วินาที
// ทำงานด้วย Web Animations API: สร้างดาวชั่วคราวติดบนจอ (position: fixed) แล้วลบทิ้งเองเมื่อเล่นจบ
// คนที่ตั้งค่า "ลดแอนิเมชัน" ไว้ในเครื่อง จะไม่เห็นเอฟเฟกต์นี้
// ตัวที่พุ่งออกเป็นหัวกระต่าย (รูปจาก bunny-shapes.ts) แทนดาวเดิม
import { BUNNY_HEIGHT_RATIO, BUNNY_SHAPES, bunnyVariant } from './bunny-shapes'

const STAR_COLORS = ['var(--color-coral)', 'var(--color-period-predicted)', 'var(--color-lavender)', 'var(--color-period-day)', 'var(--color-pink)']

export function sparkleBurst(target: HTMLElement | null | undefined, count = 5) {
  if (!target || typeof document === 'undefined') return
  // จุดกลางของปุ่ม (พิกัดบนจอ)
  const rect = target.getBoundingClientRect()
  sparkleBurstAt(rect.left + rect.width / 2, rect.top + rect.height / 2, count)
}

// ปล่อยดาวแวบ ณ จุดที่กำหนดบนจอ (cx, cy เป็นพิกัดหน้าจอ) ใช้กับการกดทุกปุ่มผ่านปลั๊กอิน tap-sparkle
export function sparkleBurstAt(cx: number, cy: number, count = 5) {
  if (typeof document === 'undefined') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  for (let i = 0; i < count; i++) {
    const size = 5 + Math.random() * 5 // ขนาดฐาน (ความสูงกระต่ายจริง = size x BUNNY_HEIGHT_RATIO ~ 6.5-13px) ปรับเล็ก/ใหญ่ที่นี่
    const shape = BUNNY_SHAPES[bunnyVariant(i)]
    const h = size * BUNNY_HEIGHT_RATIO // ความสูงหัวกระต่าย
    const w = (h * shape.w) / shape.h
    const star = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    star.setAttribute('viewBox', `0 0 ${shape.w} ${shape.h}`)
    star.setAttribute('aria-hidden', 'true')
    star.style.cssText = `position:fixed;left:${cx - w / 2}px;top:${cy - h / 2}px;width:${w}px;height:${h}px;pointer-events:none;z-index:9999;`
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', shape.d)
    path.setAttribute('fill', STAR_COLORS[i % STAR_COLORS.length]!)
    star.appendChild(path)
    document.body.appendChild(star)

    // กระจายรอบทิศทาง (แบ่งมุมเท่าๆ กัน + สุ่มเพิ่มนิดหน่อยให้ดูเป็นธรรมชาติ)
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6
    const distance = 36 + Math.random() * 32 // ระยะพุ่งออก (px) ยิ่งมากยิ่งกระจายห่างกัน
    const dx = Math.cos(angle) * distance
    const dy = Math.sin(angle) * distance - 8 // ลอยขึ้นนิดๆ

    const animation = star.animate(
      [
        { transform: 'translate(0, 0) scale(0.3) rotate(0deg)', opacity: 0 },
        { transform: `translate(${dx * 0.6}px, ${dy * 0.6}px) scale(1) rotate(60deg)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.4) rotate(140deg)`, opacity: 0 }
      ],
      { duration: 650 + Math.random() * 250, easing: 'ease-out', fill: 'forwards' }
    )
    animation.onfinish = () => star.remove()
  }
}
