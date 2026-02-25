import { useCallback, useEffect, useRef } from 'react';
import type { BrainSheet } from '../../types';

interface UseCanvasZoomProps {
  sheet: BrainSheet;
  onUpdateSheet: (sheet: BrainSheet) => void;
}

export function useCanvasZoom({ sheet, onUpdateSheet }: UseCanvasZoomProps) {
  const canvasRef = useRef<HTMLDivElement>(null);

  const handleZoom = useCallback((delta: number, mouseX?: number, mouseY?: number) => {
    const oldZoom = sheet.zoom;
    const newZoom = Math.max(0.1, Math.min(3, sheet.zoom + delta));
    
    // If mouse position is provided, zoom towards the cursor
    if (mouseX !== undefined && mouseY !== undefined) {
      // Calculate the world coordinates at the mouse position before zoom
      const worldX = (mouseX - sheet.panX) / oldZoom;
      const worldY = (mouseY - sheet.panY) / oldZoom;
      
      // Calculate new pan to keep the same world point under the cursor
      const newPanX = mouseX - worldX * newZoom;
      const newPanY = mouseY - worldY * newZoom;
      
      onUpdateSheet({ 
        ...sheet, 
        zoom: newZoom,
        panX: newPanX,
        panY: newPanY
      });
    } else {
      // Fallback to simple zoom without adjusting pan
      onUpdateSheet({ ...sheet, zoom: newZoom });
    }
  }, [sheet, onUpdateSheet]);

  // Handle zoom with Scroll (no modifier key needed)
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.05 : 0.05;
      handleZoom(delta, e.clientX, e.clientY);
    };

    const element = canvasRef.current;
    if (element) {
      element.addEventListener('wheel', handleWheel, { passive: false });
      return () => element.removeEventListener('wheel', handleWheel);
    }
  }, [handleZoom]);

  return { handleZoom, canvasRef };
}