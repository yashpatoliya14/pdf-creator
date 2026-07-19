export async function convertDocxClientSide(file: File): Promise<{
  html: string;
  images: { id: string; dataUrl: string }[];
  fileName: string;
}> {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  const extractedImages: { id: string; dataUrl: string }[] = [];
  let imageIndex = 0;

  const result = await mammoth.convertToHtml(
    { arrayBuffer },
    {
      convertImage: mammoth.images.imgElement(async (image) => {
        const imageBuffer = await image.read();
        
        // Fast ArrayBuffer to base64 conversion in browser
        let binary = '';
        const bytes = new Uint8Array(imageBuffer);
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64 = window.btoa(binary);
        
        const contentType = image.contentType || 'image/png';
        const dataUrl = `data:${contentType};base64,${base64}`;
        const id = `docx-img-${Date.now()}-${imageIndex++}`;

        extractedImages.push({ id, dataUrl });

        return { src: dataUrl, alt: `Image ${imageIndex}` };
      }),
    }
  );

  return {
    html: result.value,
    images: extractedImages,
    fileName: file.name.replace(/\.(docx|doc)$/i, ''),
  };
}
