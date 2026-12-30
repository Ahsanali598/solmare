interface Props {
  name: string;
  alt: string;
  sizes: string;
  className?: string;
  /** Set for the main photo at the top of a page, so it loads first. */
  priority?: boolean;
}

export function Photo({ name, alt, sizes, className, priority = false }: Props) {
  return (
    <img
      className={className} alt={alt} sizes={sizes}
      src={`/photos/${name}-800.webp`}
      srcSet={`/photos/${name}-800.webp 800w, /photos/${name}-1920.webp 1920w`}
      loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} decoding="async"
    />
  );
}
