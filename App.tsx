import React, { useState, useCallback } from 'react';
import { Grid } from './components/Grid';
import { Activity, Database, Clock, ChevronRight } from 'lucide-react';
import { HistoryEntry } from './types';
import { getColLabel } from './utils/common';

const App = () => {
  const [activeValue, setActiveValue] = useState<string | null>(null);
  const [selection, setSelection] = useState({ r: 0, c: 0 });
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  const handleCellUpdate = useCallback((row: number, col: number, oldVal: string, newVal: string) => {
    const entry: HistoryEntry = {
        id: Math.random().toString(36).substr(2, 9),
        row,
        col,
        oldValue: oldVal,
        newValue: newVal,
        timestamp: Date.now()
    };
    setHistory(prev => [entry, ...prev]);
  }, []);

  const jumpToHistory = (item: HistoryEntry) => {
    setSelection({ r: item.row, c: item.col });
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-gray-50 text-slate-800 font-sans">
      {/* Top Bar */}
      <header className="flex-none h-12 border-b border-gray-300 bg-white flex items-center px-4 justify-between shadow-sm z-10">
        <div className="flex items-center gap-3">
          <div className="p-1.5 bg-yellow-400 rounded-lg text-yellow-900">
            <Database size={18} />
          </div>
          <h1 className="font-bold text-lg tracking-tight text-slate-700">DuckSheet <span className="text-xs font-normal text-slate-400">Infinite</span></h1>
        </div>
        
        <div className="flex items-center gap-4">
            <div className="flex items-center gap-4 text-xs text-slate-500 hidden sm:flex">
                <span className="flex items-center gap-1">
                    <Activity size={14} className="text-green-500" />
                    DuckDB Wasm Active
                </span>
                <div className="h-4 w-[1px] bg-gray-300"></div>
                <span>1,000,000 Rows</span>
            </div>
            
            <button 
                onClick={() => setShowHistory(!showHistory)}
                className={`p-2 rounded-md transition-colors ${showHistory ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-100 text-slate-600'}`}
                title="Toggle Edit History"
            >
                <Clock size={20} />
            </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
          <div className="flex-1 flex flex-col min-w-0">
            {/* Formula Bar */}
            <div className="flex-none h-10 border-b border-gray-300 bg-gray-50 flex items-center px-2 gap-2">
                <div className="text-gray-400 font-serif italic text-sm px-2">fx</div>
                <div className="flex-1 h-7 bg-white border border-gray-300 rounded-sm shadow-inner flex items-center px-2 text-sm text-slate-700">
                    {activeValue !== null ? activeValue : <span className="text-gray-300 italic">Select a cell...</span>}
                </div>
            </div>

            {/* Main Grid Container */}
            <div className="flex-1 relative overflow-hidden">
                <Grid 
                    selection={selection}
                    onSelectionChange={setSelection}
                    onActiveValueChange={setActiveValue}
                    onCellUpdate={handleCellUpdate}
                />
            </div>
          </div>

          {/* History Sidebar */}
          {showHistory && (
              <div className="w-80 border-l border-gray-300 bg-white flex flex-col shadow-xl z-20 animate-in slide-in-from-right-10 duration-200">
                  <div className="flex-none h-10 border-b border-gray-100 flex items-center justify-between px-4 bg-gray-50">
                      <span className="font-semibold text-sm text-slate-700">Edit History</span>
                      <span className="text-xs text-gray-400">{history.length} changes</span>
                  </div>
                  <div className="flex-1 overflow-y-auto p-2 space-y-2">
                      {history.length === 0 ? (
                          <div className="text-center py-10 text-gray-400 text-sm italic">
                              No edits yet.
                          </div>
                      ) : (
                          history.map(item => (
                              <button 
                                key={item.id}
                                onClick={() => jumpToHistory(item)}
                                className="w-full text-left bg-white border border-gray-100 rounded-lg p-3 hover:border-blue-300 hover:shadow-sm transition-all group"
                              >
                                  <div className="flex justify-between items-start mb-1">
                                      <span className="font-mono font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded text-xs">
                                          {getColLabel(item.col)}{item.row + 1}
                                      </span>
                                      <span className="text-[10px] text-gray-400">
                                          {new Date(item.timestamp).toLocaleTimeString()}
                                      </span>
                                  </div>
                                  <div className="flex items-center gap-2 text-sm text-slate-600">
                                      <span className="line-through text-gray-400 opacity-60 truncate max-w-[40%]">
                                          {item.oldValue || <span className="italic text-[10px]">empty</span>}
                                      </span>
                                      <ChevronRight size={12} className="text-gray-300" />
                                      <span className="font-medium truncate max-w-[50%]">
                                          {item.newValue || <span className="italic text-[10px] text-gray-400">cleared</span>}
                                      </span>
                                  </div>
                              </button>
                          ))
                      )}
                  </div>
              </div>
          )}
      </div>

      {/* Footer */}
      <div className="flex-none h-6 bg-gray-100 border-t border-gray-300 flex items-center px-4 text-[10px] text-gray-500 justify-between z-20">
         <span>Ready</span>
         <span>Powered by React & DuckDB</span>
      </div>
    </div>
  );
};

export default App;