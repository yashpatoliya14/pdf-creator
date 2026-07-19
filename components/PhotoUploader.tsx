'use client';

import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Image from 'next/image';
import { useRef, useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { FaUpload, FaTrash, FaGripVertical, FaFileWord, FaSpinner, FaFilePdf } from 'react-icons/fa';
import { compressImage } from '@/lib/compressImage';
import { convertDocxClientSide } from '@/lib/docxParser';
import { convertPdfClientSide } from '@/lib/pdfParser';

export interface PhotoItem {
  id: string;
  file: File;
  preview: string;
}

interface PhotoUploaderProps {
  photos: PhotoItem[];
  onPhotosChange: (photos: PhotoItem[]) => void;
  onPhotoSelect: (id: string) => void;
  selectedPhotoId?: string;
  onWordImport?: (data: { html: string; images: { id: string; dataUrl: string }[]; fileName: string }) => void;
  onPdfImport?: (data: { pages: { text: string; dataUrl: string }[]; fileName: string }) => void;
}

function SortablePhotoItem({
  photo,
  index,
  isSelected,
  onSelect,
  onDelete,
}: {
  photo: PhotoItem;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: photo.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative group cursor-pointer rounded-lg overflow-hidden border-2 transition-all photo-item-card ${
        isSelected ? 'border-blue-500 shadow-lg' : 'border-gray-200 hover:border-gray-300'
      }`}
      onClick={onSelect}
    >
      <div className="relative w-full h-32 bg-gray-100">
        <Image
          src={photo.preview}
          alt="Photo"
          fill
          className="object-cover"
        />
        {/* Photo number badge */}
        <div className="absolute bottom-1.5 left-1.5 bg-black/60 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">
          {index + 1}
        </div>
      </div>

      <div className="absolute top-2 left-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          {...attributes}
          {...listeners}
          className="bg-white rounded-md p-1.5 shadow hover:shadow-md"
          title="Drag to reorder"
        >
          <FaGripVertical size={16} className="text-gray-600" />
        </button>
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className="absolute top-2 right-2 bg-red-500 text-white rounded-md p-1.5 shadow opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
        title="Delete photo"
      >
        <FaTrash size={16} />
      </button>
    </div>
  );
}

export function PhotoUploader({
  photos,
  onPhotosChange,
  onPhotoSelect,
  selectedPhotoId,
  onWordImport,
  onPdfImport,
}: PhotoUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const wordInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const [isImportingWord, setIsImportingWord] = useState(false);
  const [isImportingPdf, setIsImportingPdf] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressCount, setCompressCount] = useState(0);
  const [compressProgress, setCompressProgress] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      distance: 8,
    })
  );

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    addPhotoFiles(files);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const addPhotoFiles = useCallback(async (files: File[]) => {
    const imageFiles = files.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    setIsCompressing(true);
    setCompressCount(imageFiles.length);
    setCompressProgress(0);

    try {
      const compressedResults: { file: File; preview: string }[] = [];
      const batchSize = 3;

      for (let i = 0; i < imageFiles.length; i += batchSize) {
        const batch = imageFiles.slice(i, i + batchSize);
        const batchResults = await Promise.all(
          batch.map((f) => compressImage(f))
        );
        compressedResults.push(...batchResults);
        setCompressProgress((prev) => Math.min(prev + batch.length, imageFiles.length));
      }

      const newPhotos = compressedResults.map(({ file, preview }) => ({
        id: `${Date.now()}-${Math.random()}`,
        file,
        preview,
      }));

      onPhotosChange([...photos, ...newPhotos]);

      // Auto-select the first new photo if none selected
      if (!selectedPhotoId && newPhotos.length > 0) {
        onPhotoSelect(newPhotos[0].id);
      }
    } catch (err) {
      console.error('Compression error, using originals:', err);
      // Fallback to uncompressed
      const newPhotos = imageFiles.map((file) => ({
        id: `${Date.now()}-${Math.random()}`,
        file,
        preview: URL.createObjectURL(file),
      }));
      onPhotosChange([...photos, ...newPhotos]);
    } finally {
      setIsCompressing(false);
      setCompressCount(0);
      setCompressProgress(0);
    }
  }, [photos, onPhotosChange, onPhotoSelect, selectedPhotoId]);

  const handleWordFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (wordInputRef.current) {
      wordInputRef.current.value = '';
    }

    setIsImportingWord(true);
    try {
      const data = await convertDocxClientSide(file);
      onWordImport?.(data);
    } catch (error) {
      console.error('Error importing Word file:', error);
      alert(error instanceof Error ? error.message : 'Failed to import Word file. Please try again.');
    } finally {
      setIsImportingWord(false);
    }
  };

  const handlePdfFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (pdfInputRef.current) {
      pdfInputRef.current.value = '';
    }

    setIsImportingPdf(true);
    try {
      const data = await convertPdfClientSide(file);
      onPdfImport?.(data);
    } catch (error) {
      console.error('Error importing PDF file:', error);
      alert(error instanceof Error ? error.message : 'Failed to import PDF file. Please try again.');
    } finally {
      setIsImportingPdf(false);
    }
  };

  // Drag-and-drop handlers for the upload zone
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      // Check if any file is a .docx
      const docxFile = files.find(
        (f) => f.name.toLowerCase().endsWith('.docx') || f.name.toLowerCase().endsWith('.doc')
      );
      if (docxFile && onWordImport) {
        setIsImportingWord(true);
        convertDocxClientSide(docxFile)
          .then((data) => onWordImport(data))
          .catch((err) => {
            console.error('Error importing Word file:', err);
            alert('Failed to import Word file.');
          })
          .finally(() => setIsImportingWord(false));
      }

      // Check if any file is a .pdf
      const pdfFile = files.find(
        (f) => f.name.toLowerCase().endsWith('.pdf')
      );
      if (pdfFile && onPdfImport) {
        setIsImportingPdf(true);
        convertPdfClientSide(pdfFile)
          .then((data) => onPdfImport(data))
          .catch((err) => {
            console.error('Error importing PDF file:', err);
            alert('Failed to import PDF file.');
          })
          .finally(() => setIsImportingPdf(false));
      }

      // Process image files
      const imageFiles = files.filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length > 0) {
        addPhotoFiles(imageFiles);
      }
    }
  }, [addPhotoFiles, onWordImport, onPdfImport]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = photos.findIndex((p) => p.id === active.id);
      const newIndex = photos.findIndex((p) => p.id === over.id);

      onPhotosChange(arrayMove(photos, oldIndex, newIndex));
    }
  };

  const handleDeletePhoto = (id: string) => {
    const newPhotos = photos.filter((p) => p.id !== id);
    onPhotosChange(newPhotos);

    if (selectedPhotoId === id && newPhotos.length > 0) {
      onPhotoSelect(newPhotos[0].id);
    }
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Upload Buttons */}
      <div className="flex-shrink-0 flex flex-col gap-2">
        <Button
          onClick={() => fileInputRef.current?.click()}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white"
          disabled={isCompressing}
        >
          {isCompressing ? (
            <FaSpinner className="mr-2 animate-spin" size={18} />
          ) : (
            <FaUpload className="mr-2" size={18} />
          )}
          {isCompressing ? `Compressing (${compressProgress}/${compressCount})...` : 'Upload Photos'}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
        />

        <Button
          onClick={() => wordInputRef.current?.click()}
          variant="outline"
          className="w-full border-indigo-300 text-indigo-700 hover:bg-indigo-50 hover:border-indigo-400"
          disabled={isImportingWord || isImportingPdf}
        >
          {isImportingWord ? (
            <FaSpinner className="mr-2 animate-spin" size={18} />
          ) : (
            <FaFileWord className="mr-2" size={18} />
          )}
          {isImportingWord ? 'Importing...' : 'Import Word File'}
        </Button>
        <input
          ref={wordInputRef}
          type="file"
          accept=".docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={handleWordFileSelect}
          className="hidden"
        />

        <Button
          onClick={() => pdfInputRef.current?.click()}
          variant="outline"
          className="w-full border-red-300 text-red-700 hover:bg-red-50 hover:border-red-400"
          disabled={isImportingWord || isImportingPdf}
        >
          {isImportingPdf ? (
            <FaSpinner className="mr-2 animate-spin" size={18} />
          ) : (
            <FaFilePdf className="mr-2" size={18} />
          )}
          {isImportingPdf ? 'Importing...' : 'Import PDF File'}
        </Button>
        <input
          ref={pdfInputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handlePdfFileSelect}
          className="hidden"
        />
      </div>

      {/* Photo List */}
      {photos.length > 0 && (
        <div className="flex-1 overflow-y-auto">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-gray-500">
              {photos.length} photo{photos.length !== 1 ? 's' : ''}
            </span>
          </div>
          <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
            <SortableContext items={photos.map((p) => p.id)} strategy={verticalListSortingStrategy}>
              <div className="grid grid-cols-2 gap-3">
                {photos.map((photo, index) => (
                  <SortablePhotoItem
                    key={photo.id}
                    photo={photo}
                    index={index}
                    isSelected={selectedPhotoId === photo.id}
                    onSelect={() => onPhotoSelect(photo.id)}
                    onDelete={() => handleDeletePhoto(photo.id)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      )}

      {/* Empty State — Drag & Drop Zone */}
      {photos.length === 0 && (
        <div
          className={`flex-1 flex items-center justify-center border-2 border-dashed rounded-lg transition-colors ${
            isDragOver
              ? 'border-blue-400 bg-blue-50'
              : 'border-gray-300 bg-gray-50'
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="text-center">
            {isDragOver ? (
              <>
                <FaUpload size={32} className="text-blue-500 mx-auto mb-2 animate-bounce" />
                <p className="text-blue-600 text-sm font-medium">Drop files here</p>
              </>
            ) : (
              <>
                <FaUpload size={32} className="text-gray-400 mx-auto mb-2" />
                <p className="text-gray-500 text-sm">No photos uploaded yet</p>
                <p className="text-gray-400 text-xs mt-1">
                  Upload photos or drag & drop files here
                </p>
                <p className="text-gray-400 text-xs mt-0.5">
                  Supports images, .docx, and .pdf files
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
