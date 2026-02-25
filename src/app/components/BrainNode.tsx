import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Image as ImageIcon, Link2, Plus, Trash2, Maximize2 } from 'lucide-react';
import type { BrainNode as BrainNodeType, BrainSheet } from '../types';
import { NodeLinksMenu } from './NodeLinksMenu';
import { RichTextEditor } from './RichTextEditor';
import { RichTextDisplay } from './RichTextDisplay';
import { useImageLoader } from '../hooks/useImageLoader';
import { deleteImage } from '../api';

interface BrainNodeProps {
  node: BrainNodeType;
  zoom: number;
  isViewMode: boolean;
  isSelected: boolean;
  onUpdate: (node: BrainNodeType) => void;
  onDelete: () => void;
  onStartConnection?: (nodeId: string) => void;
  onSelect: () => void;
  getNodeName: (nodeId: string) => string;
  onCreateConnectedNode: (direction: 'left' | 'right' | 'up' | 'down') => void;
  highlightedConnectionId?: string | null;
  sheet: BrainSheet;
  onSelectNode: (nodeId: string) => void;
  onRemoveConnection?: (fromId: string, toId: string) => void;
  onCreateConnection?: () => void;
  onZoomToNode?: (nodeId: string) => void;
}

export function BrainNode({
  node,
  zoom,
  isViewMode,
  isSelected,
  onUpdate,
  onDelete,
  onStartConnection,
  onSelect,
  getNodeName,
  onCreateConnectedNode,
  highlightedConnectionId,
  sheet,
  onSelectNode,
  onRemoveConnection,
  onCreateConnection,
  onZoomToNode,
}: BrainNodeProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isEditingHeader, setIsEditingHeader] = useState(false);
  const [editText, setEditText] = useState(node.text);
  const [editHeader, setEditHeader] = useState(node.header);
  const [originalHeader] = useState(node.header); // Track original header
  const [showImageFull, setShowImageFull] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmPos, setDeleteConfirmPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<'left' | 'right' | 'up' | 'down' | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const headerInputRef = useRef<HTMLInputElement>(null);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const nodeRef = useRef<HTMLDivElement>(null);
  const justSelectedRef = useRef(false);
  const [showLinksMenu, setShowLinksMenu] = useState(false);
  const [linksMenuPos, setLinksMenuPos] = useState({ x: 0, y: 0 });
  const [isNodeHovered, setIsNodeHovered] = useState(false);
  const [hoveredConnectionPoint, setHoveredConnectionPoint] = useState<{ nodeId: string; side: 'left' | 'right' | 'up' | 'down' } | null>(null);
  
  // Load image data if imageId exists
  const imageData = useImageLoader(node.imageId);

  // Calculate which sides have connections
  const getConnectionsBySide = () => {
    const connections = { left: [], right: [], up: [], down: [] };
    
    // Outgoing connections
    node.connections.forEach(targetId => {
      const targetNode = sheet.nodes.find(n => n.id === targetId);
      if (targetNode) {
        const dx = targetNode.x - node.x;
        const dy = targetNode.y - node.y;
        
        // Determine side based on direction
        if (Math.abs(dx) > Math.abs(dy)) {
          if (dx > 0) connections.right.push(targetId);
          else connections.left.push(targetId);
        } else {
          if (dy > 0) connections.down.push(targetId);
          else connections.up.push(targetId);
        }
      }
    });
    
    // Incoming connections
    sheet.nodes.forEach(otherNode => {
      if (otherNode.connections.includes(node.id)) {
        const dx = otherNode.x - node.x;
        const dy = otherNode.y - node.y;
        
        // Determine side based on direction
        if (Math.abs(dx) > Math.abs(dy)) {
          if (dx > 0) connections.right.push(otherNode.id);
          else connections.left.push(otherNode.id);
        } else {
          if (dy > 0) connections.down.push(otherNode.id);
          else connections.up.push(otherNode.id);
        }
      }
    });
    
    return connections;
  };
  
  const connectionsBySide = getConnectionsBySide();

  // Reset edit states when selection changes
  useEffect(() => {
    if (!isSelected) {
      setIsEditing(false);
      setIsEditingHeader(false);
      justSelectedRef.current = false;
    } else {
      // Node just got selected - mark as just selected
      justSelectedRef.current = true;
    }
  }, [isSelected]);

  useEffect(() => {
    if (isEditing && textAreaRef.current) {
      textAreaRef.current.focus();
    }
  }, [isEditing]);

  useEffect(() => {
    if (isEditingHeader && headerInputRef.current) {
      headerInputRef.current.focus();
    }
  }, [isEditingHeader]);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setEditText(e.target.value);
  };

  const handleTextBlur = () => {
    setIsEditing(false);
    if (editText !== node.text) {
      onUpdate({ ...node, text: editText });
    }
  };

  const handleHeaderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEditHeader(e.target.value);
  };

  const handleHeaderBlur = () => {
    if (editHeader !== node.header) {
      onUpdate({ ...node, header: editHeader });
    }
  };

  const getFontSize = () => {
    switch (node.textSize) {
      case 'small': return 'text-xs';
      case 'medium': return 'text-base';
      case 'large': return 'text-2xl';
      default: return 'text-base';
    }
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Check if node has content or if header has been changed from default
    const hasContent = node.text.trim() !== '' || node.imageId || node.connections.length > 0;
    const hasCustomHeader = editHeader !== originalHeader || originalHeader !== 'New Node';
    
    if (hasContent || hasCustomHeader) {
      // Get the trash button's position on screen
      const button = e.currentTarget as HTMLElement;
      const buttonRect = button.getBoundingClientRect();
      
      // Position flyout to the right and slightly below the trash button
      setDeleteConfirmPos({ 
        x: buttonRect.right + 10, 
        y: buttonRect.top
      });
      setShowDeleteConfirm(true);
    } else {
      onDelete();
    }
  };

  const handleEdgeMouseEnter = (direction: 'left' | 'right' | 'up' | 'down') => {
    if (!isViewMode) {
      hoverTimeoutRef.current = setTimeout(() => {
        setHoveredEdge(direction);
      }, 500);
    }
  };

  const handleEdgeMouseLeave = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    // Don't clear hoveredEdge here - let the node's mouse leave handle it
  };

  const handleNodeMouseLeave = () => {
    setHoveredEdge(null);
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
  };

  const handleLinksMenuClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const button = e.currentTarget as HTMLElement;
    const buttonRect = button.getBoundingClientRect();
    
    // Position flyout to the right and slightly below the trash button
    setLinksMenuPos({ 
      x: buttonRect.right + 10, 
      y: buttonRect.top
    });
    setShowLinksMenu(true);
  };

  return (
    <>
      <div
        ref={nodeRef}
        className="absolute rounded-lg shadow-lg border-2 border-gray-300 p-4 w-[300px]"
        style={{
          left: node.x,
          top: node.y,
          backgroundColor: node.color,
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
          outline: isSelected ? '3px solid #3b82f6' : 'none',
          cursor: 'move',
        }}
        onClick={onSelect}
        onMouseEnter={() => setIsNodeHovered(true)}
        onMouseLeave={() => {
          setIsNodeHovered(false);
          handleNodeMouseLeave();
        }}
      >
        {/* Edge hover zones */}
        {!isViewMode && (
          <>
            <div
              className="absolute left-0 top-1/2 -translate-y-1/2 w-3 h-20"
              style={{ left: '-6px' }}
              onMouseEnter={() => handleEdgeMouseEnter('left')}
              onMouseLeave={handleEdgeMouseLeave}
            />
            <div
              className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-20"
              style={{ right: '-6px' }}
              onMouseEnter={() => handleEdgeMouseEnter('right')}
              onMouseLeave={handleEdgeMouseLeave}
            />
            <div
              className="absolute top-0 left-1/2 -translate-x-1/2 h-3 w-20"
              style={{ top: '-6px' }}
              onMouseEnter={() => handleEdgeMouseEnter('up')}
              onMouseLeave={handleEdgeMouseLeave}
            />
            <div
              className="absolute bottom-0 left-1/2 -translate-x-1/2 h-3 w-20"
              style={{ bottom: '-6px' }}
              onMouseEnter={() => handleEdgeMouseEnter('down')}
              onMouseLeave={handleEdgeMouseLeave}
            />
          </>
        )}

        {/* Edge + buttons */}
        {!isViewMode && hoveredEdge === 'left' && (
          <button
            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center shadow-lg hover:bg-blue-600 z-10"
            onClick={(e) => {
              e.stopPropagation();
              onCreateConnectedNode('left');
            }}
          >
            <Plus className="w-5 h-5" />
          </button>
        )}
        {!isViewMode && hoveredEdge === 'right' && (
          <button
            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center shadow-lg hover:bg-blue-600 z-10"
            onClick={(e) => {
              e.stopPropagation();
              onCreateConnectedNode('right');
            }}
          >
            <Plus className="w-5 h-5" />
          </button>
        )}
        {!isViewMode && hoveredEdge === 'up' && (
          <button
            className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center shadow-lg hover:bg-blue-600 z-10"
            onClick={(e) => {
              e.stopPropagation();
              onCreateConnectedNode('up');
            }}
          >
            <Plus className="w-5 h-5" />
          </button>
        )}
        {!isViewMode && hoveredEdge === 'down' && (
          <button
            className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center shadow-lg hover:bg-blue-600 z-10"
            onClick={(e) => {
              e.stopPropagation();
              onCreateConnectedNode('down');
            }}
          >
            <Plus className="w-5 h-5" />
          </button>
        )}

        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          {isEditingHeader ? (
            <input
              type="text"
              value={editHeader}
              onChange={handleHeaderChange}
              onBlur={() => {
                setIsEditingHeader(false);
                handleHeaderBlur();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setIsEditingHeader(false);
                  handleHeaderBlur();
                  // Keep node selected
                }
              }}
              className="font-bold text-lg bg-transparent border-none outline-none flex-1"
              placeholder="Node Header"
              ref={headerInputRef}
              onFocus={(e) => {
                e.currentTarget.select();
              }}
            />
          ) : (
            <div
              className="font-bold text-lg flex-1 cursor-text"
              onClick={(e) => {
                e.stopPropagation();
                if (!isViewMode && isSelected) {
                  if (justSelectedRef.current) {
                    // First click after selection - just clear the flag
                    justSelectedRef.current = false;
                  } else {
                    // Subsequent click - enter edit mode
                    setIsEditingHeader(true);
                  }
                }
              }}
            >
              {editHeader || "Node Header"}
            </div>
          )}
        </div>

        {/* Text Content */}
        {isEditing ? (
          <RichTextEditor
            text={node.text}
            boldRanges={node.boldRanges}
            linkRanges={node.linkRanges || []}
            fontSize={getFontSize()}
            onUpdate={(newText, newBoldRanges, newLinkRanges) => {
              onUpdate({ ...node, text: newText, boldRanges: newBoldRanges, linkRanges: newLinkRanges });
            }}
            onBlur={() => setIsEditing(false)}
            autoFocus={true}
          />
        ) : (
          <RichTextDisplay
            text={node.text}
            boldRanges={node.boldRanges}
            linkRanges={node.linkRanges || []}
            fontSize={getFontSize()}
            onTextClick={() => {
              if (!isViewMode && isSelected) {
                if (justSelectedRef.current) {
                  justSelectedRef.current = false;
                } else {
                  setIsEditing(true);
                }
              }
            }}
          />
        )}

        {/* Image */}
        {imageData && (
          <div 
            className="mt-3 relative group cursor-pointer"
            onDoubleClick={(e) => {
              e.stopPropagation();
              setShowImageFull(true);
            }}
          >
            <img
              src={imageData}
              alt="Node attachment"
              className="max-w-full h-auto rounded hover:opacity-90 pointer-events-none"
            />
            {!isViewMode && (
              <button
                onClick={async (e) => {
                  e.stopPropagation();
                  if (node.imageId) {
                    await deleteImage(node.imageId);
                    onUpdate({ ...node, imageId: undefined });
                  }
                }}
                className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                title="Delete image"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Links Menu Button - show when node is selected or hovered */}
        {(isSelected || isNodeHovered || showLinksMenu) && (
          <button
            className="absolute bottom-2 right-2 bg-gray-700 text-white p-1.5 rounded-full hover:bg-gray-800 shadow-lg z-10"
            onClick={handleLinksMenuClick}
            title={node.connections.length > 0 ? `View ${node.connections.length} linked node${node.connections.length > 1 ? 's' : ''}` : 'No linked nodes'}
          >
            <Link2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Full-screen Image Modal */}
      {showImageFull && imageData && createPortal(
        <div
          className="fixed inset-0 bg-black/90 flex items-center justify-center z-[10000]"
          onClick={() => setShowImageFull(false)}
        >
          <button
            onClick={() => setShowImageFull(false)}
            className="absolute top-4 right-4 text-white hover:text-gray-300 bg-black/50 rounded-full p-2"
            title="Close (or click outside)"
          >
            <X className="w-8 h-8" />
          </button>
          <div className="max-w-[90vw] max-h-[90vh] relative">
            <img
              src={imageData}
              alt="Full size"
              className="max-w-full max-h-full object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>,
        document.body
      )}

      {/* Delete Confirmation Flyout */}
      {showDeleteConfirm && deleteConfirmPos && createPortal(
        <>
          <div
            className="fixed inset-0 z-[9998] bg-transparent"
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              setShowDeleteConfirm(false);
            }}
            onMouseDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
            }}
          />
          <div
            className="fixed bg-white rounded-lg shadow-xl border-2 border-gray-300 p-3 z-[9999]"
            style={{
              left: deleteConfirmPos.x,
              top: deleteConfirmPos.y,
            }}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex gap-2">
              <button
                className="px-4 py-2 bg-blue-500 text-white rounded font-semibold hover:bg-blue-600"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowDeleteConfirm(false);
                }}
              >
                No
              </button>
              <button
                className="px-4 py-2 bg-gray-300 text-red-600 rounded font-semibold hover:bg-gray-400"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
              >
                Yes
              </button>
            </div>
          </div>
        </>,
        document.body
      )}

      {/* Links Menu Flyout */}
      {showLinksMenu && linksMenuPos && createPortal(
        <>
          <div
            className="fixed inset-0 z-[9998] bg-transparent"
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              setShowLinksMenu(false);
            }}
            onMouseDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
            }}
          />
          <div
            className="fixed bg-white rounded-lg shadow-xl border-2 border-gray-300 p-3 z-[9999]"
            style={{
              left: linksMenuPos.x,
              top: linksMenuPos.y,
            }}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <NodeLinksMenu
              node={node}
              sheet={sheet}
              onSelectNode={onSelectNode}
              onClose={() => setShowLinksMenu(false)}
              onRemoveConnection={(fromId, toId) => {
                if (onRemoveConnection) {
                  onRemoveConnection(fromId, toId);
                  setShowLinksMenu(false);
                }
              }}
              onCreateConnection={() => {
                if (onCreateConnection) {
                  onCreateConnection();
                  setShowLinksMenu(false);
                }
              }}
              onDeleteNode={() => {
                setShowLinksMenu(false);
                handleDeleteClick({ stopPropagation: () => {}, currentTarget: nodeRef.current } as React.MouseEvent);
              }}
            />
          </div>
        </>,
        document.body
      )}

      {/* Connection Point Tooltip */}
      {hoveredConnectionPoint && nodeRef.current && createPortal(
        <div
          className="fixed px-3 py-2 rounded shadow-lg pointer-events-none flex items-center gap-1 border-2 border-gray-700 text-black font-semibold z-[10000]"
          style={{
            left: nodeRef.current.getBoundingClientRect().left + (
              hoveredConnectionPoint.side === 'left' ? -10 :
              hoveredConnectionPoint.side === 'right' ? nodeRef.current.getBoundingClientRect().width + 10 :
              nodeRef.current.getBoundingClientRect().width / 2
            ),
            top: nodeRef.current.getBoundingClientRect().top + (
              hoveredConnectionPoint.side === 'up' ? -40 :
              hoveredConnectionPoint.side === 'down' ? nodeRef.current.getBoundingClientRect().height + 10 :
              nodeRef.current.getBoundingClientRect().height / 2 - 20
            ),
            backgroundColor: sheet.nodes.find(n => n.id === hoveredConnectionPoint.nodeId)?.color || '#ccc'
          }}
        >
          {hoveredConnectionPoint.side === 'right' || hoveredConnectionPoint.side === 'down' ? (
            <>
              <span>→</span>
              <span>{getNodeName(hoveredConnectionPoint.nodeId)}</span>
            </>
          ) : (
            <>
              <span>←</span>
              <span>{getNodeName(hoveredConnectionPoint.nodeId)}</span>
            </>
          )}
        </div>,
        document.body
      )}
    </>
  );
}