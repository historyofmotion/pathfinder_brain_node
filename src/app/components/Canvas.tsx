import React, { useState, useEffect, forwardRef, useImperativeHandle, useMemo } from 'react';
import { BrainNode } from './BrainNode';
import { FloatingPalette } from './FloatingPalette';
import { ConfirmDialog } from './ConfirmDialog';
import type { BrainNode as BrainNodeType, BrainSheet } from '../types';
import { toast } from 'sonner';
import { useCanvasKeyboard } from './canvas/useCanvasKeyboard';
import { useCanvasZoom } from './canvas/useCanvasZoom';
import { 
  createConnectedNodeUtil, 
  duplicateNodeUtil, 
  centerOnNodeUtil,
  updateNodeUtil,
  deleteNodeUtil,
  zoomToNodeUtil
} from './canvas/canvasUtils';
import { renderConnections } from './canvas/renderConnections';
import { CanvasOverlays } from './canvas/CanvasOverlays';

interface CanvasProps {
  sheet: BrainSheet;
  isViewMode: boolean;
  onUpdateSheet: (sheet: BrainSheet) => void;
}

export interface CanvasRef {
  centerOnNode: (nodeId: string) => void;
}

export const Canvas = forwardRef<CanvasRef, CanvasProps>(({ sheet, isViewMode, onUpdateSheet }, ref) => {
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [draggedNode, setDraggedNode] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [isCreatingConnection, setIsCreatingConnection] = useState(false);
  const [connectionStart, setConnectionStart] = useState<string | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [palettePos, setPalettePos] = useState({ x: 0, y: 0 });
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [isCreatingNode, setIsCreatingNode] = useState(false);
  const [hoveredConnection, setHoveredConnection] = useState<{ fromId: string; toId: string } | null>(null);
  const [connectionTooltipPos, setConnectionTooltipPos] = useState({ x: 0, y: 0 });
  const [hoveredEndpoint, setHoveredEndpoint] = useState<{ targetNodeId: string; targetColor: string; pos: { x: number; y: number }; direction?: 'left' | 'right' } | null>(null);
  const [cycledConnectionIndex, setCycledConnectionIndex] = useState<number>(0);
  const [highlightedConnectionId, setHighlightedConnectionId] = useState<string | null>(null);
  const [hoveredConnectionLine, setHoveredConnectionLine] = useState<{ fromId: string; toId: string } | null>(null);
  const [originalSelectedNode, setOriginalSelectedNode] = useState<string | null>(null);
  const [selectionStart, setSelectionStart] = useState<{ x: number; y: number } | null>(null);
  const [selectionEnd, setSelectionEnd] = useState<{ x: number; y: number } | null>(null);
  const [selectedNodes, setSelectedNodes] = useState<Set<string>>(new Set());
  const [deleteConfirmNodeId, setDeleteConfirmNodeId] = useState<string | null>(null);
  const [isBoxSelecting, setIsBoxSelecting] = useState(false);
  const [boxSelectStart, setBoxSelectStart] = useState<{ x: number; y: number } | null>(null);
  const [boxSelectEnd, setBoxSelectEnd] = useState<{ x: number; y: number } | null>(null);
  const [multiSelectedNodes, setMultiSelectedNodes] = useState<Set<string>>(new Set());
  const [isDraggingMultiple, setIsDraggingMultiple] = useState(false);
  const [multiDragStart, setMultiDragStart] = useState({ x: 0, y: 0 });

  const { handleZoom, canvasRef } = useCanvasZoom({ sheet, onUpdateSheet });

  const createConnectedNode = (nodeId: string, direction: 'left' | 'right' | 'up' | 'down') => {
    createConnectedNodeUtil(nodeId, direction, sheet, onUpdateSheet, setSelectedNode);
  };

  const centerOnNode = (nodeId: string) => {
    centerOnNodeUtil(nodeId, sheet, onUpdateSheet, setSelectedNode, getNodeName);
  };

  const previewNode = (nodeId: string) => {
    // Center on node without selecting it (just update pan position)
    const node = sheet.nodes.find(n => n.id === nodeId);
    if (node) {
      const viewportCenterX = window.innerWidth / 2;
      const viewportCenterY = window.innerHeight / 2;
      
      const nodeCenterX = (node.x + 150) * sheet.zoom;
      const nodeCenterY = (node.y + 50) * sheet.zoom;
      
      onUpdateSheet({
        ...sheet,
        panX: viewportCenterX - nodeCenterX,
        panY: viewportCenterY - nodeCenterY,
      });
    }
  };

  const getNodeName = (nodeId: string) => {
    const node = sheet.nodes.find(n => n.id === nodeId);
    return node?.header || 'Unknown';
  };

  const updateNode = (nodeId: string, updatedNode: BrainNodeType) => {
    updateNodeUtil(nodeId, updatedNode, sheet, onUpdateSheet);
  };

  const deleteNode = (nodeId: string) => {
    const node = sheet.nodes.find(n => n.id === nodeId);
    if (!node) return;
    
    // Check if node has content or if header has been changed from default
    const hasContent = node.text.trim() !== '' || node.imageId || node.connections.length > 0;
    const hasCustomHeader = node.header !== 'New Node';
    
    if (hasContent || hasCustomHeader) {
      // Show confirmation dialog
      setDeleteConfirmNodeId(nodeId);
    } else {
      // Delete immediately if empty
      deleteNodeUtil(nodeId, sheet, selectedNode, onUpdateSheet, setSelectedNode);
    }
  };

  const duplicateNode = (nodeId: string) => {
    duplicateNodeUtil(nodeId, sheet, onUpdateSheet);
  };

  const zoomToNode = (nodeId: string) => {
    zoomToNodeUtil(nodeId, sheet, onUpdateSheet);
  };

  const removeConnection = (fromId: string, toId: string) => {
    const updatedNodes = sheet.nodes.map(node => {
      // Remove connection from source node
      if (node.id === fromId) {
        return {
          ...node,
          connections: node.connections.filter(id => id !== toId)
        };
      }
      // Remove connection from target node (bidirectional)
      if (node.id === toId) {
        return {
          ...node,
          connections: node.connections.filter(id => id !== fromId)
        };
      }
      return node;
    });

    onUpdateSheet({
      ...sheet,
      nodes: updatedNodes
    });
    toast.success('Connection removed');
  };

  const startCreateConnection = (nodeId: string) => {
    setIsCreatingConnection(true);
    setConnectionStart(nodeId);
  };

  useCanvasKeyboard({
    sheet,
    isViewMode,
    selectedNode,
    isSpacePressed,
    cycledConnectionIndex,
    highlightedConnectionId,
    originalSelectedNode,
    setIsSpacePressed,
    setSelectedNode,
    setIsCreatingConnection,
    setConnectionStart,
    setIsCreatingNode,
    setCycledConnectionIndex,
    setHighlightedConnectionId,
    setHoveredConnectionLine,
    setHoveredEndpoint,
    setOriginalSelectedNode,
    setIsPanning,
    onUpdateSheet,
    handleZoom,
    createConnectedNode,
    centerOnNode,
    previewNode,
    zoomToNode,
    deleteNode,
  });

  const handleMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    
    if (e.button === 2 || e.button === 1) {
      e.preventDefault();
      setIsPanning(true);
      setPanStart({ x: e.clientX - sheet.panX, y: e.clientY - sheet.panY });
      return;
    }

    if (e.button !== 0) return;

    if (isSpacePressed) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - sheet.panX, y: e.clientY - sheet.panY });
      return;
    }

    const nodeElement = target.closest('[data-node-id]');
    if (nodeElement) {
      const nodeId = nodeElement.getAttribute('data-node-id');
      if (nodeId) {
        if (isCreatingConnection && connectionStart && connectionStart !== nodeId) {
          const startNode = sheet.nodes.find(n => n.id === connectionStart);
          const targetNode = sheet.nodes.find(n => n.id === nodeId);
          
          if (startNode && targetNode) {
            // Check if connection already exists in either direction
            const connectionExists = startNode.connections.includes(nodeId);
            const reverseConnectionExists = targetNode.connections.includes(connectionStart);
            
            if (connectionExists) {
              toast.error('Connection already exists');
            } else if (reverseConnectionExists) {
              toast.error('A reverse connection already exists between these nodes');
            } else {
              // Create the connection
              updateNode(connectionStart, {
                ...startNode,
                connections: [...startNode.connections, nodeId],
              });
              toast.success('Connection created');
            }
          }
          setIsCreatingConnection(false);
          setConnectionStart(null);
          return;
        }

        if (e.altKey) {
          duplicateNode(nodeId);
          return;
        }

        // Don't start dragging if user is interacting with text inputs or editor
        if (target.tagName === 'INPUT' || 
            target.tagName === 'TEXTAREA' || 
            target.closest('.tiptap') ||
            target.closest('button')) {
          setSelectedNode(nodeId);
          return;
        }

        // Shift+click to add/remove from multi-selection
        if (e.shiftKey) {
          const newMultiSelected = new Set(multiSelectedNodes);
          if (newMultiSelected.has(nodeId)) {
            newMultiSelected.delete(nodeId);
          } else {
            newMultiSelected.add(nodeId);
          }
          setMultiSelectedNodes(newMultiSelected);
          setSelectedNode(null); // Clear single selection when multi-selecting
          return;
        }

        // If clicking on a multi-selected node, start dragging all of them
        if (multiSelectedNodes.has(nodeId) && multiSelectedNodes.size > 0) {
          setIsDraggingMultiple(true);
          setMultiDragStart({ x: e.clientX, y: e.clientY });
          return;
        }

        // Clear multi-selection when clicking a single node
        setMultiSelectedNodes(new Set());
        setDraggedNode(nodeId);
        setDragStart({ x: e.clientX, y: e.clientY });
        setSelectedNode(nodeId);
        return;
      }
    }

    // Box selection (without shift key, just dragging on empty canvas)
    if (!e.shiftKey && (e.target as HTMLElement).classList.contains('canvas-background')) {
      // Don't start box selection, just clear selections
      setMultiSelectedNodes(new Set());
    } else if (e.shiftKey) {
      // Shift + drag on empty canvas starts box selection
      setIsBoxSelecting(true);
      setBoxSelectStart({ x: e.clientX, y: e.clientY });
      setBoxSelectEnd({ x: e.clientX, y: e.clientY });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    setMousePos({ x: e.clientX, y: e.clientY });

    if (isPanning) {
      onUpdateSheet({
        ...sheet,
        panX: e.clientX - panStart.x,
        panY: e.clientY - panStart.y,
      });
    }

    if (draggedNode) {
      const node = sheet.nodes.find(n => n.id === draggedNode);
      if (node) {
        const deltaX = (e.clientX - dragStart.x) / sheet.zoom;
        const deltaY = (e.clientY - dragStart.y) / sheet.zoom;
        
        updateNode(draggedNode, {
          ...node,
          x: node.x + deltaX,
          y: node.y + deltaY,
        });
        
        setDragStart({ x: e.clientX, y: e.clientY });
      }
    }

    // Dragging multiple nodes
    if (isDraggingMultiple) {
      const deltaX = (e.clientX - multiDragStart.x) / sheet.zoom;
      const deltaY = (e.clientY - multiDragStart.y) / sheet.zoom;
      
      const updatedNodes = sheet.nodes.map(node => {
        if (multiSelectedNodes.has(node.id)) {
          return {
            ...node,
            x: node.x + deltaX,
            y: node.y + deltaY,
          };
        }
        return node;
      });
      
      onUpdateSheet({
        ...sheet,
        nodes: updatedNodes,
      });
      
      setMultiDragStart({ x: e.clientX, y: e.clientY });
    }

    // Box selection
    if (isBoxSelecting) {
      setBoxSelectEnd({ x: e.clientX, y: e.clientY });
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    setDraggedNode(null);
    setIsDraggingMultiple(false);

    // Box selection
    if (isBoxSelecting) {
      const start = boxSelectStart;
      const end = boxSelectEnd;
      if (start && end) {
        const startX = Math.min(start.x, end.x);
        const startY = Math.min(start.y, end.y);
        const endX = Math.max(start.x, end.x);
        const endY = Math.max(start.y, end.y);

        const selected = sheet.nodes.filter(node => {
          const nodeX = node.x * sheet.zoom + sheet.panX;
          const nodeY = node.y * sheet.zoom + sheet.panY;
          const nodeWidth = 300 * sheet.zoom; // Node width
          const nodeHeight = 100 * sheet.zoom; // Approximate node height
          
          // Check if node's bounding box intersects with selection box
          return nodeX + nodeWidth > startX && nodeX < endX && 
                 nodeY + nodeHeight > startY && nodeY < endY;
        });

        if (selected.length > 0) {
          setMultiSelectedNodes(new Set(selected.map(node => node.id)));
          toast.success(`${selected.length} node${selected.length > 1 ? 's' : ''} selected`);
        }
        setIsBoxSelecting(false);
        setBoxSelectStart(null);
        setBoxSelectEnd(null);
      }
    }
  };

  useEffect(() => {
    if (selectedNode) {
      const node = sheet.nodes.find(n => n.id === selectedNode);
      if (node) {
        setPalettePos({
          x: node.x * sheet.zoom + sheet.panX + 5,
          y: node.y * sheet.zoom + sheet.panY - 45,
        });
      }
    }
    setCycledConnectionIndex(0);
    setHighlightedConnectionId(null);
  }, [selectedNode, sheet.nodes, sheet.zoom, sheet.panX, sheet.panY]);

  useImperativeHandle(ref, () => ({
    centerOnNode
  }));

  const handleCanvasClick = (e: React.MouseEvent) => {
    if (isCreatingNode && (e.target as HTMLElement).classList.contains('canvas-background')) {
      const clickX = (e.clientX - sheet.panX) / sheet.zoom;
      const clickY = (e.clientY - sheet.panY) / sheet.zoom;

      const centerX = clickX - 150;
      const centerY = clickY - 50;

      const newNode: BrainNode = {
        id: `node-${Date.now()}-${Math.random()}`,
        x: centerX,
        y: centerY,
        header: 'New Node',
        color: '#BAE1FF',
        text: '',
        textSize: 'medium',
        boldRanges: [],
        linkRanges: [],
        connections: [],
      };

      onUpdateSheet({
        ...sheet,
        nodes: [...sheet.nodes, newNode],
      });
      setSelectedNode(newNode.id);
      setIsCreatingNode(false);
      toast.success('Node created');
      return;
    }

    if ((e.target as HTMLElement).classList.contains('canvas-background')) {
      setSelectedNode(null);
    }
  };

  const { connections, connectionPoints } = useMemo(() => {
    return renderConnections({
      sheet,
      hoveredConnectionLine,
      setHoveredEndpoint,
      setHoveredConnectionLine,
      centerOnNode,
      selectedNode,
      getNodeName,
    });
  }, [sheet, hoveredConnectionLine, selectedNode]);

  return (
    <div
      ref={canvasRef}
      className="canvas-background w-full h-full relative overflow-hidden bg-gray-50"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onClick={handleCanvasClick}
      onContextMenu={(e) => e.preventDefault()}
      style={{ cursor: isPanning ? 'grabbing' : 'default' }}
    >
      <svg className="absolute inset-0" style={{ width: '100%', height: '100%', pointerEvents: 'none' }}>
        <defs>
          <marker id="arrowhead" markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto">
            <polygon points="0 0, 10 3, 0 6" fill="#666" />
          </marker>
          <marker id="arrowhead-hover" markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto">
            <polygon points="0 0, 10 3, 0 6" fill="#3b82f6" />
          </marker>
        </defs>
        <g style={{ pointerEvents: 'auto' }}>
          {connections}
        </g>
        
        {/* Connection point indicators */}
        {connectionPoints && connectionPoints.length > 0 && connectionPoints.map((cp, index) => {
          const targetNode = sheet.nodes.find(n => n.id === cp.targetId);
          return (
            <g key={`cp-${cp.nodeId}-${cp.targetId}-${index}`}>
              <circle
                cx={cp.x}
                cy={cp.y}
                r="6"
                fill={cp.isEntry ? "#10b981" : "#3b82f6"}
                stroke="white"
                strokeWidth="2"
                style={{ 
                  cursor: 'pointer',
                  pointerEvents: 'all'
                }}
                onMouseEnter={(e) => {
                  if (targetNode) {
                    setHoveredEndpoint({
                      targetNodeId: cp.targetId,
                      targetColor: targetNode.color,
                      pos: { x: e.clientX, y: e.clientY },
                      direction: 'right'
                    });
                  }
                }}
                onMouseMove={(e) => {
                  if (targetNode) {
                    setHoveredEndpoint({
                      targetNodeId: cp.targetId,
                      targetColor: targetNode.color,
                      pos: { x: e.clientX, y: e.clientY },
                      direction: 'right'
                    });
                  }
                }}
                onMouseLeave={() => {
                  setHoveredEndpoint(null);
                }}
                onClick={() => {
                  centerOnNode(cp.targetId);
                }}
              />
            </g>
          );
        })}
      </svg>

      <div
        className="absolute"
        style={{
          transform: `translate(${sheet.panX}px, ${sheet.panY}px) scale(${sheet.zoom})`,
          transformOrigin: '0 0',
          pointerEvents: 'none', // Allow clicks through to SVG below
        }}
      >
        {sheet.nodes.map(node => (
          <div 
            key={node.id} 
            data-node-id={node.id}
            style={{ pointerEvents: 'auto' }} // Re-enable pointer events on nodes
          >
            <BrainNode
              node={node}
              zoom={1}
              isViewMode={isViewMode}
              isSelected={selectedNode === node.id}
              onUpdate={(updatedNode) => updateNode(node.id, updatedNode)}
              onDelete={() => deleteNode(node.id)}
              onSelect={() => setSelectedNode(node.id)}
              getNodeName={getNodeName}
              onCreateConnectedNode={(direction) => createConnectedNode(node.id, direction)}
              sheet={sheet}
              onSelectNode={centerOnNode}
              onRemoveConnection={removeConnection}
              onCreateConnection={() => startCreateConnection(node.id)}
              onZoomToNode={zoomToNode}
            />
          </div>
        ))}
      </div>

      {selectedNode && !isViewMode && (
        <FloatingPalette
          selectedNode={sheet.nodes.find(n => n.id === selectedNode) || null}
          onUpdateNode={(updatedNode) => updateNode(selectedNode, updatedNode)}
          position={palettePos}
        />
      )}

      <CanvasOverlays
        isCreatingConnection={isCreatingConnection}
        connectionStart={connectionStart}
        isCreatingNode={isCreatingNode}
        hoveredConnection={hoveredConnection}
        connectionTooltipPos={connectionTooltipPos}
        hoveredEndpoint={hoveredEndpoint}
        getNodeName={getNodeName}
      />

      {/* Box selection visual */}
      {isBoxSelecting && boxSelectStart && boxSelectEnd && (
        <div
          className="absolute border-2 border-blue-500 bg-blue-100 bg-opacity-20 pointer-events-none"
          style={{
            left: Math.min(boxSelectStart.x, boxSelectEnd.x),
            top: Math.min(boxSelectStart.y, boxSelectEnd.y),
            width: Math.abs(boxSelectEnd.x - boxSelectStart.x),
            height: Math.abs(boxSelectEnd.y - boxSelectStart.y),
          }}
        />
      )}

      {/* Multi-selection visual indicators */}
      {multiSelectedNodes.size > 0 && sheet.nodes.map(node => {
        if (!multiSelectedNodes.has(node.id)) return null;
        return (
          <div
            key={`multi-select-${node.id}`}
            className="absolute border-2 border-blue-500 bg-blue-100 bg-opacity-10 pointer-events-none rounded-lg"
            style={{
              left: node.x * sheet.zoom + sheet.panX - 5,
              top: node.y * sheet.zoom + sheet.panY - 5,
              width: 310 * sheet.zoom,
              height: 'auto',
              minHeight: 110 * sheet.zoom,
            }}
          />
        );
      })}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={deleteConfirmNodeId !== null}
        title="Delete Node?"
        message="This node has content or connections. Are you sure you want to delete it?"
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={() => {
          if (deleteConfirmNodeId) {
            deleteNodeUtil(deleteConfirmNodeId, sheet, selectedNode, onUpdateSheet, setSelectedNode);
            toast.success('Node deleted');
            setDeleteConfirmNodeId(null);
          }
        }}
        onCancel={() => setDeleteConfirmNodeId(null)}
      />
    </div>
  );
});

Canvas.displayName = 'Canvas';