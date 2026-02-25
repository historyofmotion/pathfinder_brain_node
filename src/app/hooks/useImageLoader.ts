import { useState, useEffect } from 'react';
import { fetchImage } from '../api';

// Cache for loaded images
const imageCache = new Map<string, string>();

export function useImageLoader(imageId: string | undefined): string | null {
  const [imageData, setImageData] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!imageId) {
      setImageData(null);
      return;
    }

    // Check cache first
    if (imageCache.has(imageId)) {
      setImageData(imageCache.get(imageId)!);
      return;
    }

    // Load from server
    setIsLoading(true);
    fetchImage(imageId)
      .then((data) => {
        if (data) {
          imageCache.set(imageId, data);
          setImageData(data);
        } else {
          setImageData(null);
        }
      })
      .catch((error) => {
        console.error('Error loading image:', error);
        setImageData(null);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [imageId]);

  return imageData;
}
