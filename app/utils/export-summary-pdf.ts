// ===== ส่งออกเอกสารสรุปเดือนเป็นไฟล์ PDF (app/utils/export-summary-pdf.ts) =====
// วิธีทำ: จับภาพเอกสาร A4 (MonthlySummaryDocument) ด้วย html-to-image แล้วใส่ลงไฟล์ PDF ด้วย jsPDF แล้วดาวน์โหลดทันที
//   - html-to-image ให้เบราว์เซอร์วาดตัวหนังสือเอง ฟอนต์ไทย Anuphan และสีพาสเทลจึงตรงกับหน้าจอ (ต่างจาก html2canvas ที่วรรณยุกต์ไทยมักเพี้ยน)
//   - ข้อควรรู้: ไฟล์ที่ได้เป็นภาพ ไม่ใช่ตัวหนังสือที่คัดลอกได้
// การตัดหน้า: ถ้าสูงไม่เกินกระดาษ 1 หน้ามากนัก = ย่อให้พอดี 1 หน้า / ถ้ายาวกว่านั้น = ตัดหน้าที่ขอบบล็อก (ไม่ตัดกลางแถว)

const A4_W_MM = 210
const A4_H_MM = 297
export const DOC_WIDTH_PX = 794 // A4 ที่ 96dpi (เอกสารถูกวางที่ความกว้างนี้ตอนจับภาพ)
const PAGE_H_PX = Math.round((DOC_WIDTH_PX * A4_H_MM) / A4_W_MM) // ความสูง 1 หน้าในหน่วยเดียวกัน (ประมาณ 1123)
const MARGIN_MM = 8 // ขอบบน-ล่างตอนต้องแบ่งหลายหน้า
const PIXEL_RATIO = 2 // ความคมของภาพ (2 = คมพอสำหรับพิมพ์ ไฟล์ไม่ใหญ่เกิน)
const FIT_ONE_PAGE_TOLERANCE = 1.15 // สูงเกิน 1 หน้าไม่เกิน 15% = ย่อให้พอดี 1 หน้าแทนการแบ่งหน้า

interface PagePlan {
  start: number // px ในเอกสาร (หน่วย CSS px)
  end: number
}

// ตำแหน่งแนวตั้ง (px จากขอบบนเอกสาร) ที่ตัดหน้าได้อย่างปลอดภัย: ขอบบนของบล็อกใหญ่ และของแถวเต็มความกว้างที่ไม่ใช่แถวแรกใต้หัวข้อ
function breakCandidates(root: HTMLElement): number[] {
  const top = root.getBoundingClientRect().top
  const ys = new Set<number>()
  root.querySelectorAll<HTMLElement>('.doc-block, .doc-row--wide').forEach((el) => {
    if (el.classList.contains('doc-row--wide') && el.previousElementSibling?.classList.contains('doc-head')) return
    ys.add(Math.round(el.getBoundingClientRect().top - top))
  })
  return [...ys].filter(y => y > 0).sort((a, b) => a - b)
}

// แบ่งหน้า: คืนช่วง [start, end) ของแต่ละหน้า (ถ้า 1 หน้า คืนช่วงเดียวทั้งเอกสาร)
export function planPages(totalHeight: number, candidates: number[]): PagePlan[] {
  if (totalHeight <= PAGE_H_PX * FIT_ONE_PAGE_TOLERANCE) return [{ start: 0, end: totalHeight }]
  const usable = ((A4_H_MM - 2 * MARGIN_MM) / A4_W_MM) * DOC_WIDTH_PX
  const pages: PagePlan[] = []
  let start = 0
  while (totalHeight - start > usable) {
    const limit = start + usable
    // เลือกจุดตัดที่ต่ำที่สุดที่ยังไม่เกินหน้า (แต่ต้องใช้พื้นที่หน้าไปแล้วอย่างน้อย 40% ไม่งั้นตัดที่ขอบหน้าเลย)
    const cut = candidates.filter(y => y > start + usable * 0.4 && y <= limit).at(-1) ?? limit
    pages.push({ start, end: cut })
    start = cut
  }
  pages.push({ start, end: totalHeight })
  return pages
}

// ===== ฝังฟอนต์ Anuphan ลงในภาพเอง =====
// ตอนจับภาพ เบราว์เซอร์วาดเอกสารใน SVG ที่โหลดฟอนต์จากเว็บไม่ได้ ถ้าฟอนต์ไม่ถูกฝังมา ตัวหนังสือจะกลายเป็นฟอนต์สำรองที่กว้างกว่า
// ข้อความเลยตกบรรทัดใหม่ทั้งที่ความสูงเอกสารถูกวัดไว้แล้ว -> ตัวอักษรซ้อนทับกัน
// ตัวไลบรารีพยายามฝังให้อัตโนมัติ แต่บางเบราว์เซอร์ (เช่น Safari) พลาด จึงดึง CSS ฟอนต์จาก Google Fonts มาแปลงไฟล์ฟอนต์เป็น data URL แล้วส่งให้ตรงๆ
const FONT_CSS_URL = 'https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;600;700&display=swap' // ต้องตรงกับลิงก์ใน nuxt.config.ts
let fontCssPromise: Promise<string> | null = null

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export function loadFontEmbedCss(): Promise<string> {
  fontCssPromise ??= (async () => {
    const res = await fetch(FONT_CSS_URL)
    if (!res.ok) throw new Error('font css')
    const fullCss = await res.text()
    // เอกสารใช้แค่อักษรไทยกับละติน: เก็บเฉพาะ 2 ชุดนี้ (Google แบ่งไฟล์ฟอนต์ตามชุดอักษร มีคอมเมนต์ /* thai */ นำหน้าแต่ละชุด) ลดขนาดที่ต้องโหลด
    const blocks = fullCss.split(/(?=\/\* [\w-]+ \*\/)/)
    const css = blocks.length > 1 ? blocks.filter(b => /^\/\* (thai|latin) \*\//.test(b)).join('\n') || fullCss : fullCss
    const urls = [...new Set([...css.matchAll(/url\((https:\/\/[^)]+)\)/g)].map(m => m[1]!))]
    const dataUrls = new Map<string, string>()
    await Promise.all(urls.map(async (u) => {
      const fontRes = await fetch(u)
      if (!fontRes.ok) throw new Error('font file')
      dataUrls.set(u, await blobToDataUrl(await fontRes.blob()))
    }))
    return css.replace(/url\((https:\/\/[^)]+)\)/g, (_, u: string) => `url(${dataUrls.get(u)})`)
  })().catch((e) => {
    fontCssPromise = null // พลาดครั้งนี้ ครั้งหน้าลองใหม่
    throw e
  })
  return fontCssPromise
}

// จับภาพเอกสารทั้งอัน เป็น canvas ใบเดียว
async function captureCanvas(root: HTMLElement): Promise<HTMLCanvasElement> {
  const { toCanvas } = await import('html-to-image')
  await document.fonts?.ready // รอฟอนต์ Anuphan โหลดเสร็จก่อน ไม่งั้นความกว้างข้อความที่วัดจะผิด
  // ฝังฟอนต์เอง (ถ้าดึงไม่สำเร็จ ปล่อยให้ไลบรารีลองฝังเอง)
  const fontEmbedCSS = await loadFontEmbedCss().catch(() => undefined)
  const options = { pixelRatio: PIXEL_RATIO, backgroundColor: readToken('--color-card', '#FFFFFF'), ...(fontEmbedCSS ? { fontEmbedCSS } : {}) }
  // Safari: การจับภาพครั้งแรกมักได้ภาพว่าง (ฟอนต์/รูปยังไม่ถูกฝัง) จึงเรียกอุ่นเครื่องหนึ่งรอบก่อน
  if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) await toCanvas(root, options)
  return toCanvas(root, options)
}

// ตัด canvas เป็นหน้าๆ ตามแผน คืนเป็น dataURL (JPEG) + ตำแหน่งวางในหน้ากระดาษ (หน่วย mm)
export async function renderPdfPages(root: HTMLElement) {
  const candidates = breakCandidates(root)
  const totalHeight = root.getBoundingClientRect().height
  const canvas = await captureCanvas(root)
  const plan = planPages(totalHeight, candidates)
  const scaleY = canvas.height / totalHeight // อัตราส่วน px จริงของ canvas ต่อ px CSS

  return plan.map((page, index) => {
    const slice = document.createElement('canvas')
    const sy = Math.round(page.start * scaleY)
    const sh = Math.max(1, Math.round((page.end - page.start) * scaleY))
    slice.width = canvas.width
    slice.height = sh
    const ctx = slice.getContext('2d')!
    ctx.fillStyle = readToken('--color-card', '#FFFFFF')
    ctx.fillRect(0, 0, slice.width, slice.height)
    ctx.drawImage(canvas, 0, sy, canvas.width, sh, 0, 0, canvas.width, sh)

    const heightMm = ((page.end - page.start) / DOC_WIDTH_PX) * A4_W_MM
    if (plan.length === 1) {
      // 1 หน้า: ถ้าสูงเกินหน้าเล็กน้อยให้ย่อพอดี แล้วจัดกึ่งกลางแนวนอน
      const scale = Math.min(1, A4_H_MM / heightMm)
      const w = A4_W_MM * scale
      return { dataUrl: slice.toDataURL('image/jpeg', 0.95), x: (A4_W_MM - w) / 2, y: 0, w, h: heightMm * scale, index }
    }
    return { dataUrl: slice.toDataURL('image/jpeg', 0.95), x: 0, y: MARGIN_MM, w: A4_W_MM, h: heightMm, index }
  })
}

// ส่งออก: จับภาพ -> ใส่ PDF -> ดาวน์โหลดทันที
export async function exportSummaryPdf(root: HTMLElement, fileName: string) {
  const { jsPDF } = await import('jspdf')
  const pages = await renderPdfPages(root)
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  pages.forEach((p, i) => {
    if (i > 0) pdf.addPage()
    pdf.addImage(p.dataUrl, 'JPEG', p.x, p.y, p.w, p.h)
  })
  pdf.save(fileName)
}
