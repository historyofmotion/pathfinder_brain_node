export interface BrainNode {
  id: string;
  x: number;
  y: number;
  header: string;
  color: string;
  text: string;
  textSize: "small" | "medium" | "large";
  boldRanges: Array<{ start: number; end: number }>;
  linkRanges: Array<{
    start: number;
    end: number;
    url: string;
  }>;
  imageId?: string;  // Reference to image stored separately
  connections: string[]; // IDs of connected nodes
}

export interface BrainSheet {
  id: string;
  name: string;
  nodes: BrainNode[];
  zoom: number;
  panX: number;
  panY: number;
  createdAt: string;
  updatedAt: string;
}

export const PASTEL_COLORS = [
  "#FFB3BA", // pastel red
  "#FFDFBA", // pastel orange
  "#FFFFBA", // pastel yellow
  "#BAFFC9", // pastel green
  "#BAE1FF", // pastel blue
  "#D4BAFF", // pastel purple
  "#FFB3E6", // pastel pink
  "#C9E4DE", // pastel mint
  "#FFD6A5", // pastel peach
  "#CAFFBF", // pastel lime
];
// testingthebrain@historyofmotion.com