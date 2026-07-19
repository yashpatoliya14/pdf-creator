'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { PhotoUploader, PhotoItem } from '@/components/PhotoUploader';
import { RichTextEditor } from '@/components/RichTextEditor';
import { PDFPreview, LayoutOption } from '@/components/PDFPreview';
import { FaFileDownload, FaEye, FaEyeSlash, FaImage, FaAlignLeft, FaEquals, FaExpand, FaTimes, FaUndo, FaSpinner } from 'react-icons/fa';
import { saveStateToDB, loadStateFromDB, savePhotoToDB, loadPhotoFromDB, deletePhotoFromDB, clearStateFromDB } from '@/lib/db';

const LAYOUT_OPTIONS: { value: LayoutOption; label: string; desc: string; icon: React.ReactNode }[] = [
  { value: 'image-large', label: 'Image Larger', desc: 'Image 65% — Desc 35%', icon: <FaImage size={14} /> },
  { value: 'balanced', label: 'Balanced', desc: 'Image 50% — Desc 50%', icon: <FaEquals size={14} /> },
  { value: 'desc-large', label: 'Desc Larger', desc: 'Image 35% — Desc 65%', icon: <FaAlignLeft size={14} /> },
  { value: 'image-only', label: 'Image Only', desc: 'Full width image, desc below', icon: <FaImage size={14} /> },
];

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result as string || '');
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

export default function Page() {
  const [companyName, setCompanyName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string>();
  const [details, setDetails] = useState<Record<string, string>>({});
  const [layout, setLayout] = useState<LayoutOption>('image-large');
  const [showPreview, setShowPreview] = useState(true);
  const [showIndexing, setShowIndexing] = useState(true);
  const [startIndex, setStartIndex] = useState<number>(1);
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [brightness, setBrightness] = useState<number>(100);
  const [headerInside, setHeaderInside] = useState(false);
  const [seriesSize, setSeriesSize] = useState(16);
  const [seriesAlign, setSeriesAlign] = useState<'left' | 'center' | 'right'>('left');
  const [textSize, setTextSize] = useState(10);
  const pdfRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<boolean>(false);

  const selectedPhoto = photos.find((p) => p.id === selectedPhotoId);

  // Sync photos to IndexedDB key-by-key to avoid writing all files on every small edit
  const handlePhotosChange = useCallback(async (newPhotosOrUpdater: PhotoItem[] | ((prev: PhotoItem[]) => PhotoItem[])) => {
    setPhotos(prev => {
      const nextPhotos = typeof newPhotosOrUpdater === 'function' ? newPhotosOrUpdater(prev) : newPhotosOrUpdater;
      
      // Save newly added photos in background
      const addedPhotos = nextPhotos.filter(np => !prev.some(p => p.id === np.id));
      addedPhotos.forEach(p => {
        savePhotoToDB({
          id: p.id,
          file: p.file,
          name: p.file.name,
          type: p.file.type
        });
      });

      // Delete removed photos in background
      const deletedPhotos = prev.filter(p => !nextPhotos.some(np => np.id === p.id));
      deletedPhotos.forEach(p => {
        deletePhotoFromDB(p.id);
      });

      return nextPhotos;
    });
  }, []);

  // Load state on mount
  useEffect(() => {
    async function loadSavedState() {
      const saved = await loadStateFromDB();
      if (saved) {
        setCompanyName(saved.companyName || '');
        setSubtitle(saved.subtitle || '');
        setLayout(saved.layout as LayoutOption || 'image-large');
        setShowIndexing(saved.showIndexing !== false);
        setStartIndex(saved.startIndex ?? 1);
        setDetails(saved.details || {});
        setBrightness(saved.brightness ?? 100);
        setHeaderInside(saved.headerInside === true);
        setSeriesSize(saved.seriesSize ?? 16);
        setSeriesAlign(saved.seriesAlign || 'left');
        setTextSize(saved.textSize ?? 10);
        
        // Reconstruct Photos by loading each one individually from the separate store
        if (saved.photoIds && saved.photoIds.length > 0) {
          const reconstructed: PhotoItem[] = [];
          for (const id of saved.photoIds) {
            const photoRecord = await loadPhotoFromDB(id);
            if (photoRecord) {
              reconstructed.push({
                id: photoRecord.id,
                file: new File([photoRecord.file], photoRecord.name, { type: photoRecord.type }),
                preview: URL.createObjectURL(photoRecord.file)
              });
            }
          }
          setPhotos(reconstructed);
          if (reconstructed.length > 0) {
            setSelectedPhotoId(reconstructed[0].id);
          }
        }
      }
    }
    loadSavedState();
  }, []);

  // Save state on change (metadata only - extremely fast, instant writes!)
  useEffect(() => {
    if (photos.length === 0 && !companyName && !subtitle) return;

    const timer = setTimeout(async () => {
      await saveStateToDB({
        companyName,
        subtitle,
        layout,
        showIndexing,
        details,
        photoIds: photos.map(p => p.id),
        startIndex,
        brightness,
        headerInside,
        seriesSize,
        seriesAlign,
        textSize
      });
    }, 1000); // 1s debounce

    return () => clearTimeout(timer);
  }, [companyName, subtitle, photos, details, layout, showIndexing, startIndex, brightness, headerInside, seriesSize, seriesAlign, textSize]);

  const handleReset = async () => {
    if (confirm('Are you sure you want to clear all data and start fresh?')) {
      await clearStateFromDB();
      setCompanyName('');
      setSubtitle('');
      setPhotos([]);
      setDetails({});
      setSelectedPhotoId(undefined);
      setStartIndex(1);
      setBrightness(100);
      setHeaderInside(false);
      setSeriesSize(16);
      setSeriesAlign('left');
      setTextSize(10);
    }
  };

  const handleDetailsChange = (content: string) => {
    if (selectedPhotoId) {
      setDetails((prev) => ({
        ...prev,
        [selectedPhotoId]: content,
      }));
    }
  };

  // Handler for Word file import
  const handleWordImport = useCallback(
    (data: { html: string; images: { id: string; dataUrl: string }[]; fileName: string }) => {
      const { html, images, fileName } = data;

      if (images.length > 0) {
        const newPhotos: PhotoItem[] = [];
        const newDetails: Record<string, string> = {};

        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const body = doc.body;

        type Section = { text: string; imageDataUrl?: string };
        const sections: Section[] = [];
        let currentText = '';

        const processNode = (node: Node) => {
          if (node.nodeName === 'IMG') {
            const imgEl = node as HTMLImageElement;
            const src = imgEl.getAttribute('src') || '';
            sections.push({ text: currentText.trim(), imageDataUrl: src });
            currentText = '';
          } else if (node.nodeType === Node.TEXT_NODE) {
            currentText += node.textContent || '';
          } else if (node.nodeType === Node.ELEMENT_NODE) {
            const el = node as HTMLElement;
            if (el.children.length === 0 && !el.querySelector('img')) {
              currentText += el.outerHTML;
            } else {
              for (const child of Array.from(el.childNodes)) {
                processNode(child);
              }
            }
          }
        };

        for (const child of Array.from(body.childNodes)) {
          processNode(child);
        }

        if (currentText.trim()) {
          sections.push({ text: currentText.trim() });
        }

        const imageSections = sections.filter((s) => s.imageDataUrl);
        const textOnlySections = sections.filter((s) => !s.imageDataUrl && s.text);

        if (imageSections.length > 0) {
          imageSections.forEach((section, idx) => {
            const id = `word-${Date.now()}-${idx}`;
            const dataUrl = section.imageDataUrl!;

            const byteString = atob(dataUrl.split(',')[1] || '');
            const mimeMatch = dataUrl.match(/data:([^;]+);/);
            const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
            const ab = new ArrayBuffer(byteString.length);
            const ia = new Uint8Array(ab);
            for (let i = 0; i < byteString.length; i++) {
              ia[i] = byteString.charCodeAt(i);
            }
            const blob = new Blob([ab], { type: mimeType });
            const file = new File([blob], `${fileName}-image-${idx + 1}.${mimeType.split('/')[1] || 'png'}`, {
              type: mimeType,
            });

            newPhotos.push({
              id,
              file,
              preview: dataUrl,
            });

            let descriptionHtml = section.text || '';
            if (idx === 0 && textOnlySections.length > 0) {
              const preText = textOnlySections.map((s) => s.text).join('');
              descriptionHtml = preText + (descriptionHtml ? '<br/>' + descriptionHtml : '');
            }

            newDetails[id] = descriptionHtml || '';
          });
        } else {
          images.forEach((img, idx) => {
            const id = img.id;
            const dataUrl = img.dataUrl;

            const byteString = atob(dataUrl.split(',')[1] || '');
            const mimeMatch = dataUrl.match(/data:([^;]+);/);
            const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
            const ab = new ArrayBuffer(byteString.length);
            const ia = new Uint8Array(ab);
            for (let i = 0; i < byteString.length; i++) {
              ia[i] = byteString.charCodeAt(i);
            }
            const blob = new Blob([ab], { type: mimeType });
            const file = new File([blob], `${fileName}-image-${idx + 1}.${mimeType.split('/')[1] || 'png'}`, {
              type: mimeType,
            });

            newPhotos.push({
              id,
              file,
              preview: dataUrl,
            });

            newDetails[id] = idx === 0 ? html : '';
          });
        }

        setPhotos((prev) => {
          const next = [...prev, ...newPhotos];
          newPhotos.forEach(p => {
            savePhotoToDB({ id: p.id, file: p.file, name: p.file.name, type: p.file.type });
          });
          return next;
        });
        setDetails((prev) => ({ ...prev, ...newDetails }));

        if (newPhotos.length > 0) {
          setSelectedPhotoId(newPhotos[0].id);
        }
      } else {
        const id = `word-text-${Date.now()}`;
        const canvas = document.createElement('canvas');
        canvas.width = 400;
        canvas.height = 300;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#f3f4f6';
        ctx.fillRect(0, 0, 400, 300);
        ctx.fillStyle = '#9ca3af';
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('📄 ' + fileName, 200, 140);
        ctx.font = '12px Arial';
        ctx.fillText('Word Document', 200, 165);
        const placeholderUrl = canvas.toDataURL('image/png');

        const blob = new Blob(
          [Uint8Array.from(atob(placeholderUrl.split(',')[1]), (c) => c.charCodeAt(0))],
          { type: 'image/png' }
        );
        const file = new File([blob], `${fileName}-placeholder.png`, { type: 'image/png' });

        const newPhoto: PhotoItem = {
          id,
          file,
          preview: placeholderUrl,
        };

        setPhotos((prev) => {
          const next = [...prev, newPhoto];
          savePhotoToDB({ id: newPhoto.id, file: newPhoto.file, name: newPhoto.file.name, type: newPhoto.file.type });
          return next;
        });
        setDetails((prev) => ({ ...prev, [id]: html }));
        setSelectedPhotoId(id);
      }
    },
    []
  );

  // Handler for PDF file import (extracts full state metadata or falls back to canvas page renders)
  const handlePdfImport = useCallback(
    async (data: { html: string; images: { id: string; dataUrl: string }[]; fileName: string; importedState?: any }) => {
      const { html, images, fileName, importedState } = data;

      if (importedState) {
        // Round-trip metadata restore!
        const {
          companyName: savedCompany,
          subtitle: savedSubtitle,
          layout: savedLayout,
          showIndexing: savedIndexing,
          startIndex: savedStart,
          brightness: savedBrightness,
          headerInside: savedHeaderInside,
          seriesSize: savedSeriesSize,
          seriesAlign: savedSeriesAlign,
          textSize: savedTextSize,
          photos: savedPhotos,
          details: savedDetails
        } = importedState;

        if (savedCompany !== undefined) setCompanyName(savedCompany);
        if (savedSubtitle !== undefined) setSubtitle(savedSubtitle);
        if (savedLayout !== undefined) setLayout(savedLayout as LayoutOption);
        if (savedIndexing !== undefined) setShowIndexing(savedIndexing);
        if (savedStart !== undefined) setStartIndex(savedStart);
        if (savedBrightness !== undefined) setBrightness(savedBrightness);
        if (savedHeaderInside !== undefined) setHeaderInside(savedHeaderInside);
        if (savedSeriesSize !== undefined) setSeriesSize(savedSeriesSize);
        if (savedSeriesAlign !== undefined) setSeriesAlign(savedSeriesAlign);
        if (savedTextSize !== undefined) setTextSize(savedTextSize);

        if (Array.isArray(savedPhotos)) {
          const newPhotos: PhotoItem[] = [];
          const detailsMap: Record<string, string> = {};

          savedPhotos.forEach((p: any, idx: number) => {
            const id = `pdf-imported-${Date.now()}-${idx}`;
            
            const byteString = atob(p.dataUrl.split(',')[1] || '');
            const mimeMatch = p.dataUrl.match(/data:([^;]+);/);
            const mimeType = mimeMatch ? mimeMatch[1] : p.type || 'image/png';
            const ab = new ArrayBuffer(byteString.length);
            const ia = new Uint8Array(ab);
            for (let i = 0; i < byteString.length; i++) {
              ia[i] = byteString.charCodeAt(i);
            }
            const blob = new Blob([ab], { type: mimeType });
            const file = new File([blob], p.name || `photo-${idx + 1}.png`, {
              type: mimeType,
            });

            newPhotos.push({
              id,
              file,
              preview: p.dataUrl
            });

            detailsMap[id] = savedDetails[p.id] || '';
          });

          setPhotos((prev) => {
            const next = [...prev, ...newPhotos];
            newPhotos.forEach(p => {
              savePhotoToDB({ id: p.id, file: p.file, name: p.file.name, type: p.file.type });
            });
            return next;
          });
          setDetails((prev) => ({ ...prev, ...detailsMap }));

          if (newPhotos.length > 0) {
            setSelectedPhotoId(newPhotos[0].id);
          }
        }
      } else {
        if (images.length > 0) {
          const newPhotos: PhotoItem[] = [];
          const detailsMap: Record<string, string> = {};

          const parser = new DOMParser();
          const doc = parser.parseFromString(html, 'text/html');
          const paragraphs = Array.from(doc.querySelectorAll('p'));

          images.forEach((img, idx) => {
            const id = img.id;
            const dataUrl = img.dataUrl;

            const byteString = atob(dataUrl.split(',')[1] || '');
            const mimeMatch = dataUrl.match(/data:([^;]+);/);
            const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
            const ab = new ArrayBuffer(byteString.length);
            const ia = new Uint8Array(ab);
            for (let i = 0; i < byteString.length; i++) {
              ia[i] = byteString.charCodeAt(i);
            }
            const blob = new Blob([ab], { type: mimeType });
            const file = new File([blob], `${fileName}-page-${idx + 1}.png`, {
              type: mimeType,
            });

            newPhotos.push({
              id,
              file,
              preview: dataUrl,
            });

            const pageText = paragraphs[idx]?.innerHTML || '';
            detailsMap[id] = pageText;
          });

          setPhotos((prev) => {
            const next = [...prev, ...newPhotos];
            newPhotos.forEach(p => {
              savePhotoToDB({ id: p.id, file: p.file, name: p.file.name, type: p.file.type });
            });
            return next;
          });
          setDetails((prev) => ({ ...prev, ...detailsMap }));

          if (newPhotos.length > 0) {
            setSelectedPhotoId(newPhotos[0].id);
          }
        }
      }
    },
    []
  );

  const handleGeneratePDF = async () => {
    const container = pdfRef.current;
    if (!container) {
      alert('Please add photos and details before generating PDF.');
      return;
    }

    setIsGenerating(true);
    cancelRef.current = false;
    
    try {
      const html2canvas = (await import('html2canvas-pro')).default;
      const { jsPDF } = await import('jspdf');

      const pageElements = container.querySelectorAll('[data-pdf-page]');
      if (pageElements.length === 0) {
        alert('No pages found to generate.');
        setIsGenerating(false);
        return;
      }

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      for (let i = 0; i < pageElements.length; i++) {
        // Yield to the event loop so the UI doesn't freeze (spinner keeps spinning)
        await new Promise(resolve => setTimeout(resolve, 50));
        
        if (cancelRef.current) {
          console.log('[v0] PDF generation cancelled');
          return;
        }

        const pageEl = pageElements[i] as HTMLElement;
        
        // Clone the page element to avoid breaking the original layout
        const clone = pageEl.cloneNode(true) as HTMLElement;
        
        // Style the clone to be visible to the layout engine but placed offscreen and behind the body
        clone.style.position = 'fixed';
        clone.style.top = '0';
        clone.style.left = '0';
        clone.style.zIndex = '-99999';
        clone.style.opacity = '1';
        clone.style.visibility = 'visible';
        clone.style.width = '794px';
        clone.style.height = '1123px';
        clone.style.margin = '0';
        
        // Append directly as a top-level child of body to guarantee html2canvas succeeds in finding it
        document.body.appendChild(clone);
        
        try {
          const canvas = await html2canvas(clone, {
            scale: 1.5, // 1.5 scale is high-res enough for print but optimizes compile speed & size
            useCORS: true,
            allowTaint: true,
            backgroundColor: '#ffffff',
          });

          const imgData = canvas.toDataURL('image/jpeg', 0.88); // Optimize compressed quality
          
          if (i > 0) {
            pdf.addPage();
          }
          
          pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
        } finally {
          // Remove the temporary clone from DOM
          document.body.removeChild(clone);
        }
      }

      // Serialize state and convert photo files to base64 data URLs
      const serializedPhotos = await Promise.all(
        photos.map(async (p) => {
          const dataUrl = await fileToDataUrl(p.file);
          return {
            id: p.id,
            name: p.file.name,
            type: p.file.type,
            dataUrl
          };
        })
      );

      const stateJson = JSON.stringify({
        companyName,
        subtitle,
        layout,
        showIndexing,
        startIndex,
        brightness,
        headerInside,
        seriesSize,
        seriesAlign,
        textSize,
        photos: serializedPhotos,
        details
      });

      pdf.setProperties({
        title: companyName || 'Product Report',
        subject: subtitle || 'Product Details',
        keywords: stateJson
      });

      pdf.save(`${companyName || 'document'}.pdf`);
      console.log('[v0] PDF generated successfully');
    } catch (error) {
      console.error('[v0] Error generating PDF:', error);
      alert(`Error generating PDF: ${error instanceof Error ? error.message : String(error)}`);
    } finally {

      setIsGenerating(false);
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
                onClick={handleReset}
                className="gap-2 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                title="Reset / Start Fresh"
              >
                <FaUndo size={14} />
                Reset
              </Button>

              <Button
                variant="outline"
                onClick={() => setShowPreview(!showPreview)}
                className="gap-2"
              >
                {showPreview ? <FaEyeSlash size={18} /> : <FaEye size={18} />}
                {showPreview ? 'Hide' : 'Show'} Preview
              </Button>

              {isGenerating && (
                <Button
                  variant="outline"
                  onClick={() => { cancelRef.current = true; }}
                  className="gap-2 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  <FaTimes size={18} />
                  Cancel
                </Button>
              )}

              <Button
                onClick={handleGeneratePDF}
                disabled={photos.length === 0 || !companyName || isGenerating}
                className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
              >
                {isGenerating ? (
                  <FaSpinner className="animate-spin" size={18} />
                ) : (
                  <FaFileDownload size={18} />
                )}
                {isGenerating ? 'Generating...' : 'Generate PDF'}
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
            <div className="min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Company Name
              </label>
              <Input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Enter your company name"
                className="max-w-md"
              />
            </div>

            {/* Subtitle */}
            <div className="min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                PDF Subtitle
              </label>
              <Input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g. Product Information, Site Report..."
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
            <div className="flex items-center gap-4 h-[38px] pb-1">
              <label className="inline-flex items-center cursor-pointer gap-2 select-none">
                <input
                  type="checkbox"
                  checked={showIndexing}
                  onChange={(e) => setShowIndexing(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 border-gray-300 focus:ring-blue-500 cursor-pointer"
                />
                <span className="text-sm font-medium text-gray-700">Number indexing per photo</span>
              </label>
              {showIndexing && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500">Start at:</span>
                  <Input 
                    type="number"
                    value={startIndex || ''}
                    onChange={(e) => setStartIndex(parseInt(e.target.value) || 1)}
                    className="w-20 h-8 text-sm"
                    min={1}
                  />
                </div>
              )}
            </div>

            {/* Series Inside Card Checkbox */}
            <div className="flex items-center gap-4 h-[38px] pb-1">
              <label className="inline-flex items-center cursor-pointer gap-2 select-none">
                <input
                  type="checkbox"
                  checked={headerInside}
                  onChange={(e) => setHeaderInside(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 border-gray-300 focus:ring-blue-500 cursor-pointer"
                />
                <span className="text-sm font-medium text-gray-700">Series Inside Card</span>
              </label>
            </div>

            {/* Series Badge Alignment */}
            <div className="min-w-[120px]">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Series Align
              </label>
              <select
                value={seriesAlign}
                onChange={(e) => setSeriesAlign(e.target.value as 'left' | 'center' | 'right')}
                className="w-full h-[38px] px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </div>

            {/* Photo Brightness Slider */}
            <div className="min-w-[150px]">
              <label className="block text-sm font-medium text-gray-700 mb-2 flex justify-between">
                <span>Photo Brightness</span>
                <span className="font-bold text-blue-600">{brightness}%</span>
              </label>
              <div className="flex items-center gap-3 h-[38px]">
                <input
                  type="range"
                  min="50"
                  max="250"
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Series Number Font Size Slider */}
            <div className="min-w-[130px]">
              <label className="block text-sm font-medium text-gray-700 mb-2 flex justify-between">
                <span>Series Size</span>
                <span className="font-bold text-blue-600">{seriesSize}px</span>
              </label>
              <div className="flex items-center gap-3 h-[38px]">
                <input
                  type="range"
                  min="10"
                  max="24"
                  value={seriesSize}
                  onChange={(e) => setSeriesSize(Number(e.target.value))}
                  className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Description Text Size Slider */}
            <div className="min-w-[130px]">
              <label className="block text-sm font-medium text-gray-700 mb-2 flex justify-between">
                <span>Desc Size</span>
                <span className="font-bold text-blue-600">{textSize}px</span>
              </label>
              <div className="flex items-center gap-3 h-[38px]">
                <input
                  type="range"
                  min="8"
                  max="18"
                  value={textSize}
                  onChange={(e) => setTextSize(Number(e.target.value))}
                  className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content — 3 columns: Photos + Editor + Preview */}
      <div className="max-w-7xl mx-auto px-6 py-6">
        <div
          className={`grid grid-cols-1 ${
            showPreview ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
          } gap-6`}
          style={{ height: 'calc(100vh - 220px)', minHeight: '500px' }}
        >
          {/* Left: Photo Uploader */}
          <div className="min-h-0 flex flex-col">
            <Card className="flex-1 p-6 flex flex-col min-h-0 overflow-hidden">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex-shrink-0">Photos & Files</h2>
              <div className="flex-1 min-h-0 overflow-y-auto">
                <PhotoUploader
                photos={photos}
                onPhotosChange={handlePhotosChange}
                onPhotoSelect={setSelectedPhotoId}
                selectedPhotoId={selectedPhotoId}
                onWordImport={handleWordImport}
                onPdfImport={handlePdfImport}
              />
              </div>
            </Card>
          </div>

          {/* Middle: Rich Text Editor + Title */}
          <div className="min-h-0 flex flex-col">
            <Card className="flex-1 p-6 flex flex-col min-h-0 overflow-hidden">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex-shrink-0">
                {selectedPhoto ? `Photo ${photos.findIndex((p) => p.id === selectedPhotoId) + 1} Details` : 'Select a photo'}
              </h2>

              {selectedPhoto ? (
                <div className="flex flex-col gap-4 flex-1 min-h-0">
                  {/* Rich text editor */}
                  <div className="flex-1 min-h-0 flex flex-col">
                    <label className="block text-xs font-medium text-gray-500 mb-1">
                      Content
                    </label>
                    <RichTextEditor
                      key={selectedPhotoId}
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
            <div className="min-h-0 flex flex-col">
              <Card className="flex-1 p-4 flex flex-col bg-gray-50 overflow-hidden text-gray-900 min-h-0">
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
                      photos={photos.slice(0, 4)}
                      details={details}
                      layout={layout}
                      showIndexing={showIndexing}
                      startIndex={startIndex}
                      subtitle={subtitle}
                      brightness={brightness}
                      headerInside={headerInside}
                      seriesSize={seriesSize}
                      seriesAlign={seriesAlign}
                      textSize={textSize}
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
            <li>✓ Upload photos using the upload button (select multiple at once)</li>
            <li>✓ Import a Word (.docx) file to auto-extract images and text</li>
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
                  layout={layout}
                  showIndexing={showIndexing}
                  startIndex={startIndex}
                  subtitle={subtitle}
                  brightness={brightness}
                  headerInside={headerInside}
                  seriesSize={seriesSize}
                  seriesAlign={seriesAlign}
                  textSize={textSize}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hidden container: rendered off-screen to ensure browser computes layout & paint for html2canvas */}
      <div
        style={{
          position: 'fixed',
          top: '-9999px',
          left: '-9999px',
          width: '794px',
          pointerEvents: 'none',
          opacity: 0,
          zIndex: -9999,
        }}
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
            layout={layout}
            showIndexing={showIndexing}
            startIndex={startIndex}
            subtitle={subtitle}
            brightness={brightness}
            headerInside={headerInside}
            seriesSize={seriesSize}
            seriesAlign={seriesAlign}
            textSize={textSize}
          />
        </div>
      </div>
    </main>
  );
}
