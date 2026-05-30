'use client';

import { PhotoItem } from './PhotoUploader';

export type LayoutOption = 'image-large' | 'balanced' | 'desc-large' | 'image-only';

interface PDFPreviewProps {
  companyName: string;
  photos: PhotoItem[];
  details: Record<string, string>;
  titles?: Record<string, string>;
  layout?: LayoutOption;
  showIndexing?: boolean;
}

// A4 at 96dpi: 794px × 1123px
const A4_WIDTH = 794;

function getLayoutConfig(layout: LayoutOption) {
  switch (layout) {
    case 'image-large':
      return { imgFlex: '0 0 63%', imgMax: '63%', descFlex: '1', direction: 'row' as const, imgMaxH: '240px' };
    case 'balanced':
      return { imgFlex: '0 0 48%', imgMax: '48%', descFlex: '1', direction: 'row' as const, imgMaxH: '220px' };
    case 'desc-large':
      return { imgFlex: '0 0 33%', imgMax: '33%', descFlex: '1', direction: 'row' as const, imgMaxH: '200px' };
    case 'image-only':
      return { imgFlex: '0 0 100%', imgMax: '100%', descFlex: '1', direction: 'column' as const, imgMaxH: '300px' };
  }
}

export function PDFPreview({ companyName, photos, details, titles = {}, layout = 'image-large', showIndexing = true }: PDFPreviewProps) {
  const cfg = getLayoutConfig(layout);

  return (
    <div
      style={{
        width: `${A4_WIDTH}px`,
        backgroundColor: '#ffffff',
        fontFamily: 'Arial, Helvetica, sans-serif',
        color: '#1a1a1a',
      }}
    >
      {/* Header */}
      {companyName && (
        <div
          style={{
            borderBottom: '3px solid #2563eb',
            paddingBottom: '12px',
            marginBottom: '20px',
            padding: '24px 32px 12px 32px',
          }}
        >
          <h1
            style={{
              fontSize: '22px',
              fontWeight: 700,
              margin: 0,
              color: '#111827',
            }}
          >
            {companyName}
          </h1>
          <p
            style={{
              fontSize: '10px',
              color: '#6b7280',
              margin: '4px 0 0 0',
            }}
          >
            Generated PDF Document
          </p>
        </div>
      )}

      {/* Photos with Details */}
      <div style={{ padding: '0 32px 24px 32px' }}>
        {photos.map((photo, index) => {
          const title = titles[photo.id] || 'Description';

          return (
            <div
              key={photo.id}
              style={{
                marginBottom: '16px',
                pageBreakInside: 'avoid',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexDirection: cfg.direction,
                  gap: '14px',
                  alignItems: cfg.direction === 'row' ? 'flex-start' : 'stretch',
                  border: '1px solid #e5e7eb',
                  borderRadius: '6px',
                  padding: '12px',
                  backgroundColor: '#fafafa',
                }}
              >
                {/* Photo */}
                <div
                  style={{
                    flex: cfg.imgFlex,
                    maxWidth: cfg.direction === 'row' ? cfg.imgMax : '100%',
                  }}
                >
                  {/* Optional Number badge */}
                  {showIndexing && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        marginBottom: '6px',
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: '#2563eb',
                          color: '#ffffff',
                          fontWeight: 700,
                          fontSize: '10px',
                          borderRadius: '9999px',
                          width: '18px',
                          height: '18px',
                        }}
                      >
                        {index + 1}
                      </span>
                    </div>
                  )}
                  {/* Image */}
                  <div
                    style={{
                      borderRadius: '4px',
                      overflow: 'hidden',
                      border: '1px solid #d1d5db',
                      backgroundColor: '#f3f4f6',
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.preview}
                      alt={`Photo ${index + 1}`}
                      style={{
                        display: 'block',
                        width: '100%',
                        height: 'auto',
                        maxHeight: cfg.imgMaxH,
                        objectFit: 'contain',
                      }}
                    />
                  </div>
                </div>

                {/* Description */}
                <div
                  style={{
                    flex: cfg.descFlex,
                    minWidth: 0,
                    paddingTop: cfg.direction === 'row' ? '28px' : '0',
                    maxHeight: cfg.direction === 'row' ? '260px' : 'none',
                    overflow: 'hidden',
                  }}
                >
                  <h3
                    style={{
                      fontSize: '10px',
                      fontWeight: 600,
                      color: '#6b7280',
                      textTransform: 'uppercase' as const,
                      letterSpacing: '0.05em',
                      margin: '0 0 5px 0',
                      borderBottom: '1px solid #e5e7eb',
                      paddingBottom: '3px',
                    }}
                  >
                    {title}
                  </h3>
                  <div
                    style={{
                      fontSize: '10px',
                      lineHeight: '1.5',
                      color: '#374151',
                      wordWrap: 'break-word' as const,
                      overflowWrap: 'break-word' as const,
                    }}
                    dangerouslySetInnerHTML={{
                      __html:
                        details[photo.id] ||
                        '<p style="color: #9ca3af; font-style: italic;">No description added</p>',
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty state */}
      {photos.length === 0 && (
        <div
          style={{
            textAlign: 'center',
            padding: '48px 32px',
          }}
        >
          <p style={{ color: '#9ca3af', fontSize: '13px' }}>
            Add photos to preview them here
          </p>
        </div>
      )}

      {/* Footer */}
      {photos.length > 0 && (
        <div
          style={{
            margin: '0 32px',
            padding: '10px 0',
            borderTop: '2px solid #2563eb',
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '9px',
            color: '#9ca3af',
          }}
        >
          <span>{companyName || 'Document'}</span>
          <span>Total Photos: {photos.length}</span>
        </div>
      )}
    </div>
  );
}
