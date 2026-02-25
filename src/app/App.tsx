import React, { useState, useEffect, useRef } from 'react';
import { Canvas, CanvasRef } from './components/Canvas';
import { Toolbar } from './components/Toolbar';
import { fetchSheets, saveSheet, deleteSheet as apiDeleteSheet, checkServerHealth } from './api';
import type { BrainSheet, BrainNode } from './types';
import { toast, Toaster } from 'sonner';
import { autoLayoutNodes, countViolations } from './utils/autoLayout';

function App() {
  const [sheets, setSheets] = useState<BrainSheet[]>([]);
  const [currentSheetId, setCurrentSheetId] = useState<string>('');
  const [isViewMode, setIsViewMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [saveTimeout, setSaveTimeout] = useState<NodeJS.Timeout | null>(null);
  const canvasRef = useRef<CanvasRef>(null);

  // Load sheets on mount
  useEffect(() => {
    loadSheets();
  }, []);

  const loadSheets = async () => {
    setIsLoading(true);
    try {
      console.log('Loading sheets from server...');
      
      // Check server health first
      const isServerHealthy = await checkServerHealth();
      if (!isServerHealthy) {
        console.warn('Server health check failed. Running in offline mode.');
        toast.warning('Running in offline mode - changes will not be saved to server');
        const defaultSheet = createDefaultSheet();
        setSheets([defaultSheet]);
        setCurrentSheetId(defaultSheet.id);
        setIsLoading(false);
        return;
      }
      
      const loadedSheets = await fetchSheets();
      
      if (loadedSheets.length === 0) {
        const defaultSheet = createDefaultSheet();
        setSheets([defaultSheet]);
        setCurrentSheetId(defaultSheet.id);
        await saveSheet(defaultSheet);
      } else {
        setSheets(loadedSheets);
        setCurrentSheetId(loadedSheets[0].id);
      }
    } catch (error) {
      console.error('Error loading sheets:', error);
      // Create a default sheet even if loading fails
      const defaultSheet = createDefaultSheet();
      setSheets([defaultSheet]);
      setCurrentSheetId(defaultSheet.id);
      toast.error('Could not connect to server. Using local mode.');
    } finally {
      setIsLoading(false);
    }
  };

  const createDefaultSheet = (): BrainSheet => {
    return {
      id: Date.now().toString(),
      name: 'My First Brain Sheet',
      nodes: [],
      zoom: 1,
      panX: 0,
      panY: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  };

  // Auto-save sheet when it changes
  const handleUpdateSheet = (updatedSheet: BrainSheet) => {
    // Update local state immediately
    setSheets(sheets.map(s => s.id === updatedSheet.id ? {
      ...updatedSheet,
      updatedAt: new Date().toISOString(),
    } : s));

    // Debounce save to server
    if (saveTimeout) {
      clearTimeout(saveTimeout);
    }

    const timeout = setTimeout(async () => {
      try {
        await saveSheet({
          ...updatedSheet,
          updatedAt: new Date().toISOString(),
        });
        console.log('Sheet auto-saved');
      } catch (error) {
        console.error('Error auto-saving sheet:', error);
        toast.error('Failed to save changes');
      }
    }, 1000); // Save after 1 second of inactivity

    setSaveTimeout(timeout);
  };

  const handleCreateSheet = async () => {
    const newSheet: BrainSheet = {
      id: Date.now().toString(),
      name: `Brain Sheet ${sheets.length + 1}`,
      nodes: [],
      zoom: 1,
      panX: 0,
      panY: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setSheets([...sheets, newSheet]);
    setCurrentSheetId(newSheet.id);

    try {
      await saveSheet(newSheet);
      toast.success('New brain sheet created');
    } catch (error) {
      console.error('Error creating sheet:', error);
      toast.error('Failed to create new sheet');
    }
  };

  const handleDeleteSheet = async (sheetId: string) => {
    if (sheets.length === 1) {
      toast.error('Cannot delete the last sheet');
      return;
    }

    const confirmed = window.confirm('Are you sure you want to delete this sheet?');
    if (!confirmed) return;

    try {
      await apiDeleteSheet(sheetId);
      const newSheets = sheets.filter(s => s.id !== sheetId);
      setSheets(newSheets);
      
      if (currentSheetId === sheetId) {
        setCurrentSheetId(newSheets[0].id);
      }
      
      toast.success('Brain sheet deleted');
    } catch (error) {
      console.error('Error deleting sheet:', error);
      toast.error('Failed to delete sheet');
    }
  };

  const handleRenameSheet = async (sheetId: string, newName: string) => {
    const sheet = sheets.find(s => s.id === sheetId);
    if (!sheet) return;

    const updatedSheet = {
      ...sheet,
      name: newName,
      updatedAt: new Date().toISOString(),
    };

    setSheets(sheets.map(s => s.id === sheetId ? updatedSheet : s));

    try {
      await saveSheet(updatedSheet);
      toast.success('Brain renamed');
    } catch (error) {
      console.error('Error renaming sheet:', error);
      toast.error('Failed to rename brain');
    }
  };

  const handleCreateNode = () => {
    const currentSheet = sheets.find(s => s.id === currentSheetId);
    if (!currentSheet) return;

    const viewportCenterX = window.innerWidth / 2 - currentSheet.panX;
    const viewportCenterY = (window.innerHeight - 60) / 2 - currentSheet.panY; // Account for toolbar

    const newNode: BrainNode = {
      id: `node-${Date.now()}`,
      x: 100,
      y: 100,
      header: 'New Node',
      color: '#BAE1FF',
      text: '',
      textSize: 'medium' as const,
      boldRanges: [],
      linkRanges: [],
      connections: [],
    };

    handleUpdateSheet({
      ...currentSheet,
      nodes: [...currentSheet.nodes, newNode],
    });
  };

  const handleZoomIn = () => {
    const currentSheet = sheets.find(s => s.id === currentSheetId);
    if (!currentSheet) return;

    handleUpdateSheet({
      ...currentSheet,
      zoom: Math.min(3, currentSheet.zoom + 0.1),
    });
  };

  const handleZoomOut = () => {
    const currentSheet = sheets.find(s => s.id === currentSheetId);
    if (!currentSheet) return;

    handleUpdateSheet({
      ...currentSheet,
      zoom: Math.max(0.1, currentSheet.zoom - 0.1),
    });
  };

  const handleSelectNode = (nodeId: string) => {
    if (canvasRef.current) {
      canvasRef.current.centerOnNode(nodeId);
    }
  };

  const handleAutoLayout = () => {
    const currentSheet = sheets.find(s => s.id === currentSheetId);
    if (!currentSheet) return;

    // Count violations before layout
    const beforeViolations = countViolations(currentSheet.nodes);
    
    // Apply layout
    const layoutedNodes = autoLayoutNodes(currentSheet.nodes);

    // Count violations after layout
    const afterViolations = countViolations(layoutedNodes);

    handleUpdateSheet({
      ...currentSheet,
      nodes: layoutedNodes,
    });

    // Show detailed feedback
    if (beforeViolations.total === 0) {
      toast.info('No violations found - nodes were already well arranged!');
    } else {
      const fixed = beforeViolations.total - afterViolations.total;
      if (afterViolations.total === 0) {
        toast.success(`Fixed all ${beforeViolations.total} violations! Layout optimized.`);
      } else {
        toast.success(`Fixed ${fixed} of ${beforeViolations.total} violations. ${afterViolations.total} remaining.`);
      }
    }
  };

  const currentSheet = sheets.find(s => s.id === currentSheetId);

  if (isLoading) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading brain sheets...</p>
        </div>
      </div>
    );
  }

  if (!currentSheet) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-gray-600 mb-4">No sheet selected</p>
          <button
            onClick={handleCreateSheet}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Create First Sheet
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen flex flex-col overflow-hidden">
      <Toaster position="top-right" />
      
      <Toolbar
        isViewMode={isViewMode}
        onToggleMode={() => setIsViewMode(!isViewMode)}
        onCreateNode={handleCreateNode}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        zoom={currentSheet.zoom}
        sheets={sheets}
        currentSheetId={currentSheetId}
        onSelectSheet={setCurrentSheetId}
        onCreateSheet={handleCreateSheet}
        onDeleteSheet={handleDeleteSheet}
        onSelectNode={handleSelectNode}
        onAutoLayout={handleAutoLayout}
        onRenameSheet={handleRenameSheet}
        userEmail={''}
      />

      <div className="flex-1 relative">
        <Canvas
          sheet={currentSheet}
          isViewMode={isViewMode}
          onUpdateSheet={handleUpdateSheet}
          ref={canvasRef}
        />
      </div>
    </div>
  );
}

export default App;