export interface CellData {
  row: number;
  col: number;
  value: string;
}

export interface Viewport {
  rowStart: number;
  rowEnd: number;
  colStart: number;
  colEnd: number;
}

export interface GridDimensions {
  width: number;
  height: number;
}

export interface HistoryEntry {
  id: string;
  row: number;
  col: number;
  oldValue: string;
  newValue: string;
  timestamp: number;
}

export type MoveDirection = 'UP' | 'DOWN' | 'NONE';

// Constants for grid geometry
export const CELL_WIDTH = 100;
export const CELL_HEIGHT = 24;
export const HEADER_HEIGHT = 24;
export const ROW_HEADER_WIDTH = 50;

// Limits for the "infinite" scroll (browser DOM limits)
export const MAX_ROWS = 1000000; // 1 Million rows
export const MAX_COLS = 10000;   // 10k columns