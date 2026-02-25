import React from 'react';

interface CanvasOverlaysProps {
  isCreatingConnection: boolean;
  connectionStart: string | null;
  isCreatingNode: boolean;
  hoveredConnection: { fromId: string; toId: string } | null;
  connectionTooltipPos: { x: number; y: number };
  hoveredEndpoint: { 
    targetNodeId: string; 
    targetColor: string; 
    pos: { x: number; y: number }; 
    direction?: 'left' | 'right' 
  } | null;
  getNodeName: (nodeId: string) => string;
}

export function CanvasOverlays({
  isCreatingConnection,
  connectionStart,
  isCreatingNode,
  hoveredConnection,
  connectionTooltipPos,
  hoveredEndpoint,
  getNodeName,
}: CanvasOverlaysProps) {
  return (
    <>
      {/* Connection Mode Indicator */}
      {isCreatingConnection && connectionStart && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-blue-600 text-white px-4 py-2 rounded-lg shadow-lg">
          Creating connection from: {getNodeName(connectionStart)}
          <span className="block text-xs mt-1">Click another node to connect, or press Escape to cancel</span>
        </div>
      )}

      {/* Node Creation Mode Indicator */}
      {isCreatingNode && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-green-600 text-white px-4 py-2 rounded-lg shadow-lg">
          Creating new node
          <span className="block text-xs mt-1">Click on the canvas to place the node, or press Escape to cancel</span>
        </div>
      )}

      {/* Connection Tooltip */}
      {hoveredConnection && (
        <div
          className="absolute bg-gray-800 text-white px-2 py-1 rounded pointer-events-none"
          style={{ left: connectionTooltipPos.x, top: connectionTooltipPos.y }}
        >
          {getNodeName(hoveredConnection.fromId)} → {getNodeName(hoveredConnection.toId)}
        </div>
      )}

      {/* Endpoint Tooltip */}
      {hoveredEndpoint && (
        <div
          className="absolute px-3 py-2 rounded shadow-lg pointer-events-none flex items-center gap-1 border-2 border-gray-700 text-black font-semibold"
          style={{ 
            left: hoveredEndpoint.pos.x + 15, 
            top: hoveredEndpoint.pos.y - 35,
            backgroundColor: hoveredEndpoint.targetColor
          }}
        >
          {hoveredEndpoint.direction === 'right' ? (
            <>
              <span>→</span>
              <span>{getNodeName(hoveredEndpoint.targetNodeId)}</span>
            </>
          ) : (
            <>
              <span>←</span>
              <span>{getNodeName(hoveredEndpoint.targetNodeId)}</span>
            </>
          )}
        </div>
      )}
    </>
  );
}
