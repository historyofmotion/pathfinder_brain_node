import type { BrainNode } from '../types';

interface LayoutNode {
  id: string;
  x: number;
  y: number;
  originalX: number;
  originalY: number;
  connections: string[];
  hasViolations: boolean;
}

const NODE_RADIUS = 100; // Approximate node size for collision detection
const MAX_CONNECTION_LENGTH = 600; // Maximum acceptable connection length
const LINE_PADDING = 50; // Padding around nodes for line avoidance

export function autoLayoutNodes(nodes: BrainNode[]): BrainNode[] {
  if (nodes.length === 0) return nodes;
  if (nodes.length === 1) return nodes;

  // Initialize layout nodes with their current positions
  const layoutNodes: LayoutNode[] = nodes.map(node => ({
    id: node.id,
    x: node.x,
    y: node.y,
    originalX: node.x,
    originalY: node.y,
    connections: node.connections,
    hasViolations: false,
  }));

  // Build edge list for easy access
  const edges: Array<{ fromId: string; toId: string; fromIdx: number; toIdx: number }> = [];
  nodes.forEach((node, fromIdx) => {
    node.connections.forEach(targetId => {
      const toIdx = nodes.findIndex(n => n.id === targetId);
      if (toIdx !== -1) {
        edges.push({ fromId: node.id, toId: targetId, fromIdx, toIdx });
      }
    });
  });

  // Iteratively fix violations with minimal movement
  const MAX_ITERATIONS = 100;
  
  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    // Reset violation flags
    layoutNodes.forEach(node => node.hasViolations = false);
    
    let totalViolations = 0;
    const violationForces: Array<{ idx: number; fx: number; fy: number }> = [];
    
    // Initialize forces
    layoutNodes.forEach((_, idx) => {
      violationForces[idx] = { idx, fx: 0, fy: 0 };
    });

    // Check Rule A: Connector lines should not be too long
    edges.forEach(edge => {
      const nodeA = layoutNodes[edge.fromIdx];
      const nodeB = layoutNodes[edge.toIdx];
      
      const dx = nodeB.x - nodeA.x;
      const dy = nodeB.y - nodeA.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      if (distance > MAX_CONNECTION_LENGTH) {
        totalViolations++;
        nodeA.hasViolations = true;
        nodeB.hasViolations = true;
        
        // Pull nodes closer together
        const excess = distance - MAX_CONNECTION_LENGTH;
        const force = excess * 0.3;
        const fx = (dx / distance) * force;
        const fy = (dy / distance) * force;
        
        violationForces[edge.fromIdx].fx += fx;
        violationForces[edge.fromIdx].fy += fy;
        violationForces[edge.toIdx].fx -= fx;
        violationForces[edge.toIdx].fy -= fy;
      }
    });

    // Check Rule B: Lines should not be drawn through other nodes
    edges.forEach(edge => {
      const nodeA = layoutNodes[edge.fromIdx];
      const nodeB = layoutNodes[edge.toIdx];
      
      layoutNodes.forEach((nodeC, cIdx) => {
        // Skip the endpoints
        if (cIdx === edge.fromIdx || cIdx === edge.toIdx) return;
        
        // Check if line passes through this node
        const distToLine = distanceFromPointToLineSegment(
          nodeC.x, nodeC.y,
          nodeA.x, nodeA.y,
          nodeB.x, nodeB.y
        );
        
        if (distToLine < NODE_RADIUS + LINE_PADDING) {
          totalViolations++;
          nodeA.hasViolations = true;
          nodeB.hasViolations = true;
          nodeC.hasViolations = true;
          
          // Push the obstructing node away from the line
          const lineVector = { x: nodeB.x - nodeA.x, y: nodeB.y - nodeA.y };
          const lineLength = Math.sqrt(lineVector.x * lineVector.x + lineVector.y * lineVector.y);
          const perpVector = { x: -lineVector.y / lineLength, y: lineVector.x / lineLength };
          
          // Find which side of the line the node is on
          const cross = (nodeC.x - nodeA.x) * perpVector.x + (nodeC.y - nodeA.y) * perpVector.y;
          const side = cross > 0 ? 1 : -1;
          
          const pushForce = (NODE_RADIUS + LINE_PADDING - distToLine) * 0.5;
          violationForces[cIdx].fx += perpVector.x * side * pushForce;
          violationForces[cIdx].fy += perpVector.y * side * pushForce;
        }
      });
    });

    // Check Rule C: Lines should not cross
    for (let i = 0; i < edges.length; i++) {
      for (let j = i + 1; j < edges.length; j++) {
        const edgeA = edges[i];
        const edgeB = edges[j];
        
        // Skip if they share an endpoint
        if (edgeA.fromIdx === edgeB.fromIdx || edgeA.fromIdx === edgeB.toIdx ||
            edgeA.toIdx === edgeB.fromIdx || edgeA.toIdx === edgeB.toIdx) {
          continue;
        }
        
        const nodeA1 = layoutNodes[edgeA.fromIdx];
        const nodeA2 = layoutNodes[edgeA.toIdx];
        const nodeB1 = layoutNodes[edgeB.fromIdx];
        const nodeB2 = layoutNodes[edgeB.toIdx];
        
        if (doLineSegmentsIntersect(
          nodeA1.x, nodeA1.y, nodeA2.x, nodeA2.y,
          nodeB1.x, nodeB1.y, nodeB2.x, nodeB2.y
        )) {
          totalViolations++;
          nodeA1.hasViolations = true;
          nodeA2.hasViolations = true;
          nodeB1.hasViolations = true;
          nodeB2.hasViolations = true;
          
          // Push intersecting edges apart perpendicular to their midpoint connection
          const midA = { x: (nodeA1.x + nodeA2.x) / 2, y: (nodeA1.y + nodeA2.y) / 2 };
          const midB = { x: (nodeB1.x + nodeB2.x) / 2, y: (nodeB1.y + nodeB2.y) / 2 };
          
          const dx = midB.x - midA.x;
          const dy = midB.y - midA.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          
          const pushForce = 20;
          const fx = (dx / dist) * pushForce;
          const fy = (dy / dist) * pushForce;
          
          violationForces[edgeA.fromIdx].fx -= fx * 0.5;
          violationForces[edgeA.fromIdx].fy -= fy * 0.5;
          violationForces[edgeA.toIdx].fx -= fx * 0.5;
          violationForces[edgeA.toIdx].fy -= fy * 0.5;
          violationForces[edgeB.fromIdx].fx += fx * 0.5;
          violationForces[edgeB.fromIdx].fy += fy * 0.5;
          violationForces[edgeB.toIdx].fx += fx * 0.5;
          violationForces[edgeB.toIdx].fy += fy * 0.5;
        }
      }
    }

    // If no violations, we're done
    if (totalViolations === 0) {
      console.log(`Auto-layout converged after ${iteration} iterations with no violations`);
      break;
    }

    // Apply forces only to nodes with violations
    const damping = 0.7;
    layoutNodes.forEach((node, idx) => {
      if (node.hasViolations) {
        node.x += violationForces[idx].fx * damping;
        node.y += violationForces[idx].fy * damping;
      }
    });

    // Prevent nodes from moving too far from their original positions
    const MAX_MOVEMENT = 400;
    layoutNodes.forEach(node => {
      const dx = node.x - node.originalX;
      const dy = node.y - node.originalY;
      const movement = Math.sqrt(dx * dx + dy * dy);
      
      if (movement > MAX_MOVEMENT) {
        const scale = MAX_MOVEMENT / movement;
        node.x = node.originalX + dx * scale;
        node.y = node.originalY + dy * scale;
      }
    });

    // Last iteration summary
    if (iteration === MAX_ITERATIONS - 1) {
      console.log(`Auto-layout stopped after ${MAX_ITERATIONS} iterations with ${totalViolations} remaining violations`);
    }
  }

  // Apply the new positions to the original nodes
  return nodes.map((node, i) => ({
    ...node,
    x: Math.round(layoutNodes[i].x),
    y: Math.round(layoutNodes[i].y),
  }));
}

// Calculate distance from a point to a line segment
function distanceFromPointToLineSegment(
  px: number, py: number,
  x1: number, y1: number,
  x2: number, y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  
  if (lengthSquared === 0) {
    // Line segment is actually a point
    return Math.sqrt((px - x1) * (px - x1) + (py - y1) * (py - y1));
  }
  
  // Calculate projection of point onto line
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lengthSquared));
  
  // Find closest point on line segment
  const closestX = x1 + t * dx;
  const closestY = y1 + t * dy;
  
  // Return distance to closest point
  return Math.sqrt((px - closestX) * (px - closestX) + (py - closestY) * (py - closestY));
}

// Check if two line segments intersect
function doLineSegmentsIntersect(
  x1: number, y1: number, x2: number, y2: number,
  x3: number, y3: number, x4: number, y4: number
): boolean {
  const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  if (Math.abs(d) < 0.001) return false; // Parallel or coincident
  
  const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d;
  const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / d;
  
  // Check if intersection occurs within both line segments
  return t > 0.01 && t < 0.99 && u > 0.01 && u < 0.99;
}

// Calculate how many violations exist (for display purposes)
export function countViolations(nodes: BrainNode[]): { 
  longLines: number; 
  linesThrough: number; 
  crossings: number; 
  total: number;
} {
  const violations = { longLines: 0, linesThrough: 0, crossings: 0, total: 0 };
  
  const edges: Array<{ fromIdx: number; toIdx: number }> = [];
  nodes.forEach((node, fromIdx) => {
    node.connections.forEach(targetId => {
      const toIdx = nodes.findIndex(n => n.id === targetId);
      if (toIdx !== -1) {
        edges.push({ fromIdx, toIdx });
      }
    });
  });

  // Check long lines
  edges.forEach(edge => {
    const nodeA = nodes[edge.fromIdx];
    const nodeB = nodes[edge.toIdx];
    const dx = nodeB.x - nodeA.x;
    const dy = nodeB.y - nodeA.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    if (distance > MAX_CONNECTION_LENGTH) {
      violations.longLines++;
    }
  });

  // Check lines through nodes
  edges.forEach(edge => {
    const nodeA = nodes[edge.fromIdx];
    const nodeB = nodes[edge.toIdx];
    
    nodes.forEach((nodeC, cIdx) => {
      if (cIdx === edge.fromIdx || cIdx === edge.toIdx) return;
      
      const distToLine = distanceFromPointToLineSegment(
        nodeC.x, nodeC.y,
        nodeA.x, nodeA.y,
        nodeB.x, nodeB.y
      );
      
      if (distToLine < NODE_RADIUS + LINE_PADDING) {
        violations.linesThrough++;
      }
    });
  });

  // Check crossings
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      const edgeA = edges[i];
      const edgeB = edges[j];
      
      if (edgeA.fromIdx === edgeB.fromIdx || edgeA.fromIdx === edgeB.toIdx ||
          edgeA.toIdx === edgeB.fromIdx || edgeA.toIdx === edgeB.toIdx) {
        continue;
      }
      
      const nodeA1 = nodes[edgeA.fromIdx];
      const nodeA2 = nodes[edgeA.toIdx];
      const nodeB1 = nodes[edgeB.fromIdx];
      const nodeB2 = nodes[edgeB.toIdx];
      
      if (doLineSegmentsIntersect(
        nodeA1.x, nodeA1.y, nodeA2.x, nodeA2.y,
        nodeB1.x, nodeB1.y, nodeB2.x, nodeB2.y
      )) {
        violations.crossings++;
      }
    }
  }

  violations.total = violations.longLines + violations.linesThrough + violations.crossings;
  return violations;
}
