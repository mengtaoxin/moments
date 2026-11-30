export type GalleryImage = {
  src: string;
  alt?: string;
  caption?: string;
};

export type ImageGalleryProps = {
  images?: GalleryImage[];
};
