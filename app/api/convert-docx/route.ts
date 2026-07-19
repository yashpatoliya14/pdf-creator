import { NextRequest, NextResponse } from 'next/server';
import mammoth from 'mammoth';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    if (
      !file.name.endsWith('.docx') &&
      !file.name.endsWith('.doc') &&
      file.type !==
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      return NextResponse.json(
        { error: 'Invalid file type. Please upload a .docx file.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Collect embedded images
    const extractedImages: { id: string; dataUrl: string }[] = [];
    let imageIndex = 0;

    const result = await mammoth.convertToHtml(
      { buffer },
      {
        convertImage: mammoth.images.imgElement(async (image) => {
          const imageBuffer = await image.read();
          const base64 = imageBuffer.toString('base64');
          const contentType = image.contentType || 'image/png';
          const dataUrl = `data:${contentType};base64,${base64}`;
          const id = `docx-img-${Date.now()}-${imageIndex++}`;

          extractedImages.push({ id, dataUrl });

          // Return the image with a data-id so we can reference it
          return { src: dataUrl, alt: `Image ${imageIndex}` };
        }),
      }
    );

    return NextResponse.json({
      html: result.value,
      images: extractedImages,
      messages: result.messages,
      fileName: file.name.replace(/\.(docx|doc)$/i, ''),
    });
  } catch (error) {
    console.error('Error converting DOCX:', error);
    return NextResponse.json(
      { error: 'Failed to convert the Word document. Please try again.' },
      { status: 500 }
    );
  }
}
