'use client';

import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { PhotoUploader, PhotoItem } from '@/components/PhotoUploader';
import { RichTextEditor } from '@/components/RichTextEditor';
import { PDFPreview, LayoutOption } from '@/components/PDFPreview';
import { FaFileDownload, FaEye, FaEyeSlash, FaImage, FaAlignLeft, FaEquals, FaExpand, FaTimes } from 'react-icons/fa';

const LAYOUT_OPTIONS: { value: LayoutOption; label: string; desc: string; icon: React.ReactNode }[] = [
  { value: 'image-large', label: 'Image Larger', desc: 'Image 65% — Desc 35%', icon: <FaImage size={14} /> },
  { value: 'balanced', label: 'Balanced', desc: 'Image 50% — Desc 50%', icon: <FaEquals size={14} /> },
  { value: 'desc-large', label: 'Desc Larger', desc: 'Image 35% — Desc 65%', icon: <FaAlignLeft size={14} /> },
  { value: 'image-only', label: 'Image Only', desc: 'Full width image, desc below', icon: <FaImage size={14} /> },
];

export default function Page() {
  const [companyName, setCompanyName] = useState('');
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string>();
  const [details, setDetails] = useState<Record<string, string>>({});
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [layout, setLayout] = useState<LayoutOption>('image-large');
  const [showPreview, setShowPreview] = useState(true);
  const [showIndexing, setShowIndexing] = useState(true);
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);
  const pdfRef = useRef<HTMLDivElement>(null);

  const selectedPhoto = photos.find((p) => p.id === selectedPhotoId);

  const handleDetailsChange = (content: string) => {
    if (selectedPhotoId) {
      setDetails((prev) => ({
        ...prev,
        [selectedPhotoId]: content,
      }));
    }
  };

  const handleTitleChange = (value: string) => {
    if (selectedPhotoId) {
      setTitles((prev) => ({
        ...prev,
        [selectedPhotoId]: value,
      }));
    }
  };

  const handleGeneratePDF = async () => {
    if (!pdfRef.current) {
      alert('Please add photos and details before generating PDF.');
      return;
    }

    try {
      const html2canvas = (await import('html2canvas-pro')).default;
      const { jsPDF } = await import('jspdf');

      const canvas = await html2canvas(pdfRef.current, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        width: 794,
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth - 20;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 10;

      pdf.addImage(imgData, 'JPEG', 10, position, imgWidth, imgHeight);
      heightLeft -= pageHeight - 20;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight + 10;
        pdf.addPage();
        pdf.addImage(imgData, 'JPEG', 10, position, imgWidth, imgHeight);
        heightLeft -= pageHeight - 20;
      }

      pdf.save(`${companyName || 'document'}.pdf`);
      console.log('[v0] PDF generated successfully');
    } catch (error) {
      console.error('[v0] Error generating PDF:', error);
      alert('Error generating PDF. Please try again.');
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">PDF Creator</h1>
              <p className="text-sm text-gray-500 mt-1">
                Create beautiful PDFs with photos and descriptions
              </p>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setShowPreview(!showPreview)}
                className="gap-2"
              >
                {showPreview ? <FaEyeSlash size={18} /> : <FaEye size={18} />}
                {showPreview ? 'Hide' : 'Show'} Preview
              </Button>

              <Button
                onClick={handleGeneratePDF}
                disabled={photos.length === 0 || !companyName}
                className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
              >
                <FaFileDownload size={18} />
                Generate PDF
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Settings Bar: Company Name + Layout + Indexing */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex flex-wrap items-end gap-6">
            {/* Company Name */}
            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Company Name (for PDF header)
              </label>
              <Input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Enter your company name"
                className="max-w-md"
              />
            </div>

            {/* Layout Selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                PDF Layout
              </label>
              <div className="flex gap-1.5">
                {LAYOUT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setLayout(opt.value)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-all ${
                      layout === opt.value
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-white text-gray-600 border-gray-300 hover:border-blue-300 hover:bg-blue-50'
                    }`}
                    title={opt.desc}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-400 mt-1">
                {LAYOUT_OPTIONS.find((o) => o.value === layout)?.desc}
              </p>
            </div>

            {/* Number Indexing Options */}
            <div className="flex items-center h-[38px] pb-1">
              <label className="inline-flex items-center cursor-pointer gap-2 select-none">
                <input
                  type="checkbox"
                  checked={showIndexing}
                  onChange={(e) => setShowIndexing(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 border-gray-300 focus:ring-blue-500 cursor-pointer"
                />
                <span className="text-sm font-medium text-gray-700">Number indexing per photo</span>
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content — 3 columns: Photos + Editor + Preview */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Photo Uploader */}
          <div>
            <Card className="h-full p-6 flex flex-col">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Photos</h2>
              <PhotoUploader
                photos={photos}
                onPhotosChange={setPhotos}
                onPhotoSelect={setSelectedPhotoId}
                selectedPhotoId={selectedPhotoId}
              />
            </Card>
          </div>

          {/* Middle: Rich Text Editor + Title */}
          <div>
            <Card className="h-full p-6 flex flex-col">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                {selectedPhoto ? `Photo ${photos.findIndex((p) => p.id === selectedPhotoId) + 1} Details` : 'Select a photo'}
              </h2>

              {selectedPhoto ? (
                <div className="flex flex-col gap-4 flex-1">
                  {/* Editable title */}
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">
                      Description Title
                    </label>
                    <Input
                      type="text"
                      value={titles[selectedPhotoId!] || ''}
                      onChange={(e) => handleTitleChange(e.target.value)}
                      placeholder="e.g. Description, Notes, Findings..."
                      className="text-sm"
                    />
                  </div>

                  {/* Rich text editor */}
                  <div className="flex-1">
                    <label className="block text-xs font-medium text-gray-500 mb-1">
                      Content
                    </label>
                    <RichTextEditor
                      value={details[selectedPhotoId!] || ''}
                      onChange={handleDetailsChange}
                      placeholder="Describe this photo..."
                    />
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center text-gray-400">
                  <p>Select a photo to add details</p>
                </div>
              )}
            </Card>
          </div>

          {/* Right: Scaled-down PDF Preview (thumbnail, no scroll) */}
          {showPreview && (
            <div>
              <Card className="p-4 flex flex-col bg-gray-50 overflow-hidden text-gray-900">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-gray-900">Preview</h2>
                    <span className="text-xs text-gray-400">A4</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsFullscreenPreview(true)}
                    className="h-7 w-7 text-gray-500 hover:text-gray-900"
                    title="Fullscreen Preview"
                  >
                    <FaExpand size={14} />
                  </Button>
                </div>
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    /* A4 aspect ratio: 794/1123 ≈ 0.707, so height = width / 0.707 */
                    paddingBottom: '141.4%',
                    overflow: 'hidden',
                    borderRadius: '4px',
                    border: '1px solid #d1d5db',
                    backgroundColor: '#ffffff',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '794px',
                      transformOrigin: 'top left',
                      /* Scale 794px to fit ~280px container width: 280/794 ≈ 0.35 */
                      transform: 'scale(var(--preview-scale, 0.35))',
                    }}
                  >
                    <PDFPreview
                      companyName={companyName}
                      photos={photos}
                      details={details}
                      titles={titles}
                      layout={layout}
                      showIndexing={showIndexing}
                    />
                  </div>
                </div>
              </Card>
            </div>
          )}
        </div>

        {/* Info Box */}
        <Card className="mt-8 p-6 bg-blue-50 border-blue-200">
          <h3 className="font-semibold text-blue-900 mb-2">How to use:</h3>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>✓ Enter your company name at the top</li>
            <li>✓ Choose a PDF layout (Image Larger, Balanced, Desc Larger, or Image Only)</li>
            <li>✓ Upload photos using the upload button</li>
            <li>✓ Select each photo, set a custom title, and add descriptions</li>
            <li>✓ Drag photos to reorder them in your PDF</li>
            <li>✓ Click &quot;Generate PDF&quot; to download your document</li>
          </ul>
        </Card>
      </div>

      {/* Fullscreen Preview Modal */}
      {isFullscreenPreview && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl flex flex-col max-w-4xl w-full h-[90vh] overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Full Screen PDF Preview</h2>
                <p className="text-xs text-gray-500">Real A4 format sizing</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsFullscreenPreview(false)}
                className="h-8 w-8 text-gray-500 hover:text-gray-900"
              >
                <FaTimes size={18} />
              </Button>
            </div>

            {/* Scrollable Preview Area */}
            <div className="flex-1 overflow-y-auto p-8 bg-gray-100 flex justify-center">
              <div className="shadow-lg border border-gray-200 bg-white rounded">
                <PDFPreview
                  companyName={companyName}
                  photos={photos}
                  details={details}
                  titles={titles}
                  layout={layout}
                  showIndexing={showIndexing}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hidden off-screen: actual PDF capture element */}
      <div
        style={{ position: 'absolute', left: '-9999px', top: 0 }}
        data-pdf-container
      >
        <div
          ref={pdfRef}
          style={{ width: '794px' }}
        >
          <PDFPreview
            companyName={companyName}
            photos={photos}
            details={details}
            titles={titles}
            layout={layout}
            showIndexing={showIndexing}
          />
        </div>
      </div>
    </main>
  );
}
