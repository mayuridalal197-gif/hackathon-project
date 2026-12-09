import { jsPDF } from 'jspdf'

const margin = 18

function formatAmount(value) {
  const amount = Number(value)
  return `INR ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: Number.isFinite(amount) && Math.abs(amount % 1) > 0.000001 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0)}`
}

function formatEventDate(value) {
  if (!value) return 'Date not set'
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function getEventPdfFilename(plan) {
  const eventType = plan.details?.eventType || 'event-plan'
  const slug = eventType.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `${slug || 'event-plan'}.pdf`
}

export function createEventPdf(plan, checkedItems = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const contentWidth = pageWidth - margin * 2
  let y = 24

  function addPage() {
    doc.addPage()
    y = 22
    doc.setTextColor(99, 102, 120)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.text('AGENT TRIO  /  EVENT PLAN', margin, 13)
    doc.setDrawColor(225, 226, 234)
    doc.line(margin, 17, pageWidth - margin, 17)
  }

  function ensureSpace(height) {
    if (y + height > pageHeight - 20) addPage()
  }

  function addText(value, options = {}) {
    const {
      fontSize = 10,
      bold = false,
      indent = 0,
      color = [47, 49, 61],
      gap = 2,
    } = options
    const text = String(value ?? '').trim()
    if (!text) return

    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(fontSize)
    const lines = doc.splitTextToSize(text, contentWidth - indent)
    const lineHeight = fontSize * 0.43
    let offset = 0
    while (offset < lines.length) {
      if (y + lineHeight + gap > pageHeight - 20) addPage()
      const availableLines = Math.max(1, Math.floor((pageHeight - 20 - y - gap) / lineHeight))
      const pageLines = lines.slice(offset, offset + availableLines)
      doc.setFont('helvetica', bold ? 'bold' : 'normal')
      doc.setFontSize(fontSize)
      doc.setTextColor(...color)
      doc.text(pageLines, margin + indent, y)
      y += pageLines.length * lineHeight
      offset += pageLines.length
      if (offset < lines.length) addPage()
    }
    y += gap
  }

  function addSection(title) {
    ensureSpace(15)
    doc.setFillColor(241, 239, 253)
    doc.roundedRect(margin, y, contentWidth, 9, 2, 2, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(79, 68, 173)
    doc.text(title, margin + 4, y + 6.1)
    y += 14
  }

  doc.setFillColor(91, 79, 197)
  doc.rect(0, 0, pageWidth, 14, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(255, 255, 255)
  doc.text('AGENT TRIO  /  AI EVENT PLANNER', margin, 9)

  const eventName = plan.plan?.eventSummary || `${plan.details?.eventType || 'Event'} plan`
  addText(eventName, { fontSize: 19, bold: true, color: [35, 37, 49], gap: 1 })
  addText('EVENT PLAN', { fontSize: 8, bold: true, color: [99, 87, 190], gap: 5 })

  const facts = [
    ['EVENT TYPE', plan.details?.eventType || 'Not specified'],
    ['EVENT DATE', formatEventDate(plan.details?.eventDate)],
    ['GUESTS', String(plan.details?.guestCount ?? 'Not specified')],
  ]
  const factGap = 4
  const factWidth = (contentWidth - factGap * 2) / 3
  ensureSpace(22)
  const factTop = y
  facts.forEach(([label, value], index) => {
    const x = margin + index * (factWidth + factGap)
    doc.setFillColor(248, 248, 251)
    doc.setDrawColor(232, 232, 239)
    doc.roundedRect(x, factTop, factWidth, 19, 2, 2, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.setTextColor(132, 135, 149)
    doc.text(label, x + 3, factTop + 6)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(47, 49, 61)
    doc.text(doc.splitTextToSize(String(value), factWidth - 6), x + 3, factTop + 13)
  })
  y = factTop + 24

  const budget = plan.plan?.budget
  const breakdown = Array.isArray(budget?.breakdown) ? budget.breakdown : []
  addSection('Budget breakdown')
  if (breakdown.length) {
    breakdown.forEach((item) => {
      const category = `${item.category || 'Budget item'}${item.percentage == null ? '' : `  -  ${item.percentage}%`}`
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      const lines = doc.splitTextToSize(category, contentWidth - 43)
      const rowHeight = Math.max(9, lines.length * 4.2 + 3)
      ensureSpace(rowHeight)
      doc.setTextColor(55, 57, 68)
      doc.text(lines, margin + 3, y + 4)
      doc.setFont('helvetica', 'bold')
      doc.text(formatAmount(item.amount), pageWidth - margin - 3, y + 4, { align: 'right' })
      doc.setDrawColor(239, 239, 243)
      doc.line(margin + 2, y + rowHeight, pageWidth - margin - 2, y + rowHeight)
      y += rowHeight
    })
  } else {
    addText('No budget breakdown was provided.', { color: [125, 128, 141] })
  }
  const totalBudget = Number(budget?.total ?? plan.details?.budget ?? 0)
  const allocatedCents = breakdown.reduce((sum, item) => sum + Math.round(Number(item.amount || 0) * 100), 0)
  const remaining = (Math.round(totalBudget * 100) - allocatedCents) / 100
  ensureSpace(13)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(47, 49, 61)
  doc.text(`Total budget: ${formatAmount(totalBudget)}`, margin + 3, y + 6)
  doc.setTextColor(47, 126, 109)
  doc.text(`Remaining: ${formatAmount(remaining)}`, pageWidth - margin - 3, y + 6, { align: 'right' })
  y += 13

  addSection('Event schedule')
  const schedule = Array.isArray(plan.plan?.schedule) ? plan.plan.schedule : []
  if (schedule.length) {
    schedule.forEach((slot) => {
      const time = [slot.time, slot.endTime].filter(Boolean).join(' - ')
      addText(`${time ? `${time}  |  ` : ''}${slot.title || 'Scheduled activity'}`, { bold: true, fontSize: 9, gap: 1 })
      const details = [slot.type, slot.duration].filter(Boolean).join('  |  ')
      if (details) addText(details, { fontSize: 8, indent: 3, color: [120, 123, 136], gap: 4 })
    })
  } else {
    addText('No schedule was provided.', { color: [125, 128, 141] })
  }

  addSection('Execution checklist')
  const checklist = Array.isArray(plan.plan?.tasks) && plan.plan.tasks.length
    ? plan.plan.tasks
    : Array.isArray(plan.plan?.checklist) ? plan.plan.checklist : []
  if (checklist.length) {
    checklist.forEach((task) => {
      const key = `${plan.id}:${task.id}`
      const completed = Object.prototype.hasOwnProperty.call(checkedItems, key)
        ? Boolean(checkedItems[key])
        : task.status === 'completed' || Boolean(task.completed)
      const status = completed ? 'DONE' : 'OPEN'
      addText(`[${status}]  ${task.title || 'Untitled task'}`, { bold: true, fontSize: 9, gap: 1 })
      const details = [task.owner ? `Assigned: ${task.owner}` : '', task.priority ? `Priority: ${task.priority}` : '', task.due ? `Due: ${task.due}` : ''].filter(Boolean).join('  |  ')
      if (details) addText(details, { fontSize: 8, indent: 3, color: [120, 123, 136], gap: 4 })
    })
  } else {
    addText('No checklist items were provided.', { color: [125, 128, 141] })
  }

  addSection('AI review and recommendations')
  const review = plan.plan?.review
  if (review) {
    addText(review.approved ? 'Review status: Approved' : 'Review status: Recommendations to address', {
      bold: true,
      color: review.approved ? [47, 126, 109] : [176, 112, 52],
      gap: 3,
    })
    addText(review.summary || 'No review summary was provided.', { gap: 4 })
    const issues = Array.isArray(review.issues) ? review.issues : []
    if (issues.length) {
      issues.forEach((issue) => {
        const label = [issue.severity, issue.category].filter(Boolean).join(' - ')
        if (label) addText(label, { bold: true, fontSize: 9, color: [79, 68, 173], gap: 1 })
        addText(issue.message || 'No additional details.', { fontSize: 9, indent: 3, gap: 4 })
      })
    } else {
      addText('No risks or recommendations were reported.', { color: [125, 128, 141] })
    }
  } else {
    addText('No AI review was provided for this plan.', { color: [125, 128, 141] })
  }

  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    doc.setDrawColor(225, 226, 234)
    doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(135, 138, 150)
    doc.text('Generated by Agent Trio', margin, pageHeight - 8)
    doc.text(`${page} / ${pageCount}`, pageWidth - margin, pageHeight - 8, { align: 'right' })
  }

  return doc
}
