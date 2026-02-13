// Using global window variable for pdfjsLib injected via index.html to avoid build complexities with workers
// in this specific "no build step" simulation environment or simple CRA setup.

export const extractTextFromPDF = async (file: File): Promise<string> => {
  try {
    const arrayBuffer = await file.arrayBuffer();
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pdfjs = (window as any).pdfjsLib;
    
    if (!pdfjs) {
      throw new Error("PDF.js library not loaded");
    }

    const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const pageText = textContent.items.map((item: any) => item.str).join(' ');
      fullText += pageText + '\n';
    }

    return fullText;
  } catch (error) {
    console.error("Error parsing PDF:", error);
    throw new Error("Failed to extract text from PDF");
  }
};
