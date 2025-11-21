import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { duckDbService } from '../services/duckdb';
import { CellData, CELL_HEIGHT, CELL_WIDTH, MAX_COLS, MAX_ROWS, HEADER_HEIGHT, ROW_HEADER_WIDTH, MoveDirection } from '../types';
import { getColLabel, isPrintableChar } from '../utils/common';
import Cell from './Cell';

interface Selection {
  r: number;
  c: number;
}

interface GridProps {
  selection: Selection;
  onSelectionChange: (sel: Selection) => void;
  onActiveValueChange: (val: string | null) => void;
  onCellUpdate: (row: number, col: number, oldVal: string, newVal: string) => void;
}

interface EditingState {
  r: number;
  c: number;
  initialValue?: string; // If set, overrides the cell's current value (for type-over)
}

export const Grid: React.FC<GridProps> = ({ selection, onSelectionChange, onActiveValueChange, onCellUpdate }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Scroll State
  const [scrollTop, setScrollTop] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [viewportW, setViewportW] = useState(0);
  const [viewportH, setViewportH] = useState(0);

  // Data State
  const [cells, setCells] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Interaction State
  const [editing, setEditing] = useState<EditingState | null>(null);

  // Initialization
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      setError(null);
      try {
        await duckDbService.init();
        await duckDbService.debugSeedData();
      } catch (err: any) {
        console.error("DuckDB Init Error:", err);
        setError(err.message || "Failed to initialize DuckDB");
      } finally {
        setLoading(false);
        // We don't call refreshViewport() here directly to avoid closure staleness.
        // The useEffect below watching [loading] will trigger the fetch.
      }
    };
    init();
    
    const handleResize = () => {
        if (containerRef.current) {
            setViewportW(containerRef.current.clientWidth);
            setViewportH(containerRef.current.clientHeight);
        }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);


  // Calculate visible range
  const { rowStart, rowEnd, colStart, colEnd } = useMemo(() => {
    const rStart = Math.floor(scrollTop / CELL_HEIGHT);
    const rEnd = Math.min(MAX_ROWS, rStart + Math.ceil(viewportH / CELL_HEIGHT) + 5); // Buffer
    const cStart = Math.floor(scrollLeft / CELL_WIDTH);
    const cEnd = Math.min(MAX_COLS, cStart + Math.ceil(viewportW / CELL_WIDTH) + 3); // Buffer
    return { rowStart: rStart, rowEnd: rEnd, colStart: cStart, colEnd: cEnd };
  }, [scrollTop, scrollLeft, viewportH, viewportW]);

  // Fetch data when range changes or when loading finishes
  const refreshViewport = useCallback(async () => {
    // If viewport hasn't been measured yet, or if we have an error, skip.
    // Note: We ALLOW fetching even if loading is true, but usually it returns empty.
    // The critical part is re-fetching once loading becomes false.
    if (viewportH === 0 || error) return;

    const data = await duckDbService.getCells(rowStart, rowEnd, colStart, colEnd);
    
    setCells(prev => {
      const next = new Map(prev);
      data.forEach(c => {
        next.set(`${c.row},${c.col}`, c.value);
      });
      return next;
    });
  }, [rowStart, rowEnd, colStart, colEnd, viewportH, error]);

  // Trigger refresh when viewport changes OR when loading finishes
  useEffect(() => {
    if (!loading) {
        refreshViewport();
    }
  }, [refreshViewport, loading]);

  // --- SELECTION EFFECTS ---

  // 1. Update active value (Formula Bar) when selection or data changes
  useEffect(() => {
    const key = `${selection.r},${selection.c}`;
    onActiveValueChange(cells.get(key) || '');
  }, [selection, cells, onActiveValueChange]);

  // 2. Scroll Selection into View (Only runs when selection position actually changes)
  useEffect(() => {
    if (!containerRef.current) return;
    
    const container = containerRef.current;
    const { clientHeight, clientWidth, scrollTop, scrollLeft } = container;
    
    const top = selection.r * CELL_HEIGHT;
    const bottom = top + CELL_HEIGHT;
    const left = selection.c * CELL_WIDTH;
    const right = left + CELL_WIDTH;

    // Check vertical visibility
    if (top < scrollTop) {
        container.scrollTop = top;
    } else if (bottom > scrollTop + clientHeight) {
        container.scrollTop = bottom - clientHeight;
    }

    // Check horizontal visibility
    if (left < scrollLeft) {
        container.scrollLeft = left;
    } else if (right > scrollLeft + clientWidth) {
        container.scrollLeft = right - clientWidth;
    }
  }, [selection]); 


  // Keyboard Navigation & Editing
  const handleKeyDown = (e: React.KeyboardEvent) => {
      // If editing, we let the Input handle most keys, but we catch Escape here if it bubbles
      if (editing) {
          if (e.key === 'Escape') {
             setEditing(null);
             containerRef.current?.focus({ preventScroll: true });
          }
          return; 
      }

      // Prevent default browser scrolling for arrows
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
         e.preventDefault();
      }

      switch (e.key) {
        case 'ArrowUp':
          onSelectionChange({ ...selection, r: Math.max(0, selection.r - 1) });
          break;
        case 'ArrowDown':
          onSelectionChange({ ...selection, r: Math.min(MAX_ROWS - 1, selection.r + 1) });
          break;
        case 'ArrowLeft':
          onSelectionChange({ ...selection, c: Math.max(0, selection.c - 1) });
          break;
        case 'ArrowRight':
        case 'Tab':
          if (e.key === 'Tab') e.preventDefault();
          onSelectionChange({ ...selection, c: Math.min(MAX_COLS - 1, selection.c + 1) });
          break;
        case 'Enter':
          e.preventDefault();
          setEditing({ r: selection.r, c: selection.c });
          break;
        case 'Delete':
        case 'Backspace':
          handleCellChange(selection.r, selection.c, '', 'NONE');
          break;
        default:
          // Type to overwrite
          if (!e.ctrlKey && !e.altKey && !e.metaKey && isPrintableChar(e.key)) {
            setEditing({ r: selection.r, c: selection.c, initialValue: e.key });
          }
          break;
      }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
    setScrollLeft(e.currentTarget.scrollLeft);
  };

  // Handle Click Selection
  const handleCellClick = useCallback((row: number, col: number) => {
    if (editing) {
        setEditing(null);
    }
    onSelectionChange({ r: row, c: col });
    // Ensure grid container keeps focus so keyboard navigation works immediately
    containerRef.current?.focus({ preventScroll: true });
  }, [editing, onSelectionChange]);

  const handleCellDoubleClick = useCallback((row: number, col: number) => {
    onSelectionChange({ r: row, c: col });
    setEditing({ r: row, c: col });
  }, [onSelectionChange]);

  const handleCellChange = useCallback(async (row: number, col: number, val: string, moveDir: MoveDirection) => {
    setEditing(null);
    containerRef.current?.focus({ preventScroll: true });

    // 1. Calculate Move
    let nextSel = { ...selection };
    if (moveDir === 'UP') nextSel.r = Math.max(0, selection.r - 1);
    if (moveDir === 'DOWN') nextSel.r = Math.min(MAX_ROWS - 1, selection.r + 1);
    
    // Only update selection if it changed
    if (nextSel.r !== selection.r || nextSel.c !== selection.c) {
        onSelectionChange(nextSel);
    }

    // 2. Check change
    const key = `${row},${col}`;
    const oldVal = cells.get(key) || '';
    
    if (oldVal === val) return; // No change

    // 3. Update Local State
    setCells(prev => {
      const next = new Map(prev);
      if (val === '') next.delete(key);
      else next.set(key, val);
      return next;
    });
    
    // 4. Notify Parent (History)
    onCellUpdate(row, col, oldVal, val);

    // 5. Update Active Value if we are still on that cell (unlikely if moveDir is set, but possible)
    if (nextSel.r === row && nextSel.c === col) {
        onActiveValueChange(val);
    }

    // 6. Persist to DB
    if (val === '') {
        await duckDbService.deleteCell(row, col);
    } else {
        let dbVal = val;
        if (val.startsWith('=')) {
            const expr = val.substring(1);
            try {
                const computed = await duckDbService.evaluateFormula(expr);
                dbVal = computed;
            } catch (e) { /* ignore */ }
            
            // If computed, show result in grid immediately
            setCells(prev => {
                const next = new Map(prev);
                next.set(key, dbVal);
                return next;
            });
        }
        await duckDbService.setCell(row, col, dbVal);
    }
  }, [selection, cells, onSelectionChange, onActiveValueChange, onCellUpdate]);


  // Rendering Logic
  const renderCells = () => {
    const items = [];
    for (let r = rowStart; r < rowEnd; r++) {
      for (let c = colStart; c < colEnd; c++) {
        const key = `${r},${c}`;
        const val = cells.get(key) || '';
        const isSelected = selection.r === r && selection.c === c;
        const isEditingCell = editing?.r === r && editing?.c === c;
        
        items.push(
          <Cell
            key={key}
            row={r}
            col={c}
            value={val}
            isSelected={isSelected}
            isEditing={isEditingCell}
            initialEditValue={isEditingCell ? editing.initialValue : undefined}
            onClick={handleCellClick}
            onDoubleClick={handleCellDoubleClick}
            onChange={handleCellChange}
            style={{
              top: r * CELL_HEIGHT,
              left: c * CELL_WIDTH,
              width: CELL_WIDTH,
              height: CELL_HEIGHT,
            }}
          />
        );
      }
    }
    return items;
  };

  const renderColHeaders = () => {
    const headers = [];
    for (let c = colStart; c < colEnd; c++) {
        const isSelected = selection.c === c;
        headers.push(
            <div 
                key={`h-col-${c}`}
                className={`absolute border-r border-b border-gray-300 flex items-center justify-center text-xs font-semibold ${isSelected ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}
                style={{
                    left: c * CELL_WIDTH,
                    width: CELL_WIDTH,
                    height: HEADER_HEIGHT,
                    top: 0
                }}
            >
                {getColLabel(c)}
            </div>
        )
    }
    return headers;
  };

  const renderRowHeaders = () => {
    const headers = [];
    for (let r = rowStart; r < rowEnd; r++) {
        const isSelected = selection.r === r;
        headers.push(
            <div 
                key={`h-row-${r}`}
                className={`absolute border-b border-r border-gray-300 flex items-center justify-center text-xs font-semibold ${isSelected ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}
                style={{
                    top: r * CELL_HEIGHT,
                    height: CELL_HEIGHT,
                    width: ROW_HEADER_WIDTH,
                    left: 0
                }}
            >
                {r + 1}
            </div>
        )
    }
    return headers;
  };

  return (
    <div className="flex flex-col h-full w-full relative">
      {/* Corner Header */}
      <div 
        className="absolute top-0 left-0 z-30 bg-gray-200 border-r border-b border-gray-300"
        style={{ width: ROW_HEADER_WIDTH, height: HEADER_HEIGHT }}
      />

      {/* Column Headers Sticky Container */}
      <div className="absolute top-0 left-0 right-0 z-20 overflow-hidden bg-gray-100" 
           style={{ height: HEADER_HEIGHT, left: ROW_HEADER_WIDTH }}>
        <div 
            className="relative h-full"
            style={{ transform: `translateX(-${scrollLeft}px)` }}
        >
            {renderColHeaders()}
        </div>
      </div>

      {/* Row Headers Sticky Container */}
      <div className="absolute top-0 bottom-0 left-0 z-20 overflow-hidden bg-gray-100"
           style={{ width: ROW_HEADER_WIDTH, top: HEADER_HEIGHT }}>
        <div 
            className="relative w-full"
            style={{ transform: `translateY(-${scrollTop}px)` }}
        >
            {renderRowHeaders()}
        </div>
      </div>

      {/* Main Grid Area */}
      <div 
        ref={containerRef}
        className="absolute inset-0 overflow-auto outline-none"
        onScroll={handleScroll}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        style={{ top: HEADER_HEIGHT, left: ROW_HEADER_WIDTH }}
      >
        {loading && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/50 pointer-events-none">
                <div className="bg-white p-4 rounded-lg shadow-lg border border-gray-200 flex flex-col items-center gap-2">
                    <div className="animate-spin h-6 w-6 border-2 border-blue-500 border-t-transparent rounded-full"></div>
                    <div className="text-sm font-semibold text-slate-600">Initializing DuckDB Wasm...</div>
                </div>
            </div>
        )}

        {error && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-red-50/90">
                <div className="bg-white p-6 rounded-lg shadow-lg border border-red-200 max-w-md">
                    <h3 className="text-red-600 font-bold text-lg mb-2">Initialization Error</h3>
                    <p className="text-slate-700 mb-4">{error}</p>
                    <button 
                        onClick={() => window.location.reload()}
                        className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors text-sm"
                    >
                        Reload Page
                    </button>
                </div>
            </div>
        )}
        
        {/* The Scrollable Phantom Container */}
        <div 
            style={{ 
                width: MAX_COLS * CELL_WIDTH, 
                height: MAX_ROWS * CELL_HEIGHT,
                position: 'relative'
            }}
        >
            {!error && renderCells()}
        </div>
      </div>
    </div>
  );
};