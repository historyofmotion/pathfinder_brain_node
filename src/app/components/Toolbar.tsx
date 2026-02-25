import React from 'react';
import { Plus, ZoomIn, ZoomOut, ChevronDown, Info, List, Trash2, Edit2 } from 'lucide-react';
import type { BrainSheet } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { toast } from 'sonner';

interface ToolbarProps {
  isViewMode: boolean;
  onToggleMode: () => void;
  onCreateNode: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  zoom: number;
  sheets: BrainSheet[];
  currentSheetId: string;
  onSelectSheet: (sheetId: string) => void;
  onCreateSheet: () => void;
  onDeleteSheet: (sheetId: string) => void;
  onRenameSheet: (sheetId: string, newName: string) => void;
  onSelectNode: (nodeId: string) => void;
  onAutoLayout?: () => void;
  userEmail?: string;
}

export function Toolbar({
  isViewMode,
  onToggleMode,
  onCreateNode,
  onZoomIn,
  onZoomOut,
  zoom,
  sheets,
  currentSheetId,
  onSelectSheet,
  onCreateSheet,
  onDeleteSheet,
  onRenameSheet,
  onSelectNode,
  onAutoLayout,
  userEmail,
}: ToolbarProps) {
  const [showSheetMenu, setShowSheetMenu] = React.useState(false);
  const [showNodeMenu, setShowNodeMenu] = React.useState(false);
  const [showShortcuts, setShowShortcuts] = React.useState(false);
  const [editingSheetId, setEditingSheetId] = React.useState<string | null>(null);
  const [editingSheetName, setEditingSheetName] = React.useState('');
  const [deleteConfirmSheet, setDeleteConfirmSheet] = React.useState<string | null>(null);
  const currentSheet = sheets.find(s => s.id === currentSheetId);
  
  const sheetMenuRef = React.useRef<HTMLDivElement>(null);
  const nodeMenuRef = React.useRef<HTMLDivElement>(null);
  const shortcutsRef = React.useRef<HTMLDivElement>(null);

  // Click outside to close menus
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (sheetMenuRef.current && !sheetMenuRef.current.contains(event.target as Node)) {
        setShowSheetMenu(false);
        setEditingSheetId(null);
      }
      if (nodeMenuRef.current && !nodeMenuRef.current.contains(event.target as Node)) {
        setShowNodeMenu(false);
      }
      if (shortcutsRef.current && !shortcutsRef.current.contains(event.target as Node)) {
        setShowShortcuts(false);
      }
    }; document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleRenameSubmit = (sheetId: string) => {
    if (editingSheetName.trim()) {
      onRenameSheet(sheetId, editingSheetName.trim());
    }
    setEditingSheetId(null);
    setEditingSheetName('');
  };

  return (
    <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between shadow-sm">
      <div className="flex items-center gap-4">
        {/* App Title */}
        <h1 className="text-xl font-bold text-gray-800">Pathfinder Brain</h1>

        {/* Brain Selector */}
        <div className="relative">
          <button
            onClick={() => setShowSheetMenu(!showSheetMenu)}
            className="flex items-center gap-2 px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg"
          >
            <span className="font-medium">{currentSheet?.name || 'Select Brain'}</span>
            <ChevronDown className="w-4 h-4" />
          </button>

          {showSheetMenu && (
            <div className="absolute top-full left-0 mt-1 bg-white rounded-lg shadow-xl border border-gray-200 min-w-[250px] z-50" ref={sheetMenuRef}>
              <div className="py-1">
                {sheets.map(sheet => (
                  <div
                    key={sheet.id}
                    className={`${
                      sheet.id === currentSheetId ? 'bg-blue-50' : ''
                    }`}
                  >
                    {editingSheetId === sheet.id ? (
                      <div className="px-4 py-2 flex items-center gap-2">
                        <input
                          type="text"
                          value={editingSheetName}
                          onChange={(e) => setEditingSheetName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleRenameSubmit(sheet.id);
                            } else if (e.key === 'Escape') {
                              setEditingSheetId(null);
                              setEditingSheetName('');
                            }
                          }}
                          onBlur={() => handleRenameSubmit(sheet.id)}
                          className="flex-1 px-2 py-1 border border-blue-500 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          autoFocus
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          onSelectSheet(sheet.id);
                          setShowSheetMenu(false);
                        }}
                        className="w-full text-left px-4 py-2 hover:bg-gray-100 flex items-center justify-between group"
                      >
                        <span className="flex-1">{sheet.name}</span>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingSheetId(sheet.id);
                              setEditingSheetName(sheet.name);
                            }}
                            className="p-1 hover:bg-gray-200 rounded cursor-pointer"
                            title="Rename"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-gray-600" />
                          </div>
                          {sheets.length > 1 && (
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteConfirmSheet(sheet.id);
                              }}
                              className="p-1 hover:bg-red-100 rounded cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-red-600" />
                            </div>
                          )}
                        </div>
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="border-t border-gray-200 py-1">
                <button
                  onClick={() => {
                    onCreateSheet();
                    setShowSheetMenu(false);
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-gray-100 text-blue-600 font-medium"
                >
                  + New Brain
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Node List Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowNodeMenu(!showNodeMenu)}
            className="flex items-center gap-2 px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg"
            title="Jump to node"
          >
            <List className="w-4 h-4" />
            <span className="text-sm">Nodes</span>
            <ChevronDown className="w-4 h-4" />
          </button>

          {showNodeMenu && currentSheet && (
            <div className="absolute top-full left-0 mt-1 bg-white rounded-lg shadow-xl border border-gray-200 min-w-[200px] max-h-[400px] overflow-y-auto z-50" ref={nodeMenuRef}>
              {currentSheet.nodes.length === 0 ? (
                <div className="px-4 py-3 text-sm text-gray-500 italic">No nodes yet</div>
              ) : (
                <div className="py-1">
                  {currentSheet.nodes.map(node => (
                    <button
                      key={node.id}
                      onClick={() => {
                        onSelectNode(node.id);
                        setShowNodeMenu(false);
                      }}
                      className="w-full text-left px-4 py-1.5 hover:bg-gray-100 flex items-center gap-2"
                    >
                      <div
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: node.color }}
                      />
                      <span className="truncate text-sm font-normal">{node.header}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Mode Toggle as a slider switch */}
        <div className="relative inline-flex items-center">
          <button
            onClick={onToggleMode}
            className="relative w-32 h-9 bg-gray-200 rounded-full transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            style={{
              backgroundColor: isViewMode ? '#10b981' : '#3b82f6'
            }}
          >
            <span
              className="absolute top-0.5 left-0.5 w-16 h-8 bg-white rounded-full shadow-md transform transition-transform duration-300 flex items-center justify-center text-xs font-semibold"
              style={{
                transform: isViewMode ? 'translateX(3.5rem)' : 'translateX(0)'
              }}
            >
              {isViewMode ? 'View' : 'Edit'}
            </span>
          </button>
        </div>

        {/* Create Node */}
        <button
          onClick={onCreateNode}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          title="Create new node (or press 'n')"
        >
          <Plus className="w-4 h-4" />
          New Node
        </button>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
          <button
            onClick={onZoomOut}
            className="p-2 hover:bg-gray-200 rounded"
            title="Zoom out (Ctrl + -)"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="px-3 text-sm font-medium">{Math.round(zoom * 100)}%</span>
          <button
            onClick={onZoomIn}
            className="p-2 hover:bg-gray-200 rounded"
            title="Zoom in (Ctrl + +)"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>

        {/* Info Button with Shortcuts Flyout */}
        <div className="relative">
          <button
            onClick={() => setShowShortcuts(!showShortcuts)}
            className="p-2 hover:bg-gray-100 rounded-lg"
            title="Keyboard shortcuts"
          >
            <Info className="w-5 h-5 text-gray-600" />
          </button>

          {showShortcuts && (
            <div className="absolute top-full right-0 mt-1 bg-white rounded-lg shadow-xl border border-gray-200 p-4 z-50 w-80" ref={shortcutsRef}>
              <div className="font-semibold mb-3 text-gray-800">Keyboard Shortcuts</div>
              <div className="space-y-2 text-sm text-gray-700">
                <div className="flex justify-between">
                  <span><kbd className="px-2 py-1 bg-gray-100 rounded text-xs">N</kbd> Create new node</span>
                </div>
                <div className="flex justify-between">
                  <span><kbd className="px-2 py-1 bg-gray-100 rounded text-xs">C</kbd> Create connection (select node first)</span>
                </div>
                <div className="flex justify-between">
                  <span><kbd className="px-2 py-1 bg-gray-100 rounded text-xs">1-9</kbd> Jump to connection (select node first)</span>
                </div>
                <div className="flex justify-between">
                  <span><kbd className="px-2 py-1 bg-gray-100 rounded text-xs">PgUp/PgDn</kbd> Cycle connections</span>
                </div>
                <div className="flex justify-between">
                  <span><kbd className="px-2 py-1 bg-gray-100 rounded text-xs">Enter</kbd> Navigate to highlighted connection</span>
                </div>
                <div className="flex justify-between">
                  <span><kbd className="px-2 py-1 bg-gray-100 rounded text-xs">Space</kbd> + <kbd className="px-2 py-1 bg-gray-100 rounded text-xs">Click</kbd> Pan canvas</span>
                </div>
                <div className="flex justify-between">
                  <span><kbd className="px-2 py-1 bg-gray-100 rounded text-xs">Ctrl</kbd> + <kbd className="px-2 py-1 bg-gray-100 rounded text-xs">+/-</kbd> Zoom in/out</span>
                </div>
                <div className="flex justify-between">
                  <span><kbd className="px-2 py-1 bg-gray-100 rounded text-xs">Ctrl</kbd> + <kbd className="px-2 py-1 bg-gray-100 rounded text-xs">Scroll</kbd> Zoom in/out</span>
                </div>
                <div className="flex justify-between">
                  <span><kbd className="px-2 py-1 bg-gray-100 rounded text-xs">Alt</kbd> + <kbd className="px-2 py-1 bg-gray-100 rounded text-xs">Drag</kbd> Duplicate node</span>
                </div>
                <div className="flex justify-between">
                  <span><kbd className="px-2 py-1 bg-gray-100 rounded text-xs">Double-click</kbd> image for full view</span>
                </div>
                <div className="flex justify-between">
                  <span><kbd className="px-2 py-1 bg-gray-100 rounded text-xs">Esc</kbd> Cancel action</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={deleteConfirmSheet !== null}
        title="Delete Brain?"
        message={`Are you sure you want to delete "${sheets.find(s => s.id === deleteConfirmSheet)?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={() => {
          if (deleteConfirmSheet) {
            onDeleteSheet(deleteConfirmSheet);
            setDeleteConfirmSheet(null);
            setShowSheetMenu(false);
          }
        }}
        onCancel={() => setDeleteConfirmSheet(null)}
      />
    </div>
  );
}