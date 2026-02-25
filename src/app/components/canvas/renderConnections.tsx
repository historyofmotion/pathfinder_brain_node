import React from 'react';
import type { BrainSheet } from '../../types';

interface RenderConnectionsProps {
  sheet: BrainSheet;
  hoveredConnectionLine: { fromId: string; toId: string } | null;
  setHoveredEndpoint: (value: { targetNodeId: string; targetColor: string; pos: { x: number; y: number }; direction: 'left' | 'right' } | null) => void;
  setHoveredConnectionLine: (value: { fromId: string; toId: string } | null) => void;
  centerOnNode: (nodeId: string) => void;
  selectedNode?: string | null;
  getNodeName: (nodeId: string) => string;
}

const NODE_WIDTH = 300;
const NODE_HEIGHT = 100; // Default/minimum height

type EdgeSide = 'left' | 'right' | 'top' | 'bottom';

// Get actual node height from DOM
function getNodeHeight(nodeId: string): number {
  const nodeElement = document.querySelector(`[data-node-id="${nodeId}"]`)?.firstElementChild as HTMLElement;
  if (nodeElement) {
    return nodeElement.offsetHeight;
  }
  return NODE_HEIGHT; // Fallback to default
}

// Calculate which edge and specific position based on direction
function getConnectionPoint(fromNode: any, toNode: any, zoom: number, panX: number, panY: number, fromHeight: number, toHeight: number): { 
  x: number; 
  y: number; 
  side: EdgeSide;
  angle: number; // Exit angle in radians
} {
  const fromCenterX = fromNode.x + NODE_WIDTH / 2;
  const fromCenterY = fromNode.y + fromHeight / 2;
  const toCenterX = toNode.x + NODE_WIDTH / 2;
  const toCenterY = toNode.y + toHeight / 2;
  
  const dx = toCenterX - fromCenterX;
  const dy = toCenterY - fromCenterY;
  
  // Calculate which edge the line from center to target intersects
  // Use parametric line: point = center + t * direction
  // For each edge, solve for t, then pick the smallest positive t
  
  let side: EdgeSide = 'right'; // Default
  let point = { x: 0, y: 0 };
  let exitAngle = 0;
  
  // Calculate t for each edge
  // Right edge: x = fromNode.x + NODE_WIDTH
  // Left edge: x = fromNode.x
  // Bottom edge: y = fromNode.y + NODE_HEIGHT
  // Top edge: y = fromNode.y
  
  const tRight = dx !== 0 ? (NODE_WIDTH / 2) / dx : Infinity;
  const tLeft = dx !== 0 ? (-NODE_WIDTH / 2) / dx : Infinity;
  const tBottom = dy !== 0 ? (fromHeight / 2) / dy : Infinity;
  const tTop = dy !== 0 ? (-fromHeight / 2) / dy : Infinity;
  
  // Find the smallest positive t (that's the edge we hit first when going outward)
  let minT = Infinity;
  let foundValid = false;
  
  if (tRight > 0 && tRight < minT) {
    minT = tRight;
    side = 'right';
    foundValid = true;
  }
  
  if (tLeft > 0 && tLeft < minT) {
    minT = tLeft;
    side = 'left';
    foundValid = true;
  }
  
  if (tBottom > 0 && tBottom < minT) {
    minT = tBottom;
    side = 'bottom';
    foundValid = true;
  }
  
  if (tTop > 0 && tTop < minT) {
    minT = tTop;
    side = 'top';
    foundValid = true;
  }
  
  // Set point and angle based on determined side
  if (side === 'right') {
    point.x = fromNode.x + NODE_WIDTH;
    point.y = fromNode.y + fromHeight / 2;
    exitAngle = 0;
  } else if (side === 'left') {
    point.x = fromNode.x;
    point.y = fromNode.y + fromHeight / 2;
    exitAngle = Math.PI;
  } else if (side === 'bottom') {
    point.x = fromNode.x + NODE_WIDTH / 2;
    point.y = fromNode.y + fromHeight;
    exitAngle = Math.PI / 2;
  } else if (side === 'top') {
    point.x = fromNode.x + NODE_WIDTH / 2;
    point.y = fromNode.y;
    exitAngle = -Math.PI / 2;
  }
  
  return {
    x: point.x * zoom + panX,
    y: point.y * zoom + panY,
    side,
    angle: exitAngle
  };
}

// Calculate entry point - should enter at roughly 90 degrees to the edge
function getEntryPoint(fromNode: any, toNode: any, zoom: number, panX: number, panY: number, fromHeight: number, toHeight: number): { 
  x: number; 
  y: number; 
  side: EdgeSide;
  angle: number; // Entry angle in radians
} {
  const fromCenterX = fromNode.x + NODE_WIDTH / 2;
  const fromCenterY = fromNode.y + fromHeight / 2;
  const toCenterX = toNode.x + NODE_WIDTH / 2;
  const toCenterY = toNode.y + toHeight / 2;
  
  const dx = toCenterX - fromCenterX;
  const dy = toCenterY - fromCenterY;
  
  // For entry, we reverse the direction (line comes FROM source TO target)
  // So we use -dx, -dy from the target's perspective
  const entryDx = -dx;
  const entryDy = -dy;
  
  let side: EdgeSide = 'left'; // Default
  let point = { x: 0, y: 0 };
  let entryAngle = 0;
  
  // Calculate t for each edge of the target node
  const tRight = entryDx !== 0 ? (NODE_WIDTH / 2) / entryDx : Infinity;
  const tLeft = entryDx !== 0 ? (-NODE_WIDTH / 2) / entryDx : Infinity;
  const tBottom = entryDy !== 0 ? (toHeight / 2) / entryDy : Infinity;
  const tTop = entryDy !== 0 ? (-toHeight / 2) / entryDy : Infinity;
  
  // Find the smallest positive t
  let minT = Infinity;
  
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
  
  // Set point and angle based on determined side
  if (side === 'right') {
    point.x = toNode.x + NODE_WIDTH;
    point.y = toNode.y + toHeight / 2;
    entryAngle = Math.PI;
  } else if (side === 'left') {
    point.x = toNode.x;
    point.y = toNode.y + toHeight / 2;
    entryAngle = 0;
  } else if (side === 'bottom') {
    point.x = toNode.x + NODE_WIDTH / 2;
    point.y = toNode.y + toHeight;
    entryAngle = -Math.PI / 2;
  } else if (side === 'top') {
    point.x = toNode.x + NODE_WIDTH / 2;
    point.y = toNode.y;
    entryAngle = Math.PI / 2;
  }
  
  return {
    x: point.x * zoom + panX,
    y: point.y * zoom + panY,
    side,
    angle: entryAngle
  };
}

export function renderConnections({
  sheet,
  hoveredConnectionLine,
  setHoveredEndpoint,
  setHoveredConnectionLine,
  centerOnNode,
  selectedNode,
  getNodeName,
}: RenderConnectionsProps) {
  console.log('🔵 renderConnections CALLED');
  
  const connections: JSX.Element[] = [];
  const connectionPoints: Array<{ 
    x: number; 
    y: number; 
    nodeId: string; 
    targetId: string; 
    side: EdgeSide;
    isEntry: boolean; // true if this is an entry point, false if exit
  }> = [];

  // Cache all node heights at the beginning to ensure consistency
  const nodeHeightCache = new Map<string, number>();
  sheet.nodes.forEach(node => {
    nodeHeightCache.set(node.id, getNodeHeight(node.id));
  });
  
  // Helper to get cached height
  const getCachedHeight = (nodeId: string): number => {
    return nodeHeightCache.get(nodeId) || NODE_HEIGHT;
  };

  // Track connections per node per side for positioning multiple connections
  const exitConnectionsBySide = new Map<string, Map<EdgeSide, Array<{ targetId: string; targetNode: any }>>>();
  const entryConnectionsBySide = new Map<string, Map<EdgeSide, Array<{ sourceId: string; sourceNode: any }>>>();
  
  // Store the entry side for each connection (key: "sourceId->targetId", value: side)
  const entrySideMap = new Map<string, EdgeSide>();

  // First pass: group connections by side
  sheet.nodes.forEach(node => {
    node.connections.forEach(targetId => {
      const targetNode = sheet.nodes.find(n => n.id === targetId);
      if (targetNode) {
        // For source node (exit) - use cached heights
        const exitPoint = getConnectionPoint(node, targetNode, 1, 0, 0, getCachedHeight(node.id), getCachedHeight(targetId));
        if (!exitConnectionsBySide.has(node.id)) {
          exitConnectionsBySide.set(node.id, new Map());
        }
        const nodeSides = exitConnectionsBySide.get(node.id)!;
        if (!nodeSides.has(exitPoint.side)) {
          nodeSides.set(exitPoint.side, []);
        }
        nodeSides.get(exitPoint.side)!.push({ targetId, targetNode });

        // For target node (entry) - use cached heights
        const entryPoint = getEntryPoint(node, targetNode, 1, 0, 0, getCachedHeight(node.id), getCachedHeight(targetId));
        
        // Store the entry side for this connection
        entrySideMap.set(`${node.id}->${targetId}`, entryPoint.side);
        
        if (!entryConnectionsBySide.has(targetId)) {
          entryConnectionsBySide.set(targetId, new Map());
        }
        const targetSides = entryConnectionsBySide.get(targetId)!;
        if (!targetSides.has(entryPoint.side)) {
          targetSides.set(entryPoint.side, []);
        }
        targetSides.get(entryPoint.side)!.push({ sourceId: node.id, sourceNode: node });
      }
    });
  });

  // Sort connections to avoid crossings
  // For horizontal edges (top/bottom), sort by X position of source nodes
  // For vertical edges (left/right), sort by Y position of source nodes
  exitConnectionsBySide.forEach((sides, nodeId) => {
    sides.forEach((connections, side) => {
      if (side === 'top' || side === 'bottom') {
        // Sort by X position of target nodes
        connections.sort((a, b) => a.targetNode.x - b.targetNode.x);
      } else {
        // Sort by Y position of target nodes
        connections.sort((a, b) => a.targetNode.y - b.targetNode.y);
      }
    });
  });

  entryConnectionsBySide.forEach((sides, nodeId) => {
    sides.forEach((connections, side) => {
      if (side === 'top' || side === 'bottom') {
        // Sort by X position of source nodes
        connections.sort((a, b) => a.sourceNode.x - b.sourceNode.x);
      } else {
        // Sort by Y position of source nodes
        connections.sort((a, b) => a.sourceNode.y - b.sourceNode.y);
      }
    });
  });

  // Second pass: render connections with proper positioning
  sheet.nodes.forEach(node => {
    const nodeSides = exitConnectionsBySide.get(node.id);
    if (!nodeSides) return;

    // Debug: Check for "With Photo" node
    if (node.header === 'With Photo') {
      console.log(`🟢 WITH PHOTO NODE - Raw connections array:`, node.connections);
      console.log(`🟢 WITH PHOTO NODE - Exit sides map:`, 
        Array.from(nodeSides.entries()).map(([side, conns]) => ({
          side,
          connections: conns.map(c => ({ targetId: c.targetId, targetHeader: c.targetNode.header }))
        }))
      );
    }

    nodeSides.forEach((nodeConnections, side) => {
      nodeConnections.forEach(({ targetId, targetNode }, index) => {
        // Debug logging: Log ALL connections being rendered
        if (targetNode.header === 'Top Node') {
          console.log(`🔴 RENDERING connection to Top Node:`, {
            fromNode: node.header,
            fromId: node.id,
            toId: targetId,
            exitSide: side,
            index,
            totalOnSide: nodeConnections.length
          });
        }
        
        // Also log connections FROM nodes that connect to Top Node
        if (node.header === 'Something else' || node.header === 'With Photo') {
          console.log(`🟡 Connection FROM ${node.header}:`, {
            targetHeader: targetNode.header,
            exitSide: side,
            index,
            totalOnSide: nodeConnections.length
          });
        }
        
        // Use the SIDE that was determined in the first pass, don't recalculate
        const totalOnSide = nodeConnections.length;
        
        // Calculate base exit point using the side from first pass
        const baseExitPoint = getConnectionPoint(node, targetNode, sheet.zoom, sheet.panX, sheet.panY, getCachedHeight(node.id), getCachedHeight(targetId));
        
        // Override with the side from first pass to ensure consistency
        const exitSide = side; // Use the grouped side, not the recalculated one
        
        let startX = baseExitPoint.x;
        let startY = baseExitPoint.y;
        
        // Recalculate the exact position based on the consistent side
        if (exitSide === 'right') {
          startX = (node.x + NODE_WIDTH) * sheet.zoom + sheet.panX;
          startY = (node.y + getCachedHeight(node.id) / 2) * sheet.zoom + sheet.panY;
        } else if (exitSide === 'left') {
          startX = node.x * sheet.zoom + sheet.panX;
          startY = (node.y + getCachedHeight(node.id) / 2) * sheet.zoom + sheet.panY;
        } else if (exitSide === 'bottom') {
          startX = (node.x + NODE_WIDTH / 2) * sheet.zoom + sheet.panX;
          startY = (node.y + getCachedHeight(node.id)) * sheet.zoom + sheet.panY;
        } else if (exitSide === 'top') {
          startX = (node.x + NODE_WIDTH / 2) * sheet.zoom + sheet.panX;
          startY = node.y * sheet.zoom + sheet.panY;
        }
        
        // Determine exit angle based on side
        let exitAngle = 0;
        if (exitSide === 'right') exitAngle = 0;
        else if (exitSide === 'left') exitAngle = Math.PI;
        else if (exitSide === 'bottom') exitAngle = Math.PI / 2;
        else if (exitSide === 'top') exitAngle = -Math.PI / 2;
        
        // Distribute multiple connections along the edge
        if (totalOnSide > 1) {
          const spacing = (exitSide === 'left' || exitSide === 'right') 
            ? (getCachedHeight(node.id) * sheet.zoom) / (totalOnSide + 1)
            : (NODE_WIDTH * sheet.zoom) / (totalOnSide + 1);
          
          if (exitSide === 'left' || exitSide === 'right') {
            // Vertical distribution - distribute from the edge center
            const edgeCenterY = (node.y + getCachedHeight(node.id) / 2) * sheet.zoom + sheet.panY;
            const totalHeight = getCachedHeight(node.id) * sheet.zoom;
            const offset = (index - (totalOnSide - 1) / 2) * (totalHeight * 0.8) / totalOnSide;
            startY = edgeCenterY + offset;
          } else {
            // Horizontal distribution - distribute from the edge center
            const edgeCenterX = (node.x + NODE_WIDTH / 2) * sheet.zoom + sheet.panX;
            const totalWidth = NODE_WIDTH * sheet.zoom;
            const offset = (index - (totalOnSide - 1) / 2) * (totalWidth * 0.8) / totalOnSide;
            startX = edgeCenterX + offset;
          }
        }
        
        // Calculate entry point with offset for multiple connections
        // Use the stored entry side from first pass instead of recalculating
        const storedEntrySide = entrySideMap.get(`${node.id}->${targetId}`);
        const targetSides = entryConnectionsBySide.get(targetId);
        const entryConnections = storedEntrySide && targetSides ? (targetSides.get(storedEntrySide) || []) : [];
        const entryIndex = entryConnections.findIndex(c => c.sourceId === node.id);
        const totalEntries = entryConnections.length;
        
        // Debug logging for the red node
        if (targetNode.header === 'Top Node') {
          console.log(`Entry to Top Node from ${node.header}:`, {
            storedEntrySide,
            entryIndex,
            totalEntries,
            allEntrySides: targetSides ? Array.from(targetSides.entries()).map(([side, conns]) => `${side}: ${conns.length}`) : 'none'
          });
        }
        
        // Calculate base entry point position
        let endX: number;
        let endY: number;
        let entryAngle: number;
        
        // Use the consistent stored entry side
        const entrySide = storedEntrySide || 'left'; // fallback
        
        if (entrySide === 'right') {
          endX = (targetNode.x + NODE_WIDTH) * sheet.zoom + sheet.panX;
          endY = (targetNode.y + getCachedHeight(targetId) / 2) * sheet.zoom + sheet.panY;
          entryAngle = Math.PI;
        } else if (entrySide === 'left') {
          endX = targetNode.x * sheet.zoom + sheet.panX;
          endY = (targetNode.y + getCachedHeight(targetId) / 2) * sheet.zoom + sheet.panY;
          entryAngle = 0;
        } else if (entrySide === 'bottom') {
          endX = (targetNode.x + NODE_WIDTH / 2) * sheet.zoom + sheet.panX;
          endY = (targetNode.y + getCachedHeight(targetId)) * sheet.zoom + sheet.panY;
          entryAngle = -Math.PI / 2;
        } else { // 'top'
          endX = (targetNode.x + NODE_WIDTH / 2) * sheet.zoom + sheet.panX;
          endY = targetNode.y * sheet.zoom + sheet.panY;
          entryAngle = Math.PI / 2;
        }
        
        // Distribute multiple entry connections along the edge
        if (totalEntries > 1 && entryIndex >= 0) {
          if (entrySide === 'left' || entrySide === 'right') {
            // Vertical distribution - distribute from the edge center
            const edgeCenterY = (targetNode.y + getCachedHeight(targetId) / 2) * sheet.zoom + sheet.panY;
            const totalHeight = getCachedHeight(targetId) * sheet.zoom;
            const offset = (entryIndex - (totalEntries - 1) / 2) * (totalHeight * 0.8) / totalEntries;
            endY = edgeCenterY + offset;
          } else {
            // Horizontal distribution - distribute from the edge center
            const edgeCenterX = (targetNode.x + NODE_WIDTH / 2) * sheet.zoom + sheet.panX;
            const totalWidth = NODE_WIDTH * sheet.zoom;
            const offset = (entryIndex - (totalEntries - 1) / 2) * (totalWidth * 0.8) / totalEntries;
            endX = edgeCenterX + offset;
          }
        }
        
        // Store connection points for indicators
        connectionPoints.push({
          x: startX,
          y: startY,
          nodeId: node.id,
          targetId: targetId,
          side: exitSide,
          isEntry: false
        });
        
        connectionPoints.push({
          x: endX,
          y: endY,
          nodeId: targetId,
          targetId: node.id, // Store source as target for navigation
          side: entrySide,
          isEntry: true
        });
        
        // Calculate control points to enter at ~90 degrees
        const dx = endX - startX;
        const dy = endY - startY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        // Control points should extend in the direction of exit/entry
        const controlDistance = Math.min(distance * 0.4, 150);
        
        // Exit control point - extends in exit direction (use consistent exitAngle)
        const controlX1 = startX + Math.cos(exitAngle) * controlDistance;
        const controlY1 = startY + Math.sin(exitAngle) * controlDistance;
        
        // Entry control point - extends in entry direction (opposite of entry)
        const controlX2 = endX - Math.cos(entryAngle) * controlDistance;
        const controlY2 = endY - Math.sin(entryAngle) * controlDistance;
        
        // Check if this specific connection is hovered
        const isConnectionHovered = hoveredConnectionLine?.fromId === node.id && 
                                     hoveredConnectionLine?.toId === targetId;

        // Check if we should show node names (zoom > 30% and connected to selected node)
        const showNodeName = sheet.zoom > 0.3 && selectedNode && (selectedNode === node.id || selectedNode === targetId);
        
        // Calculate label position (near the exit point of the selected node)
        let labelX, labelY;
        if (selectedNode === node.id) {
          // Show label near exit point (use consistent exitAngle)
          labelX = startX + Math.cos(exitAngle) * 40;
          labelY = startY + Math.sin(exitAngle) * 40;
        } else {
          // Show label near entry point
          labelX = endX - Math.cos(entryAngle) * 40;
          labelY = endY - Math.sin(entryAngle) * 40;
        }

        connections.push(
          <g key={`${node.id}-${targetId}`}>
            {/* Invisible clickable path for better click detection */}
            <path
              d={`M ${startX} ${startY} C ${controlX1} ${controlY1}, ${controlX2} ${controlY2}, ${endX} ${endY}`}
              stroke="transparent"
              strokeWidth="20"
              fill="none"
              style={{ cursor: 'pointer' }}
              onMouseEnter={(e) => {
                setHoveredConnectionLine({ fromId: node.id, toId: targetId });
                const targetNode = sheet.nodes.find(n => n.id === targetId);
                if (targetNode) {
                  setHoveredEndpoint({
                    targetNodeId: targetId,
                    targetColor: targetNode.color,
                    pos: { x: e.clientX, y: e.clientY },
                    direction: 'right'
                  });
                }
              }}
              onMouseLeave={() => {
                setHoveredConnectionLine(null);
                setHoveredEndpoint(null);
              }}
              onClick={(e) => {
                e.stopPropagation();
                // Calculate which node is farther from the click point
                const clickX = e.clientX;
                const clickY = e.clientY;
                
                // Get distance from click to each node (using screen coordinates)
                const distToStart = Math.sqrt(
                  Math.pow(clickX - startX, 2) + Math.pow(clickY - startY, 2)
                );
                const distToEnd = Math.sqrt(
                  Math.pow(clickX - endX, 2) + Math.pow(clickY - endY, 2)
                );
                
                // Navigate to the farther node
                if (distToStart > distToEnd) {
                  centerOnNode(node.id);
                } else {
                  centerOnNode(targetId);
                }
              }}
            />
            
            {/* Visible path */}
            <path
              d={`M ${startX} ${startY} C ${controlX1} ${controlY1}, ${controlX2} ${controlY2}, ${endX} ${endY}`}
              stroke={isConnectionHovered ? '#3b82f6' : '#666'}
              strokeWidth={isConnectionHovered ? '3' : '2'}
              fill="none"
              style={{ pointerEvents: 'none' }}
            />
            
            {/* Arrow head at the end point */}
            <polygon
              points={`0,-4 8,0 0,4`}
              fill={isConnectionHovered ? '#3b82f6' : '#666'}
              transform={`translate(${endX},${endY}) rotate(${entryAngle * 180 / Math.PI})`}
              style={{ pointerEvents: 'none' }}
            />
            
            {/* Node name label when zoomed in */}
            {showNodeName && (
              <text
                x={labelX}
                y={labelY}
                fill="#9ca3af"
                fontSize="11"
                fontFamily="system-ui, sans-serif"
                textAnchor="middle"
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                {selectedNode === node.id ? getNodeName(targetId) : getNodeName(node.id)}
              </text>
            )}
          </g>
        );
      });
    });
  });

  return { connections, connectionPoints };
}