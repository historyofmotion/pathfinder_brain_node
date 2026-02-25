import type { BrainNode, BrainSheet } from '../../types';
import { toast } from 'sonner';

export function createConnectedNodeUtil(
  nodeId: string,
  direction: 'left' | 'right' | 'up' | 'down',
  sheet: BrainSheet,
  onUpdateSheet: (sheet: BrainSheet) => void,
  setSelectedNode: (nodeId: string) => void
) {
  const node = sheet.nodes.find(n => n.id === nodeId);
  if (!node) return;

  // Calculate base position based on direction
  let offsetX = 0;
  let offsetY = 0;
  
  switch (direction) {
    case 'right':
      offsetX = 350; // 300px node width + 50px gap
      break;
    case 'left':
      offsetX = -350;
      break;
    case 'down':
      offsetY = 200; // Enough space for typical node height + gap
      break;
    case 'up':
      offsetY = -200;
      break;
  }

  let newX = node.x + offsetX;
  let newY = node.y + offsetY;

  // Check for overlaps and adjust position
  const checkOverlap = (x: number, y: number) => {
    return sheet.nodes.some(n => {
      const dx = Math.abs(n.x - x);
      const dy = Math.abs(n.y - y);
      return dx < 320 && dy < 150; // Node width is 300px + some margin
    });
  };

  // If overlapping, try alternative positions
  if (checkOverlap(newX, newY)) {
    const alternatives = [
      { x: newX + 350, y: newY },
      { x: newX - 350, y: newY },
      { x: newX, y: newY + 200 },
      { x: newX, y: newY - 200 },
    ];

    for (const alt of alternatives) {
      if (!checkOverlap(alt.x, alt.y)) {
        newX = alt.x;
        newY = alt.y;
        break;
      }
    }
  }

  const newNode: BrainNode = {
    id: `node-${Date.now()}-${Math.random()}`,
    x: newX,
    y: newY,
    header: 'New Node',
    color: '#BAE1FF',
    text: '',
    textSize: 'medium',
    boldRanges: [],
    linkRanges: [],
    connections: [],
  };

  // Add new node to sheet
  const updatedNodes = [...sheet.nodes, newNode];
  
  // Update the source node to include connection to new node
  const updatedSourceNode = {
    ...node,
    connections: [...node.connections, newNode.id],
  };
  
  const finalNodes = updatedNodes.map(n => n.id === nodeId ? updatedSourceNode : n);

  onUpdateSheet({
    ...sheet,
    nodes: finalNodes,
  });
  
  setSelectedNode(newNode.id);
  toast.success('Connected node created');
}

export function duplicateNodeUtil(
  nodeId: string,
  sheet: BrainSheet,
  onUpdateSheet: (sheet: BrainSheet) => void
) {
  const node = sheet.nodes.find(n => n.id === nodeId);
  if (!node) return;

  const newNode: BrainNode = {
    ...node,
    id: Date.now().toString(),
    x: node.x + 50,
    y: node.y + 50,
    header: node.header + ' (copy)',
  };

  onUpdateSheet({
    ...sheet,
    nodes: [...sheet.nodes, newNode],
  });
}

export function centerOnNodeUtil(
  nodeId: string,
  sheet: BrainSheet,
  onUpdateSheet: (sheet: BrainSheet) => void,
  setSelectedNode: (nodeId: string) => void,
  getNodeName: (nodeId: string) => string
) {
  const node = sheet.nodes.find(n => n.id === nodeId);
  if (!node) return;

  // Check if node is currently visible in viewport
  const nodeLeft = node.x * sheet.zoom + sheet.panX;
  const nodeTop = node.y * sheet.zoom + sheet.panY;
  const nodeRight = nodeLeft + (300 * sheet.zoom); // Node width is 300px
  
  // Get actual node height from DOM
  const getNodeHeight = (nodeId: string): number => {
    const nodeElement = document.querySelector(`[data-node-id="${nodeId}"]`)?.firstElementChild as HTMLElement;
    if (nodeElement) {
      return nodeElement.offsetHeight;
    }
    return 100; // Default
  };
  
  const nodeHeight = getNodeHeight(nodeId);
  const nodeBottom = nodeTop + (nodeHeight * sheet.zoom);
  
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  
  // Add padding to check if node is comfortably visible (not just partially)
  const padding = 50;
  const isVisible = 
    nodeLeft >= padding && 
    nodeRight <= viewportWidth - padding &&
    nodeTop >= padding && 
    nodeBottom <= viewportHeight - padding;
  
  // Only center if not currently visible
  if (!isVisible) {
    const centerX = viewportWidth / 2;
    const centerY = viewportHeight / 2;
    
    const newPanX = centerX - (node.x + 150) * sheet.zoom;
    const newPanY = centerY - (node.y + nodeHeight / 2) * sheet.zoom;
    
    onUpdateSheet({
      ...sheet,
      panX: newPanX,
      panY: newPanY,
    });
  }
  
  setSelectedNode(nodeId);
  toast.success(`Selected: ${getNodeName(nodeId)}${isVisible ? '' : ' (centered)'}`);
}

export function updateNodeUtil(
  nodeId: string,
  updatedNode: BrainNode,
  sheet: BrainSheet,
  onUpdateSheet: (sheet: BrainSheet) => void
) {
  onUpdateSheet({
    ...sheet,
    nodes: sheet.nodes.map(n => n.id === nodeId ? updatedNode : n),
  });
}

export function deleteNodeUtil(
  nodeId: string,
  sheet: BrainSheet,
  selectedNode: string | null,
  onUpdateSheet: (sheet: BrainSheet) => void,
  setSelectedNode: (nodeId: string | null) => void
) {
  onUpdateSheet({
    ...sheet,
    nodes: sheet.nodes.filter(n => n.id !== nodeId).map(n => ({
      ...n,
      connections: n.connections.filter(id => id !== nodeId),
    })),
  });
  if (selectedNode === nodeId) {
    setSelectedNode(null);
  }
}

export function zoomToNodeUtil(
  nodeId: string,
  sheet: BrainSheet,
  onUpdateSheet: (sheet: BrainSheet) => void
) {
  const node = sheet.nodes.find(n => n.id === nodeId);
  if (!node) return;

  // Get viewport dimensions
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight - 60; // Account for toolbar

  // Node dimensions
  const nodeWidth = 300;
  
  // Get actual node height from DOM if available, otherwise use default
  const getNodeHeight = (nodeId: string): number => {
    const nodeElement = document.querySelector(`[data-node-id="${nodeId}"]`)?.firstElementChild as HTMLElement;
    if (nodeElement) {
      return nodeElement.offsetHeight;
    }
    return 200; // Default height
  };
  
  const nodeHeight = getNodeHeight(nodeId);

  // Calculate zoom level so the node takes up 50% of the canvas
  // We want the node to be 50% of the smaller dimension
  const targetNodeWidth = viewportWidth * 0.5;
  const targetNodeHeight = viewportHeight * 0.5;
  
  // Calculate zoom based on which dimension is more constraining
  const zoomByWidth = targetNodeWidth / nodeWidth;
  const zoomByHeight = targetNodeHeight / nodeHeight;
  
  // Use the smaller zoom to ensure node fits within 50% of canvas
  const newZoom = Math.min(zoomByWidth, zoomByHeight, 3); // Cap at max zoom of 3
  const finalZoom = Math.max(newZoom, 0.1); // Don't go below min zoom of 0.1

  // Calculate the center position
  const centerX = viewportWidth / 2;
  const centerY = viewportHeight / 2 + 30; // Account for toolbar offset

  // Calculate new pan to center the node
  const nodeCenterX = (node.x + nodeWidth / 2) * finalZoom;
  const nodeCenterY = (node.y + nodeHeight / 2) * finalZoom;

  const newPanX = centerX - nodeCenterX;
  const newPanY = centerY - nodeCenterY;

  onUpdateSheet({
    ...sheet,
    zoom: finalZoom,
    panX: newPanX,
    panY: newPanY,
  });

  toast.success('Zoomed to node');
}