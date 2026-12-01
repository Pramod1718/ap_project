import Image, { type ImageProps } from "next/image";

const productBlurPlaceholder =
  "data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cfilter id='b'%3E%3CfeGaussianBlur stdDeviation='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' fill='%23e8e5da' filter='url(%23b)'/%3E%3C/svg%3E";

export function ProductImage(props: ImageProps & { alt: string }) {
  const { alt, ...imageProps } = props;

  return (
    <Image
      {...imageProps}
      alt={alt}
      placeholder="blur"
      blurDataURL={productBlurPlaceholder}
      unoptimized
    />
  );
}
