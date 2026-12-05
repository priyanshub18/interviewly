import html2canvas from "html2canvas";
import jsPDF from "jspdf";

/**
 * Exports a DOM element containing the rendered ResumeDocument to a clean,
 * high-DPI A4 PDF, automatically paginating if content exceeds one page.
 */
export async function exportResumeElementToPdf(
  element: HTMLElement,
  candidateName: string,
): Promise<void> {
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#ffffff",
    logging: false,
    windowWidth: element.scrollWidth,
  });

  const pdf = new jsPDF("p", "mm", "a4");
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 8;
  const printableWidth = pageWidth - margin * 2;
  const printableHeight = pageHeight - margin * 2;

  const imgWidth = printableWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;

  const imgData = canvas.toDataURL("image/png", 1.0);

  if (imgHeight <= printableHeight) {
    pdf.addImage(imgData, "PNG", margin, margin, imgWidth, imgHeight);
  } else {
    // Slice vertically into clean A4 pages so long resumes never squash to unreadable text
    const pxPerMm = canvas.width / imgWidth;
    const pageSliceHeightPx = Math.floor(printableHeight * pxPerMm);
    let offsetY = 0;
    let pageIndex = 0;

    while (offsetY < canvas.height) {
      const sliceHeight = Math.min(pageSliceHeightPx, canvas.height - offsetY);
      const pageCanvas = document.createElement("canvas");
      pageCanvas.width = canvas.width;
      pageCanvas.height = sliceHeight;

      const ctx = pageCanvas.getContext("2d");
      if (!ctx) break;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      ctx.drawImage(
        canvas,
        0,
        offsetY,
        canvas.width,
        sliceHeight,
        0,
        0,
        canvas.width,
        sliceHeight,
      );

      const pageImgData = pageCanvas.toDataURL("image/png", 1.0);
      const renderedHeightMm = (sliceHeight * imgWidth) / canvas.width;

      if (pageIndex > 0) {
        pdf.addPage();
      }
      pdf.addImage(pageImgData, "PNG", margin, margin, imgWidth, renderedHeightMm);

      offsetY += sliceHeight;
      pageIndex += 1;
    }
  }

  const fileBase =
    candidateName
      .trim()
      .replace(/[^a-zA-Z0-9\s_-]/g, "")
      .replace(/\s+/g, "_") || "My";
  pdf.save(`${fileBase}_Resume.pdf`);
}
