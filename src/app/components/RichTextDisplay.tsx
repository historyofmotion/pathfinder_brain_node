import React from 'react';

interface RichTextDisplayProps {
  text: string;
  boldRanges: Array<{ start: number; end: number }>;
  linkRanges: Array<{ start: number; end: number; url: string }>;
  fontSize: string;
  onTextClick?: () => void;
}

export function RichTextDisplay({
  text,
  boldRanges,
  linkRanges,
  fontSize,
  onTextClick,
}: RichTextDisplayProps) {
  if (!text) {
    return (
      <div
        className={`${fontSize} whitespace-pre-wrap cursor-text p-1 text-gray-400 italic`}
        style={{ maxHeight: '200px', overflow: 'auto' }}
        onClick={onTextClick}
      >
        Click to add text...
      </div>
    );
  }

  // Create an array of text segments with their formatting
  const segments: Array<{
    text: string;
    isBold: boolean;
    link?: string;
    start: number;
    end: number;
  }> = [];

  let currentIndex = 0;
  
  // Sort all ranges by start position
  const allRanges: Array<{ start: number; end: number; type: 'bold' | 'link'; url?: string }> = [
    ...boldRanges.map(r => ({ ...r, type: 'bold' as const })),
    ...linkRanges.map(r => ({ ...r, type: 'link' as const, url: r.url })),
  ].sort((a, b) => a.start - b.start);

  // Build segments
  for (let i = 0; i <= text.length; i++) {
    // Check if any range starts at this position
    const startingRanges = allRanges.filter(r => r.start === i);
    
    if (startingRanges.length > 0 || i === text.length) {
      // Add any plain text before this range
      if (currentIndex < i) {
        const plainText = text.substring(currentIndex, i);
        segments.push({
          text: plainText,
          isBold: false,
          start: currentIndex,
          end: i,
        });
      }
      
      // Add formatted ranges
      for (const range of startingRanges) {
        const rangeText = text.substring(range.start, range.end);
        const isBold = boldRanges.some(b => b.start === range.start && b.end === range.end);
        const link = linkRanges.find(l => l.start === range.start && l.end === range.end);
        
        segments.push({
          text: rangeText,
          isBold,
          link: link?.url,
          start: range.start,
          end: range.end,
        });
        
        currentIndex = range.end;
        i = range.end - 1; // Will be incremented by loop
        break; // Handle one range at a time
      }
    }
  }

  return (
    <div
      className={`${fontSize} whitespace-pre-wrap cursor-text p-1`}
      style={{ maxHeight: '200px', overflow: 'auto' }}
      onClick={onTextClick}
    >
      {segments.map((segment, index) => {
        let content = segment.text;
        let element: React.ReactNode = content;

        if (segment.isBold) {
          element = <strong key={index}>{content}</strong>;
        }

        if (segment.link) {
          element = (
            <a
              key={index}
              href={segment.link}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 underline hover:text-blue-800"
              onClick={(e) => {
                e.stopPropagation();
              }}
            >
              {segment.isBold ? <strong>{content}</strong> : content}
            </a>
          );
        }

        if (!segment.isBold && !segment.link) {
          return <span key={index}>{content}</span>;
        }

        return element;
      })}
    </div>
  );
}
