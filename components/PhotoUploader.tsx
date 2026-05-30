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
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { FaUpload, FaTrash, FaGripVertical } from 'react-icons/fa';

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
}

function SortablePhotoItem({
  photo,
  isSelected,
  onSelect,
  onDelete,
}: {
  photo: PhotoItem;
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
      className={`relative group cursor-pointer rounded-lg overflow-hidden border-2 transition-all ${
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
}: PhotoUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      distance: 8,
    })
  );

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);

    const newPhotos = files.map((file) => ({
      id: `${Date.now()}-${Math.random()}`,
      file,
      preview: URL.createObjectURL(file),
    }));

    onPhotosChange([...photos, ...newPhotos]);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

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
      <div className="flex-shrink-0">
        <Button
          onClick={() => fileInputRef.current?.click()}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white"
        >
          <FaUpload className="mr-2" size={18} />
          Upload Photos
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
        />
      </div>

      {photos.length > 0 && (
        <div className="flex-1 overflow-y-auto">
          <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
            <SortableContext items={photos.map((p) => p.id)} strategy={verticalListSortingStrategy}>
              <div className="grid grid-cols-2 gap-3">
                {photos.map((photo) => (
                  <SortablePhotoItem
                    key={photo.id}
                    photo={photo}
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

      {photos.length === 0 && (
        <div className="flex-1 flex items-center justify-center border-2 border-dashed border-gray-300 rounded-lg bg-gray-50">
          <div className="text-center">
            <FaUpload size={32} className="text-gray-400 mx-auto mb-2" />
            <p className="text-gray-500 text-sm">No photos uploaded yet</p>
            <p className="text-gray-400 text-xs mt-1">Upload photos to get started</p>
          </div>
        </div>
      )}
    </div>
  );
}
