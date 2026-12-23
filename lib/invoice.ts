import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"

type OrderForInvoice = {
  id: string
  status: string
  currency: string
  subtotal?: string | number
  tax?: string | number
  discount?: string | number
  shipping?: string | number
  total: string | number
  createdAt: string
  customerName?: string | null
  customerPhone?: string | null
  customerAddress?: string | null
  user?: { email?: string | null } | null
  items: Array<{
    id: string
    quantity: number
    unitPrice?: string | number
    lineTotal?: string | number
    product?: { name?: string | null } | null
    variant?: { name?: string | null; weight?: string | null } | null
  }>
}

function rgbFromCss(variable: string, fallback: [number, number, number]): [number, number, number] {
  if (typeof window === "undefined") return fallback
  let value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim().replace("#", "")
  if (value.length === 3) value = value.split("").map((c) => c + c).join("")
  if (!/^[0-9a-fA-F]{6}$/.test(value)) return fallback
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)]
}

function mix(color: [number, number, number], withColor: [number, number, number], amount: number): [number, number, number] {
  return color.map((channel, index) => Math.round(channel + (withColor[index] - channel) * amount)) as [number, number, number]
}

export const generateInvoicePDF = async (order: OrderForInvoice, brandName: string) => {
  const doc = new jsPDF()
  const pageWidth = doc.internal.pageSize.getWidth()
  const text = rgbFromCss("--foreground", [25, 24, 25])
  const primary = rgbFromCss("--primary", [244, 78, 80])
  const secondary = rgbFromCss("--secondary", [25, 24, 25])
  const accent = rgbFromCss("--blush", [255, 242, 239])
  const border = mix(text, [255, 255, 255], 0.85)

  try {
    doc.setFontSize(22)
    doc.setTextColor(...secondary)
    const width = doc.getTextWidth(brandName)
    if (width > 100) doc.setFontSize(22 * 100 / width)
    doc.text(brandName, 15, 20)

    // --- Header Info ---
    doc.setFontSize(24)
    doc.setTextColor(...text)
    doc.text("INVOICE", pageWidth - 15, 20, { align: "right" })

    doc.setFontSize(10)
    doc.setTextColor(100, 100, 100)
    const createdOn = new Date(order.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
    doc.text(`Order ID: ${order.id}`, pageWidth - 15, 28, { align: "right" })
    doc.text(`Date: ${createdOn}`, pageWidth - 15, 33, { align: "right" })
    doc.text(`Status: ${order.status.toUpperCase()}`, pageWidth - 15, 38, { align: "right" })

    // --- Divider ---
    doc.setDrawColor(...border)
    doc.line(15, 45, pageWidth - 15, 45)

    // --- Customer Details ---
    doc.setFontSize(12)
    doc.setTextColor(...text)
    doc.text("BILL TO:", 15, 55)

    doc.setFontSize(10)
    doc.setTextColor(...text)
    doc.text(order.customerName ?? "-", 15, 62)
    doc.text(order.customerPhone ?? "-", 15, 67)
    doc.text(order.user?.email ?? "-", 15, 72)

    const addressLines = doc.splitTextToSize(order.customerAddress ?? "-", 80)
    doc.text(addressLines, 15, 77)

    // --- Items Table ---
    // Dynamically calculate table start based on address height
    const addressHeight = addressLines.length * 5
    const tableStartY = Math.max(95, 77 + addressHeight + 10)

    const tableData = order.items.map((item) => [
      [item.product?.name ?? "Product", item.variant?.name || item.variant?.weight].filter(Boolean).join(" · "),
      item.quantity.toString(),
      `${order.currency} ${Number(item.unitPrice ?? 0).toFixed(2)}`,
      `${order.currency} ${Number(item.lineTotal ?? Number(item.unitPrice ?? 0) * Number(item.quantity ?? 0)).toFixed(2)}`
    ])

    autoTable(doc, {
      startY: tableStartY,
      head: [["Product Details", "Qty", "Unit Price", "Subtotal"]],
      body: tableData,
      headStyles: {
        fillColor: primary,
        textColor: [255, 255, 255],
        fontSize: 10,
        fontStyle: "bold",
      },
      styles: { fontSize: 9, cellPadding: 4 },
      columnStyles: {
        0: { cellWidth: "auto" },
        1: { halign: "left", cellWidth: 25 },
        2: { halign: "left", cellWidth: 35 },
        3: { halign: "left", cellWidth: 35 },
      },
      alternateRowStyles: { fillColor: accent },
      margin: { left: 15, right: 15 },
    })

    // --- Summary ---
    const finalY = (doc as any).lastAutoTable.finalY + 10
    const summaryX = pageWidth - 65 // Adjusted for better label alignment
    const valueX = pageWidth - 15 - 4 // Match table's internal padding (cellPadding: 4)

    doc.setFontSize(10)
    doc.setTextColor(100, 100, 100)
    doc.text("Subtotal:", summaryX, finalY)
    doc.text("Tax:", summaryX, finalY + 7)
    doc.text("Discount:", summaryX, finalY + 14)
    doc.text("Shipping:", summaryX, finalY + 21)

    // --- Line above Total ---
    doc.setDrawColor(...border)
    doc.setLineWidth(0.5)
    doc.line(summaryX, finalY + 25, pageWidth - 15, finalY + 25)

    doc.setFontSize(11)
    doc.setTextColor(...text)
    doc.text("Total:", summaryX, finalY + 31)

    doc.setFontSize(10)
    doc.setTextColor(...text)
    doc.text(`${order.currency} ${Number(order.subtotal ?? 0).toFixed(2)}`, valueX, finalY, { align: "right" })
    doc.text(`${order.currency} ${Number(order.tax ?? 0).toFixed(2)}`, valueX, finalY + 7, { align: "right" })
    doc.text(`- ${order.currency} ${Number(order.discount ?? 0).toFixed(2)}`, valueX, finalY + 14, { align: "right" })
    doc.text(`${order.currency} ${Number(order.shipping ?? 0).toFixed(2)}`, valueX, finalY + 21, { align: "right" })

    doc.setFontSize(11)
    doc.setTextColor(...primary)
    doc.setFont("helvetica", "bold")
    doc.text(`${order.currency} ${Number(order.total).toFixed(2)}`, valueX, finalY + 31, { align: "right" })

    // --- Footer ---
    doc.setFontSize(8)
    doc.setFont("helvetica", "normal")
    doc.setTextColor(150, 150, 150)
    doc.text(`Thank you for shopping with ${brandName}!`, pageWidth / 2, doc.internal.pageSize.getHeight() - 10, { align: "center" })

    doc.save(`invoice-${order.id}.pdf`)
    return true
  } catch (error) {
    console.error("PDF generation error", error)
    return false
  }
}
