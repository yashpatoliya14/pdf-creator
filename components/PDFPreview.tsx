'use client';

import { PhotoItem } from './PhotoUploader';

export type LayoutOption = 'image-large' | 'balanced' | 'desc-large' | 'image-only';

interface PDFPreviewProps {
  companyName: string;
  photos: PhotoItem[];
  details: Record<string, string>;
  layout?: LayoutOption;
  showIndexing?: boolean;
  subtitle?: string;
  startIndex?: number;
  brightness?: number;
  headerInside?: boolean;
  seriesSize?: number;
  seriesAlign?: 'left' | 'center' | 'right';
  textSize?: number;
}

const A4_WIDTH = 794;
const A4_HEIGHT = 1123;

function getLayoutConfig(layout: LayoutOption) {
  switch (layout) {
    case 'image-large':
      return { imgFlex: '0 0 58%', imgMax: '58%', descFlex: '1', direction: 'row' as const, imgMaxH: '340px' };
    case 'balanced':
      return { imgFlex: '0 0 48%', imgMax: '48%', descFlex: '1', direction: 'row' as const, imgMaxH: '320px' };
    case 'desc-large':
      return { imgFlex: '0 0 35%', imgMax: '35%', descFlex: '1', direction: 'row' as const, imgMaxH: '300px' };
    case 'image-only':
      return {
        imgFlex: '0 0 100%',
        imgMax: '100%',
        descFlex: '1',
        direction: 'column' as const,
        imgMaxH: '260px',
      };
  }
}

const COLORS = {
  primary: '#1e3a5f',
  primaryLight: '#2d5a8e',
  accent: '#c8913a',
  accentLight: '#e8b86a',
  text: '#1a1a2e',
  textMuted: '#5a5a6e',
  textLight: '#8a8a9a',
  border: '#d4d8e0',
  borderLight: '#e8ecf0',
  bgCard: '#f8f9fb',
  white: '#ffffff',
  pageBg: '#f3f4f6'
};

export function PDFPreview({
  companyName,
  photos,
  details,
  layout = 'image-large',
  showIndexing = true,
  subtitle = '',
  startIndex = 1,
  brightness = 100,
  headerInside = false,
  seriesSize = 16,
  seriesAlign = 'left',
  textSize = 10
}: PDFPreviewProps) {
  const cfg = getLayoutConfig(layout);
  const currentDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Group photos: 2 photos per A4 page to prevent overflow and split-image bugs
  const photosPerPage = 2;
  const pages: PhotoItem[][] = [];
  for (let i = 0; i < photos.length; i += photosPerPage) {
    pages.push(photos.slice(i, i + photosPerPage));
  }

  // Handle empty state
  if (photos.length === 0) {
    return (
      <div
        style={{
          width: `${A4_WIDTH}px`,
          height: `${A4_HEIGHT}px`,
          backgroundColor: COLORS.white,
          fontFamily: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
          color: COLORS.text,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '40px',
          boxSizing: 'border-box'
        }}
      >
        <div
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '16px',
            backgroundColor: COLORS.bgCard,
            border: `1px solid ${COLORS.border}`,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '16px',
            fontSize: '24px',
          }}
        >
          📷
        </div>
        <p style={{ color: COLORS.textLight, fontSize: '14px', margin: 0 }}>
          Add photos to preview them here
        </p>
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundColor: COLORS.pageBg,
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        alignItems: 'center',
        fontFamily: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
        color: COLORS.text,
      }}
    >
      {pages.map((pagePhotos, pageIndex) => (
        <div
          key={pageIndex}
          data-pdf-page
          style={{
            width: `${A4_WIDTH}px`,
            height: `${A4_HEIGHT}px`,
            backgroundColor: COLORS.white,
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '40px 48px',
            position: 'relative',
            boxShadow: '0 4px 10px rgba(0,0,0,0.06)',
          }}
        >
          {/* Page Top Section (Header) */}
          <div>
            {pageIndex === 0 && companyName && (
              <div
                style={{
                  position: 'relative',
                  margin: '-40px -48px 24px -48px',
                  padding: '28px 48px 20px 48px',
                  background: `linear-gradient(135deg, ${COLORS.primary} 0%, ${COLORS.primaryLight} 100%)`,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    width: '120px',
                    height: '100%',
                    background: `linear-gradient(135deg, transparent 50%, ${COLORS.accent}22 50%)`,
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: '3px',
                    background: `linear-gradient(90deg, ${COLORS.accent}, ${COLORS.accentLight}, ${COLORS.accent})`,
                  }}
                />
                <div style={{ position: 'relative', zIndex: 1 }}>
                  <h1
                    style={{
                      fontSize: '24px',
                      fontWeight: 700,
                      margin: 0,
                      color: COLORS.white,
                      letterSpacing: '0.02em',
                    }}
                  >
                    {companyName}
                  </h1>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '6px',
                    }}
                  >
                    <p
                      style={{
                        fontSize: '10px',
                        color: 'rgba(255,255,255,0.7)',
                        margin: 0,
                        textTransform: 'uppercase',
                        letterSpacing: '0.1em',
                        fontWeight: 500,
                      }}
                    >
                      {subtitle || 'Product Information'}
                    </p>
                    <p
                      style={{
                        fontSize: '9px',
                        color: 'rgba(255,255,255,0.6)',
                        margin: 0,
                      }}
                    >
                      {currentDate}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Running Header on Subsequent Pages */}
            {pageIndex > 0 && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderBottom: `1px solid ${COLORS.borderLight}`,
                  paddingBottom: '8px',
                  marginBottom: '24px',
                }}
              >
                <span style={{ fontSize: '10px', fontWeight: 700, color: COLORS.primary }}>
                  {companyName}
                </span>
                <span style={{ fontSize: '9px', color: COLORS.textLight, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {subtitle || 'Product Information'}
                </span>
              </div>
            )}

            {/* Photo Entries Grid (arranged vertically and centered vertically on all modes) */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '24px',
                flex: 1,
                justifyContent: 'center',
              }}
            >
              {pagePhotos.map((photo, index) => {
                const globalIndex = (startIndex - 1) + pageIndex * photosPerPage + index;

                const headerBlock = showIndexing ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: seriesAlign === 'center' ? 'center' : seriesAlign === 'right' ? 'flex-end' : 'flex-start',
                      marginBottom: headerInside ? '0px' : '10px',
                      borderBottom: headerInside ? `1px solid ${COLORS.borderLight}` : undefined,
                      paddingBottom: headerInside ? '8px' : undefined,
                      width: '100%',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: COLORS.primary,
                        color: COLORS.white,
                        fontWeight: 800,
                        fontSize: `${seriesSize}px`,
                        borderRadius: '6px',
                        width: `${seriesSize * 2.25}px`,
                        height: `${seriesSize * 2.25}px`,
                        flexShrink: 0,
                        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                      }}
                    >
                      {String(globalIndex + 1).padStart(2, '0')}
                    </div>
                  </div>
                ) : null;

                return (
                  <div key={photo.id} style={{ display: 'flex', flexDirection: 'column' }}>
                    {!headerInside && headerBlock}

                    {/* Entry Card */}
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        border: `1px solid ${COLORS.border}`,
                        borderRadius: '8px',
                        padding: '14px',
                        backgroundColor: COLORS.bgCard,
                        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                      }}
                    >
                      {headerInside && headerBlock}

                      {/* Card Content Split */}
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: cfg.direction,
                          gap: '16px',
                          alignItems: 'stretch',
                        }}
                      >
                        {/* Photo Container */}
                        <div
                          style={{
                            flex: cfg.imgFlex,
                            maxWidth: cfg.direction === 'row' ? cfg.imgMax : '100%',
                          }}
                        >
                          <div
                            style={{
                              borderRadius: '6px',
                              overflow: 'hidden',
                              border: `1px solid ${COLORS.border}`,
                              backgroundColor: '#f0f2f5',
                              boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                            }}
                          >
                            <img
                              src={photo.preview}
                              alt={`Photo ${globalIndex + 1}`}
                              loading="lazy"
                              style={{
                                display: 'block',
                                width: '100%',
                                height: 'auto',
                                maxHeight: cfg.imgMaxH,
                                objectFit: 'contain',
                                filter: brightness !== 100 ? `brightness(${brightness}%)` : undefined,
                              }}
                            />
                          </div>
                          <p
                            style={{
                              fontSize: '8px',
                              color: COLORS.textLight,
                              margin: '5px 0 0 0',
                              textAlign: 'center',
                              fontStyle: 'italic',
                            }}
                          >
                            Figure {globalIndex + 1}
                          </p>
                        </div>

                        {/* Description Container */}
                        <div
                          style={{
                            flex: cfg.descFlex,
                            minWidth: 0,
                            display: 'flex',
                            flexDirection: 'column',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              paddingBottom: '6px',
                              borderBottom: `2px solid ${COLORS.accent}`,
                              marginBottom: '8px',
                            }}
                          >
                            <div
                              style={{
                                width: '3px',
                                height: '12px',
                                backgroundColor: COLORS.accent,
                                borderRadius: '2px',
                              }}
                            />
                            <span
                              style={{
                                fontSize: '9px',
                                fontWeight: 700,
                                color: COLORS.primary,
                                textTransform: 'uppercase',
                                letterSpacing: '0.06em',
                              }}
                            >
                              Details
                            </span>
                          </div>

                          <style dangerouslySetInnerHTML={{ __html: `
                            .pdf-preview-desc-${photo.id} ul {
                              list-style-type: disc !important;
                              padding-left: 16px !important;
                              margin: 4px 0 !important;
                            }
                            .pdf-preview-desc-${photo.id} ol {
                              list-style-type: decimal !important;
                              padding-left: 16px !important;
                              margin: 4px 0 !important;
                            }
                            .pdf-preview-desc-${photo.id} li {
                              margin-bottom: 2px !important;
                              display: list-item !important;
                            }
                            .pdf-preview-desc-${photo.id} p {
                              margin: 0 0 6px 0 !important;
                            }
                          ` }} />
                          <div
                            className={`pdf-preview-desc-${photo.id}`}
                            style={{
                              fontSize: `${textSize}px`,
                              lineHeight: '1.65',
                              color: COLORS.text,
                              wordWrap: 'break-word' as const,
                              overflowWrap: 'break-word' as const,
                              flex: 1,
                            }}
                            dangerouslySetInnerHTML={{
                              __html:
                                details[photo.id] ||
                                `<p style="color: ${COLORS.textLight}; font-style: italic;">No description added</p>`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        {/* Page Bottom Section (Footer) */}
        <div
          style={{
            paddingTop: '12px',
            borderTop: `2px solid ${COLORS.primary}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '6px',
                height: '6px',
                backgroundColor: COLORS.accent,
                borderRadius: '50%',
              }}
            />
            <span
              style={{
                fontSize: '9px',
                fontWeight: 600,
                color: COLORS.primary,
                letterSpacing: '0.02em',
              }}
            >
              {companyName || 'Document'}
            </span>
          </div>

          <span style={{ fontSize: '8px', color: COLORS.textLight }}>
            Page {pageIndex + 1} of {pages.length}
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '8px', color: COLORS.textLight }}>
              Total: {photos.length} photo{photos.length !== 1 ? 's' : ''}
            </span>
            <div
              style={{
                width: '6px',
                height: '6px',
                backgroundColor: COLORS.accent,
                borderRadius: '50%',
              }}
            />
          </div>
        </div>
      </div>
      ))}
    </div>
  );
}
