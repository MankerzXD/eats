import imageCompression from 'browser-image-compression';

export interface CompressImageOptions {
  maxWidthOrHeight?: number;
  initialQuality?: number;
  fileType?: string;
}

/**
 * Compresses an image file in the browser to WebP before uploading to Supabase Storage.
 * Complies with SaaS requirements: maxWidthOrHeight: 800, initialQuality: 0.8, fileType: 'image/webp'
 */
export async function compressProductImage(
  file: File,
  options: CompressImageOptions = {}
): Promise<File> {
  const compressionOptions = {
    maxSizeMB: 1,
    maxWidthOrHeight: options.maxWidthOrHeight ?? 800,
    useWebWorker: true,
    fileType: options.fileType ?? 'image/webp',
    initialQuality: options.initialQuality ?? 0.8,
  };

  try {
    const compressedBlob = await imageCompression(file, compressionOptions);
    const fileNameWithoutExt = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
    const webpFile = new File([compressedBlob], `${fileNameWithoutExt}.webp`, {
      type: 'image/webp',
    });
    return webpFile;
  } catch (error) {
    console.warn('Image compression failed, falling back to original file:', error);
    return file;
  }
}
