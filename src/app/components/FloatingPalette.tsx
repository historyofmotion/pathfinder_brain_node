import React from 'react';
import { Palette, Type, Bold, Image as ImageIcon, Link2 } from 'lucide-react';
import { PASTEL_COLORS } from '../types';
import type { BrainNode } from '../types';
import { saveImage } from '../api';

interface FloatingPaletteProps {
  selectedNode: BrainNode | null;
  onUpdateNode: (node: BrainNode) => void;
  onStartConnection?: () => void;
  position: { x: number; y: number };
}

export function FloatingPalette({ selectedNode, onUpdateNode, onStartConnection, position }: FloatingPaletteProps) {
  const [showColorPicker, setShowColorPicker] = React.useState(false);
  const [showTextSize, setShowTextSize] = React.useState(false);
  const [showConnections, setShowConnections] = React.useState(false);

  if (!selectedNode) return null;

  const handleColorChange = (color: string) => {
    onUpdateNode({ ...selectedNode, color });
    setShowColorPicker(false);
  };

  const handleTextSizeChange = (size: 'small' | 'medium' | 'large') => {
    onUpdateNode({ ...selectedNode, textSize: size });
    setShowTextSize(false);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const imageData = event.target?.result as string;
        
        // Generate a unique image ID
        const imageId = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        
        try {
          // Save image to server
          await saveImage(imageId, imageData);
          
          // Update node with image reference
          onUpdateNode({ ...selectedNode, imageId });
        } catch (error) {
          console.error('Error saving image:', error);
          // Fallback: store locally in memory for this session
          onUpdateNode({ ...selectedNode, imageId });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveConnection = (connId: string) => {
    onUpdateNode({
      ...selectedNode,
      connections: selectedNode.connections.filter(id => id !== connId),
    });
  };

  return (
    <div
      className="fixed bg-white rounded-lg shadow-xl border border-gray-200 p-2 flex gap-2 z-40"
      style={{
        left: position.x,
        top: position.y,
      }}
    >
      {/* Color Picker */}
      <div className="relative">
        <button
          onClick={() => setShowColorPicker(!showColorPicker)}
          className="p-2 hover:bg-gray-100 rounded flex items-center gap-1"
          title="Change color"
        >
          <div
            className="w-6 h-6 rounded-full border-2 border-gray-400"
            style={{ backgroundColor: selectedNode.color }}
          />
        </button>
        {showColorPicker && (
          <div className="absolute top-full left-0 mt-1 bg-white rounded-lg shadow-lg border border-gray-200 p-2 flex gap-2 z-50">
            {PASTEL_COLORS.map((color) => (
              <button
                key={color}
                onClick={() => handleColorChange(color)}
                className="w-6 h-6 rounded-full border-2 border-gray-300 hover:border-gray-500 hover:scale-110 transition-transform"
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Text Size */}
      <div className="relative">
        <button
          onClick={() => setShowTextSize(!showTextSize)}
          className="p-2 hover:bg-gray-100 rounded"
          title="Text size"
        >
          <Type className="w-5 h-5" />
        </button>
        {showTextSize && (
          <div className="absolute top-full left-0 mt-1 bg-white rounded-lg shadow-lg border border-gray-200 p-2 flex flex-col gap-1 z-50 min-w-[140px]">
            <button
              onClick={() => handleTextSizeChange('small')}
              className="px-3 py-1.5 hover:bg-gray-100 rounded text-left text-xs"
            >
              Small
            </button>
            <button
              onClick={() => handleTextSizeChange('medium')}
              className="px-3 py-1.5 hover:bg-gray-100 rounded text-left text-base"
            >
              Medium
            </button>
            <button
              onClick={() => handleTextSizeChange('large')}
              className="px-3 py-1.5 hover:bg-gray-100 rounded text-left text-xl"
            >
              Large
            </button>
          </div>
        )}
      </div>

      {/* Image Upload */}
      <label className="p-2 hover:bg-gray-100 rounded cursor-pointer" title="Add image">
        <ImageIcon className="w-5 h-5" />
        <input
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          className="hidden"
        />
      </label>
    </div>
  );
}