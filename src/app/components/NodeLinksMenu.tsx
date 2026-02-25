import React from 'react';
import { Link2, X, Plus, Trash2 } from 'lucide-react';
import type { BrainNode, BrainSheet } from '../types';

interface NodeLinksMenuProps {
  node: BrainNode;
  sheet: BrainSheet;
  onSelectNode: (nodeId: string) => void;
  onClose: () => void;
  onRemoveConnection: (fromId: string, toId: string) => void;
  onCreateConnection: () => void;
  onDeleteNode?: () => void;
}

export function NodeLinksMenu({ node, sheet, onSelectNode, onClose, onRemoveConnection, onCreateConnection, onDeleteNode }: NodeLinksMenuProps) {
  // Find all connected nodes (both directions)
  const connectedNodeIds = new Set<string>();
  
  // Add nodes that this node connects to
  node.connections.forEach(id => connectedNodeIds.add(id));
  
  // Add nodes that connect to this node
  sheet.nodes.forEach(otherNode => {
    if (otherNode.connections.includes(node.id)) {
      connectedNodeIds.add(otherNode.id);
    }
  });
  
  const connectedNodes = Array.from(connectedNodeIds)
    .map(id => sheet.nodes.find(n => n.id === id))
    .filter((n): n is BrainNode => n !== undefined);

  return (
    <div className="bg-transparent">
      <div className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold text-gray-600 border-b border-gray-200 mb-1">
        <Link2 className="w-3 h-3" />
        <span>Linked Nodes ({connectedNodes.length})</span>
      </div>
      <div className="max-h-[200px] overflow-y-auto">
        {connectedNodes.length === 0 ? (
          <div className="px-2 py-3 text-sm text-gray-400 italic text-center">
            No linked nodes yet
          </div>
        ) : (
          connectedNodes.map((connectedNode, index) => (
            <button
              key={connectedNode.id}
              onClick={() => {
                onSelectNode(connectedNode.id);
                onClose();
              }}
              className="w-full text-left px-2 py-1.5 hover:bg-gray-100 rounded flex items-center gap-2 group"
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <span className="text-xs text-gray-400 font-mono w-4 flex-shrink-0">
                  {index + 1}
                </span>
                <div
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: connectedNode.color }}
                />
                <span className="truncate text-sm font-normal">{connectedNode.header}</span>
              </div>
              <X
                className="w-3 h-3 text-gray-400 hover:text-gray-500"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveConnection(node.id, connectedNode.id);
                }}
              />
            </button>
          ))
        )}
      </div>
      <button
        className="w-full text-left px-2 py-1.5 hover:bg-gray-100 rounded flex items-center gap-2 group border-t border-gray-200 mt-1 pt-2"
        onClick={onCreateConnection}
      >
        <Plus className="w-3 h-3 text-blue-500" />
        <span className="truncate text-sm font-normal text-blue-600">Create New Connection</span>
      </button>
      {onDeleteNode && (
        <button
          className="w-full text-left px-2 py-1.5 hover:bg-gray-100 rounded flex items-center gap-2 group border-t border-gray-200 mt-1 pt-2"
          onClick={onDeleteNode}
        >
          <Trash2 className="w-3 h-3 text-red-500" />
          <span className="truncate text-sm font-normal text-red-600">Delete Node</span>
        </button>
      )}
    </div>
  );
}