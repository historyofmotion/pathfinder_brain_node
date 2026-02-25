import { useEffect, useRef } from 'react';
import type { BrainSheet, BrainNode, BrainNodeType } from '../../types';
import { toast } from 'sonner';

interface UseCanvasKeyboardProps {
  sheet: BrainSheet;
  isViewMode: boolean;
  selectedNode: string | null;
  isSpacePressed: boolean;
  cycledConnectionIndex: number;
  highlightedConnectionId: string | null;
  originalSelectedNode: string | null;
  setIsSpacePressed: (value: boolean) => void;
  setSelectedNode: (value: string | null) => void;
  setIsCreatingConnection: (value: boolean) => void;
  setConnectionStart: (value: string | null) => void;
  setIsCreatingNode: (value: boolean) => void;
  setCycledConnectionIndex: (value: number) => void;
  setHighlightedConnectionId: (value: string | null) => void;
  setHoveredConnectionLine: (value: { fromId: string; toId: string } | null) => void;
  setHoveredEndpoint: (value: { targetNodeId: string; targetColor: string; pos: { x: number; y: number }; direction: 'left' | 'right' } | null) => void;
  setOriginalSelectedNode: (value: string | null) => void;
  setIsPanning: (value: boolean) => void;
  onUpdateSheet: (sheet: BrainSheet) => void;
  handleZoom: (delta: number) => void;
  createConnectedNode: (nodeId: string, direction: 'left' | 'right' | 'up' | 'down') => void;
  centerOnNode: (nodeId: string) => void;
  previewNode: (nodeId: string) => void;
  zoomToNode: (nodeId: string) => void;
  deleteNode: (nodeId: string) => void;
}

export function useCanvasKeyboard({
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
}: UseCanvasKeyboardProps) {
  const highlightTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts if user is typing in an input, textarea, or contenteditable element
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'INPUT' || 
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable ||
        target.closest('[contenteditable="true"]') ||
        target.closest('.tiptap')
      ) {
        return;
      }

      // Track spacebar for panning
      if (e.code === 'Space' && !isSpacePressed) {
        e.preventDefault(); // Prevent default space behavior (scrolling)
        setIsSpacePressed(true);
      }

      // Create new node with 'n' key (no modifiers)
      if (e.key === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (selectedNode) {
          const node = sheet.nodes.find(n => n.id === selectedNode);
          if (node) {
            createConnectedNode(selectedNode, 'down');
          }
        } else {
          const viewportCenterX = window.innerWidth / 2 - sheet.panX;
          const viewportCenterY = window.innerHeight / 2 - sheet.panY;
          
          const centerX = viewportCenterX / sheet.zoom - 150;
          const centerY = viewportCenterY / sheet.zoom - 50;
          
          const newNode: BrainNodeType = {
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
          toast.success('Node created');
        }
      }

      // Create linked node with Ctrl/Cmd+N
      if (e.key === 'n' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        if (selectedNode) {
          const node = sheet.nodes.find(n => n.id === selectedNode);
          if (node) {
            createConnectedNode(selectedNode, 'right');
          }
        } else {
          const lastNode = sheet.nodes[sheet.nodes.length - 1];
          const viewportCenterX = window.innerWidth / 2 - sheet.panX;
          const viewportCenterY = window.innerHeight / 2 - sheet.panY;
          
          const centerX = lastNode ? lastNode.x : viewportCenterX / sheet.zoom;
          const centerY = lastNode ? lastNode.y + 200 : viewportCenterY / sheet.zoom;
          
          const newNode: BrainNodeType = {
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
        }
      }

      // Zoom with Ctrl/Cmd + '+' or '-'
      if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '=')) {
        e.preventDefault();
        handleZoom(0.1);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        handleZoom(-0.1);
      }

      // Create connection with 'c' key in edit mode
      if (e.key === 'c' && !isViewMode && selectedNode && !e.ctrlKey && !e.metaKey) {
        setIsCreatingConnection(true);
        setConnectionStart(selectedNode);
      }

      // Arrow key navigation when not in edit mode
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && selectedNode) {
        const node = sheet.nodes.find(n => n.id === selectedNode);
        if (node) {
          // Determine direction
          let targetDirection: 'left' | 'right' | 'up' | 'down' | null = null;
          if (e.key === 'ArrowLeft') targetDirection = 'left';
          else if (e.key === 'ArrowRight') targetDirection = 'right';
          else if (e.key === 'ArrowUp') targetDirection = 'up';
          else if (e.key === 'ArrowDown') targetDirection = 'down';
          
          if (targetDirection) {
            // Helper function to determine which edge a connection exits from
            // This matches the logic in renderConnections.tsx
            const getConnectionEdge = (fromNode: any, toNode: any): 'left' | 'right' | 'top' | 'bottom' => {
              const NODE_WIDTH = 300;
              
              // Get node heights from DOM
              const getNodeHeight = (nodeId: string): number => {
                const nodeElement = document.querySelector(`[data-node-id="${nodeId}"]`)?.firstElementChild as HTMLElement;
                if (nodeElement) {
                  return nodeElement.offsetHeight;
                }
                return 100; // Default
              };
              
              const fromHeight = getNodeHeight(fromNode.id);
              const toHeight = getNodeHeight(toNode.id);
              
              const fromCenterX = fromNode.x + NODE_WIDTH / 2;
              const fromCenterY = fromNode.y + fromHeight / 2;
              const toCenterX = toNode.x + NODE_WIDTH / 2;
              const toCenterY = toNode.y + toHeight / 2;
              
              const dx = toCenterX - fromCenterX;
              const dy = toCenterY - fromCenterY;
              
              // Calculate t for each edge
              const tRight = dx !== 0 ? (NODE_WIDTH / 2) / dx : Infinity;
              const tLeft = dx !== 0 ? (-NODE_WIDTH / 2) / dx : Infinity;
              const tBottom = dy !== 0 ? (fromHeight / 2) / dy : Infinity;
              const tTop = dy !== 0 ? (-fromHeight / 2) / dy : Infinity;
              
              // Find the smallest positive t
              let minT = Infinity;
              let side: 'left' | 'right' | 'top' | 'bottom' = 'right';
              
              if (tRight > 0 && tRight < minT) {
                minT = tRight;
                side = 'right';
              }
              
              if (tLeft > 0 && tLeft < minT) {
                minT = tLeft;
                side = 'left';
              }
              
              if (tBottom > 0 && tBottom < minT) {
                minT = tBottom;
                side = 'bottom';
              }
              
              if (tTop > 0 && tTop < minT) {
                minT = tTop;
                side = 'top';
              }
              
              return side;
            };
            
            // Map arrow direction to edge
            const targetEdge: 'left' | 'right' | 'top' | 'bottom' = 
              targetDirection === 'left' ? 'left' :
              targetDirection === 'right' ? 'right' :
              targetDirection === 'up' ? 'top' : 'bottom';
            
            // Find all connected nodes that exit from the target edge (outgoing connections)
            const outgoingCandidates = node.connections
              .map(connId => sheet.nodes.find(n => n.id === connId))
              .filter((connNode): connNode is BrainNodeType => {
                if (!connNode) return false;
                const edge = getConnectionEdge(node, connNode);
                return edge === targetEdge;
              });
            
            // Also find incoming connections - nodes that point TO this node
            // For incoming, we need to check if the connection enters from the target edge
            // If pressing left, we want connections that enter from the left (exit from the right of the source)
            const reverseEdge: 'left' | 'right' | 'top' | 'bottom' = 
              targetEdge === 'left' ? 'right' :
              targetEdge === 'right' ? 'left' :
              targetEdge === 'top' ? 'bottom' : 'top';
            
            const incomingCandidates = sheet.nodes
              .filter(otherNode => otherNode.connections.includes(node.id))
              .filter(sourceNode => {
                const edge = getConnectionEdge(sourceNode, node);
                // The edge from source to current should exit from the reverse edge
                return edge === reverseEdge;
              });
            
            // Combine both outgoing and incoming candidates
            const candidateNodes = [...outgoingCandidates, ...incomingCandidates];
            
            // Only navigate if there's at least one connected node on that edge
            if (candidateNodes.length > 0) {
              e.preventDefault();
              
              // Sort by distance
              candidateNodes.sort((a, b) => {
                const distA = Math.sqrt(Math.pow(a.x - node.x, 2) + Math.pow(a.y - node.y, 2));
                const distB = Math.sqrt(Math.pow(b.x - node.x, 2) + Math.pow(b.y - node.y, 2));
                return distA - distB;
              });
              
              const targetNode = candidateNodes[0];
              setSelectedNode(targetNode.id);
              centerOnNode(targetNode.id);
            }
          }
        }
      }

      // Cancel connection with Escape or return to original node if cycling
      if (e.key === 'Escape') {
        // If we're in cycling mode, return to original node
        if (originalSelectedNode && highlightedConnectionId) {
          if (highlightTimeoutRef.current) {
            clearTimeout(highlightTimeoutRef.current);
          }
          previewNode(originalSelectedNode);
          setHighlightedConnectionId(null);
          setHoveredEndpoint(null);
          setHoveredConnectionLine(null);
          setCycledConnectionIndex(0);
          setOriginalSelectedNode(null);
        } else {
          setIsCreatingConnection(false);
          setConnectionStart(null);
          setIsCreatingNode(false);
        }
      }

      // Cycle through connections with PageDown key (forward)
      if (e.key === 'PageDown' && selectedNode && !isViewMode) {
        e.preventDefault();
        console.log('PageDown key detected, selectedNode:', selectedNode);
        const node = sheet.nodes.find(n => n.id === selectedNode);
        if (node) {
          // Find all connected nodes (both directions)
          const connectedNodeIds = new Set<string>();
          node.connections.forEach(id => connectedNodeIds.add(id));
          sheet.nodes.forEach(otherNode => {
            if (otherNode.connections.includes(node.id)) {
              connectedNodeIds.add(otherNode.id);
            }
          });
          const allConnections = Array.from(connectedNodeIds);
          
          if (allConnections.length > 0) {
            // Save original node on first press
            if (!originalSelectedNode) {
              setOriginalSelectedNode(selectedNode);
            }
            
            const nextIndex = (cycledConnectionIndex + 1) % allConnections.length;
            const targetId = allConnections[nextIndex];
            
            console.log('Cycling to connection index:', nextIndex, 'targetId:', targetId);
            
            setCycledConnectionIndex(nextIndex);
            setHighlightedConnectionId(targetId);
            setHoveredConnectionLine({ fromId: selectedNode, toId: targetId });
            
            // Preview the target node (center on it without selecting)
            previewNode(targetId);
            showConnectionTooltip(node, targetId, sheet);
            
            // Clear existing timeout
            if (highlightTimeoutRef.current) {
              clearTimeout(highlightTimeoutRef.current);
            }
            
            // Remove auto-hide timeout - keep tooltip visible until user action
            // highlightTimeoutRef.current = setTimeout(() => {
            //   setHighlightedConnectionId(null);
            //   setHoveredEndpoint(null);
            //   setHoveredConnectionLine(null);
            //   setCycledConnectionIndex(0);
            // }, 1000);
          }
        }
      }

      // Cycle through connections with PageUp key (backward)
      if (e.key === 'PageUp' && selectedNode && !isViewMode) {
        e.preventDefault();
        console.log('PageUp key detected, selectedNode:', selectedNode);
        const node = sheet.nodes.find(n => n.id === selectedNode);
        if (node) {
          // Find all connected nodes (both directions)
          const connectedNodeIds = new Set<string>();
          node.connections.forEach(id => connectedNodeIds.add(id));
          sheet.nodes.forEach(otherNode => {
            if (otherNode.connections.includes(node.id)) {
              connectedNodeIds.add(otherNode.id);
            }
          });
          const allConnections = Array.from(connectedNodeIds);
          
          if (allConnections.length > 0) {
            // Save original node on first press
            if (!originalSelectedNode) {
              setOriginalSelectedNode(selectedNode);
            }
            
            const prevIndex = (cycledConnectionIndex - 1 + allConnections.length) % allConnections.length;
            const targetId = allConnections[prevIndex];
            
            console.log('Cycling to connection index:', prevIndex, 'targetId:', targetId);
            
            setCycledConnectionIndex(prevIndex);
            setHighlightedConnectionId(targetId);
            setHoveredConnectionLine({ fromId: selectedNode, toId: targetId });
            
            // Preview the target node (center on it without selecting)
            previewNode(targetId);
            showConnectionTooltip(node, targetId, sheet);
            
            // Clear existing timeout
            if (highlightTimeoutRef.current) {
              clearTimeout(highlightTimeoutRef.current);
            }
            
            // Remove auto-hide timeout - keep tooltip visible until user action
            // highlightTimeoutRef.current = setTimeout(() => {
            //   setHighlightedConnectionId(null);
            //   setHoveredEndpoint(null);
            //   setHoveredConnectionLine(null);
            //   setCycledConnectionIndex(0);
            // }, 1000);
          }
        }
      }

      // Number shortcuts (without modifier keys) to jump to specific connections
      if (selectedNode && !isViewMode && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const numKey = parseInt(e.key);
        if (!isNaN(numKey) && numKey >= 1 && numKey <= 9) {
          e.preventDefault();
          const node = sheet.nodes.find(n => n.id === selectedNode);
          if (node && node.connections.length > 0 && numKey <= node.connections.length) {
            const targetIndex = numKey - 1;
            const targetId = node.connections[targetIndex];
            
            console.log(numKey + ' key pressed, jumping to connection index:', targetIndex);
            
            setCycledConnectionIndex(targetIndex);
            setHighlightedConnectionId(targetId);
            setHoveredConnectionLine({ fromId: selectedNode, toId: targetId });
            
            showConnectionTooltip(node, targetId, sheet);
            
            if (highlightTimeoutRef.current) {
              clearTimeout(highlightTimeoutRef.current);
            }
          }
        }
      }

      // Navigate to highlighted connection with Enter key
      if (e.key === 'Enter' && highlightedConnectionId) {
        if (highlightTimeoutRef.current) {
          clearTimeout(highlightTimeoutRef.current);
        }
        setHighlightedConnectionId(null);
        setHoveredEndpoint(null);
        setHoveredConnectionLine(null);
        centerOnNode(highlightedConnectionId);
        setCycledConnectionIndex(0);
        setOriginalSelectedNode(null); // Clear the original node since we're navigating
      }

      // Preview node with 'p' key
      if (e.key === 'p' && selectedNode) {
        previewNode(selectedNode);
      }

      // Save original selected node with 'o' key
      if (e.key === 'o' && selectedNode) {
        setOriginalSelectedNode(selectedNode);
      }

      // Restore original selected node with 'r' key
      if (e.key === 'r' && originalSelectedNode) {
        setSelectedNode(originalSelectedNode);
        setOriginalSelectedNode(null);
      }

      // Delete node with 'Delete' key
      if (e.key === 'Delete' && selectedNode && !isViewMode) {
        deleteNode(selectedNode);
      }

      // Zoom to node with 'z' key
      if (e.key === 'z' && selectedNode && !e.ctrlKey && !e.metaKey) {
        zoomToNode(selectedNode);
      }
    };

    const showConnectionTooltip = (node: BrainNode, targetId: string, sheet: BrainSheet) => {
      const targetNode = sheet.nodes.find(n => n.id === targetId);
      if (targetNode) {
        const dx = targetNode.x - node.x;
        const dy = targetNode.y - node.y;
        
        let tooltipX = (node.x + 150) * sheet.zoom + sheet.panX;
        let tooltipY = (node.y + 50) * sheet.zoom + sheet.panY;
        let direction: 'left' | 'right' = 'right';
        
        if (Math.abs(dx) > Math.abs(dy)) {
          if (dx > 0) {
            tooltipX = (node.x + 300) * sheet.zoom + sheet.panX + 10;
            tooltipY = (node.y + 50) * sheet.zoom + sheet.panY;
            direction = 'right';
          } else {
            tooltipX = (node.x) * sheet.zoom + sheet.panX - 200;
            tooltipY = (node.y + 50) * sheet.zoom + sheet.panY;
            direction = 'left';
          }
        } else {
          if (dy > 0) {
            tooltipX = (node.x + 150) * sheet.zoom + sheet.panX;
            tooltipY = (node.y + 100) * sheet.zoom + sheet.panY + 10;
            direction = 'right';
          } else {
            tooltipX = (node.x + 150) * sheet.zoom + sheet.panX;
            tooltipY = (node.y) * sheet.zoom + sheet.panY - 50;
            direction = 'left';
          }
        }
        
        setHoveredEndpoint({
          targetNodeId: targetId,
          targetColor: targetNode.color,
          pos: { x: tooltipX, y: tooltipY },
          direction
        });
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        // If we're in cycling mode, return to original node when space is released
        if (originalSelectedNode && highlightedConnectionId) {
          if (highlightTimeoutRef.current) {
            clearTimeout(highlightTimeoutRef.current);
          }
          previewNode(originalSelectedNode);
          setHighlightedConnectionId(null);
          setHoveredEndpoint(null);
          setHoveredConnectionLine(null);
          setCycledConnectionIndex(0);
          setOriginalSelectedNode(null);
        }
        setIsSpacePressed(false);
        setIsPanning(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      // Clean up timeout on unmount
      if (highlightTimeoutRef.current) {
        clearTimeout(highlightTimeoutRef.current);
      }
    };
  }, [
    sheet,
    isSpacePressed,
    selectedNode,
    isViewMode,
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
  ]);
}