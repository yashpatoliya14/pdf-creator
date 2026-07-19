function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export async function convertPdfClientSide(file: File): Promise<{
  html: string;
  images: { id: string; dataUrl: string }[];
  fileName: string;
  importedState?: any;
}> {
  if (typeof window === 'undefined') {
    throw new Error('This function can only be run in the browser.');
  }

  // Dynamically import pdfjs-dist inside the browser-only execution path
  const pdfjs = await import('pdfjs-dist');

  // Configure worker
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  // Try to parse metadata keywords first for perfect round-trip extraction
  try {
    const { info } = await pdf.getMetadata();
    // pdf.js maps metadata keys differently based on versions, check both
    const keywords = info?.Keywords || info?.keywords || (info as any)?.Custom?.keywords;
    if (keywords) {
      const parsed = JSON.parse(keywords);
      if (parsed && Array.isArray(parsed.photos)) {
        return {
          html: '',
          images: [],
          fileName: file.name.replace(/\.pdf$/i, ''),
          importedState: parsed
        };
      }
    }
  } catch (e) {
    console.log('PDF metadata parsing skipped or failed, falling back to canvas extraction:', e);
  }

  const numPages = pdf.numPages;
  const images: { id: string; dataUrl: string }[] = [];
  let html = '';

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    
    // Render page to canvas at 2x scale for high quality rendering
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    
    if (!context) {
      throw new Error('Could not get 2d context from canvas');
    }
    
    canvas.height = viewport.height;
    canvas.width = viewport.width;
    
    await page.render({
      canvasContext: context,
      viewport: viewport,
    }).promise;
    
    const dataUrl = canvas.toDataURL('image/png');
    const id = `pdf-img-${Date.now()}-${i}`;
    images.push({ id, dataUrl });

    // Extract text
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item: any) => ('str' in item ? item.str : ''))
      .filter((str) => str.trim() !== '')
      .join(' ');

    const escapedPageText = escapeHtml(pageText);
      
    // Format text and image so page/DOM parser splits it page-by-page
    html += `<p>${escapedPageText}</p><img src="${dataUrl}" />`;
  }

  return {
    html,
    images,
    fileName: file.name.replace(/\.pdf$/i, ''),
  };
}
