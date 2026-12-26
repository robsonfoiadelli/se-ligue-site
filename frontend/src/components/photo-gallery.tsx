import React, { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
// CodeFronts CSS Aspect-Ratio Justified Gallery (MIT), adapted for React.
// https://codefronts.com/snippets/css-image-gallery/css-aspect-ratio-justified-gallery/
const assetRatios: Record<string, number> = {
  'assets/home/momento-1.jpg': 1,
  'assets/home/momento-2.jpg': 1,
  'assets/home/momento-3.jpg': 1,
  'assets/home/momento-4.jpg': 1,
  'assets/home/turma.jpg': 1024 / 682,
  ...Object.fromEntries(
    ['encontros', ...Array.from({ length: 5 }, (_, i) => `galeria-${i + 1}`)].map((name) => [
      `assets/fejef/${name}.jpg`,
      1600 / 1067,
    ]),
  ),
};
type Photo = {
  src: string;
  alt?: string;
  caption?: string;
  width?: number;
  height?: number;
  ratio?: number;
};
function photoRatio(photo: Photo, loaded?: number) {
  const supplied = photo.ratio || (photo.width && photo.height ? photo.width / photo.height : 0);
  const local = photo.src.split(/[?#]/)[0].replace(/^\.?\//, '');
  const ratio = loaded || supplied || assetRatios[local] || 1;
  return Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
}
export function PhotoGallery({
  items = [],
  previewCount = 6,
}: {
  items?: Photo[];
  previewCount?: number;
}) {
  const [expanded, setExpanded] = useState(false),
    [small, setSmall] = useState(
      () => typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches,
    ),
    [ratios, setRatios] = useState<Record<string, number>>({});
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const media = matchMedia('(max-width: 600px)');
    const update = () => setSmall(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const visible = expanded ? items : items.slice(0, previewCount),
    count = small ? 2 : 3;
  const rows = Array.from({ length: Math.ceil(visible.length / count) }, (_, i) =>
    visible.slice(i * count, (i + 1) * count),
  );
  return (
    <div className="sl-photo-gallery">
      <div
        className="sl-photo-gallery__gallery native-moment-gallery"
        aria-label="Galeria de momentos"
      >
        {rows.map((row, index) => (
          <div className="sl-photo-gallery__row" key={index}>
            {row.map((photo, i) => (
              <figure
                key={photo.src + i}
                className="sl-photo-gallery__item"
                style={{ '--r': photoRatio(photo, ratios[photo.src]) } as React.CSSProperties}
              >
                <img
                  src={photo.src}
                  alt={photo.alt || ''}
                  loading="lazy"
                  decoding="async"
                  width={photo.width}
                  height={photo.height}
                  onLoad={(event) => {
                    const image = event.currentTarget;
                    // Read only image metadata for uploads; CSS alone sizes and justifies rows.
                    if (image.naturalWidth && image.naturalHeight) {
                      const ratio = image.naturalWidth / image.naturalHeight;
                      setRatios((previous) =>
                        previous[photo.src] === ratio
                          ? previous
                          : { ...previous, [photo.src]: ratio },
                      );
                    }
                  }}
                />
                {photo.caption && <figcaption>{photo.caption}</figcaption>}
              </figure>
            ))}
          </div>
        ))}
      </div>
      {items.length > previewCount && (
        <button
          type="button"
          className="site-text-link sl-photo-gallery__toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? 'Mostrar menos fotos' : `Ver mais ${items.length - previewCount} fotos`}
          <ArrowUpRight aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
