import React, { memo, useState, useRef, useEffect } from 'react';
import { MoveDirection } from '../types';

interface CellProps {
  row: number;
  col: number;
  value: string;
  isSelected: boolean;
  isEditing: boolean;
  initialEditValue?: string;
  onClick: (row: number, col: number) => void;
  onDoubleClick: (row: number, col: number) => void;
  onChange: (row: number, col: number, value: string, moveDir: MoveDirection) => void;
  style: React.CSSProperties;
}

const Cell = memo(({ 
  row, 
  col, 
  value, 
  isSelected, 
  isEditing, 
  initialEditValue,
  onClick, 
  onDoubleClick, 
  onChange, 
  style 
}: CellProps) => {
  const [editValue, setEditValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const commitLockRef = useRef(false); // Prevents double-submit (Enter + Blur)

  // If edit mode starts, sync state
  useEffect(() => {
    if (isEditing) {
      setEditValue(initialEditValue !== undefined ? initialEditValue : value);
      commitLockRef.current = false; // Reset lock
    }
  }, [isEditing, initialEditValue, value]);

  // Focus input when editing starts
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditing]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Allow ArrowUp/Down to commit and move
    if (e.key === 'ArrowUp') {
        e.preventDefault();
        commitLockRef.current = true;
        onChange(row, col, editValue, 'UP');
    } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        commitLockRef.current = true;
        onChange(row, col, editValue, 'DOWN');
    } else if (e.key === 'Enter') {
        e.preventDefault();
        commitLockRef.current = true;
        onChange(row, col, editValue, 'DOWN'); // Standard Excel behavior: Enter moves down
    }
  };

  const handleBlur = () => {
    // Only commit if we haven't already committed via keyboard
    if (isEditing && !commitLockRef.current) {
      onChange(row, col, editValue, 'NONE');
    }
  };

  return (
    <div
      style={style}
      className={`absolute border-b border-r border-gray-200 text-sm px-1 flex items-center whitespace-nowrap overflow-hidden select-none
        ${isSelected ? 'ring-2 ring-blue-500 z-10 bg-blue-50' : 'bg-white'}`}
      onClick={() => onClick(row, col)}
      onDoubleClick={() => onDoubleClick(row, col)}
    >
      {isEditing ? (
        <input
          ref={inputRef}
          className="w-full h-full outline-none bg-white text-black px-0"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
        />
      ) : (
        <span className="pointer-events-none text-gray-700 w-full truncate">{value}</span>
      )}
    </div>
  );
}, (prev, next) => {
  return (
    prev.row === next.row &&
    prev.col === next.col &&
    prev.value === next.value &&
    prev.isSelected === next.isSelected &&
    prev.isEditing === next.isEditing &&
    prev.initialEditValue === next.initialEditValue &&
    prev.style.top === next.style.top &&
    prev.style.left === next.style.left
  );
});

export default Cell;