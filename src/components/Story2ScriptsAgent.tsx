import { useState, useRef, useEffect } from 'react';
import {
  createStory2ScriptsTasks,
  pollAllStory2ScriptsTasks,
  copyToClipboard,
  downloadScripts,
} from '../services/story2scriptsApi';
import type { Story2ScriptsResult } from '../types/agents';
import './Story2ScriptsAgent.css';

export function Story2ScriptsAgent() {
  const [appId, setAppId] = useState('c37af886cf7b417491d399e8639120c3');
  const [files, setFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<string[]>([]);
  const [results, setResults] = useState<Story2ScriptsResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-load default files from project
  useEffect(() => {
    loadDefaultFiles();
  }, []);

  const loadDefaultFiles = async () => {
    try {
      const defaultFiles = [
        '/agents/story2scripts/三生三世十里桃花_第1-5章.txt',
        '/agents/story2scripts/三生三世十里桃花_第6-10章.txt',
      ];

      const loadedFiles: File[] = [];
      
      for (const filePath of defaultFiles) {
        try {
          const response = await fetch(filePath);
          if (response.ok) {
            const blob = await response.blob();
            const fileName = filePath.split('/').pop() || 'file.txt';
            const file = new File([blob], fileName, { type: 'text/plain' });
            loadedFiles.push(file);
          }
        } catch (e) {
          console.warn(`Failed to load default file: ${filePath}`, e);
        }
      }

      setFiles(loadedFiles);
    } catch (error) {
      console.error('Failed to load default files:', error);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files).slice(0, 5); // Max 5 files
      setFiles(selectedFiles);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files) {
      const droppedFiles = Array.from(e.dataTransfer.files).slice(0, 5); // Max 5 files
      setFiles(droppedFiles);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAppIdFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    if (e.target.value === e.target.placeholder) {
      setAppId(e.target.placeholder);
    }
  };

  const handleLaunch = async () => {
    if (files.length === 0) {
      setError('Please upload at least one file');
      return;
    }

    if (!appId.trim()) {
      setError('Please enter Application ID');
      return;
    }

    setIsProcessing(true);
    setError(null);
    setProgress([]);
    setResults([]);

    try {
      // Create tasks
      const taskIds = await createStory2ScriptsTasks(
        { appId, files },
        (msg) => setProgress((prev) => [...prev, msg]),
        (err) => setError(err.message)
      );

      setProgress((prev) => [...prev, `Created ${taskIds.length} tasks. Polling for results...`]);

      // Initialize results array with placeholders
      const initialResults: Story2ScriptsResult[] = taskIds.map((taskId) => ({
        taskId,
        scripts: null as any,
        rawText: '',
      }));
      setResults(initialResults);

      // Poll for results with incremental updates
      await pollAllStory2ScriptsTasks(
        taskIds,
        appId,
        (msg) => setProgress((prev) => [...prev, msg]),
        (err) => setError(err.message),
        // Callback for each completed task
        (result, index) => {
          setResults((prev) => {
            const updated = [...prev];
            updated[index] = result;
            return updated;
          });
          setProgress((prev) => [
            ...prev,
            `✅ Task ${index + 1}/${taskIds.length} completed: ${files[index]?.name || `File ${index + 1}`}`,
          ]);
        }
      );

      setProgress((prev) => [...prev, '✅ All tasks completed successfully!']);
    } catch (error) {
      console.error('Processing error:', error);
      setError(error instanceof Error ? error.message : 'Failed to process files');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopyScripts = async (index: number) => {
    try {
      const result = results[index];
      const textToCopy = typeof result.scripts === 'string' 
        ? result.scripts 
        : JSON.stringify(result.scripts, null, 2);
      await copyToClipboard(textToCopy);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch (error) {
      console.error('Copy failed:', error);
      setError('Failed to copy to clipboard');
    }
  };

  const handleDownloadScripts = (index: number) => {
    const result = results[index];
    const fileName = files[index]?.name.replace(/\.(txt|md)$/, '_scripts.json') || `scripts_${index + 1}.json`;
    
    // If scripts is already a string, download as text; otherwise as JSON
    if (typeof result.scripts === 'string') {
      const blob = new Blob([result.scripts], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName.replace('.json', '.txt');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } else {
      downloadScripts(result.scripts, fileName);
    }
  };

  return (
    <div className="story2scripts-agent">
      <div className="agent-header">
        <h2>✍️ Story2Scripts Writer</h2>
        <p>Convert novel chapters into screenplay format using AI workflow</p>
      </div>

      <div className="agent-form">
        {/* Application ID */}
        <div className="form-group">
          <label htmlFor="appId">Application ID</label>
          <input
            id="appId"
            type="text"
            value={appId}
            onChange={(e) => setAppId(e.target.value)}
            onFocus={handleAppIdFocus}
            placeholder="c37af886cf7b417491d399e8639120c3"
            disabled={isProcessing}
            className="app-id-input"
          />
        </div>

        {/* File Upload */}
        <div className="form-group">
          <label>Upload Novel Chapters (Max 5 files, .txt or .md)</label>
          <div
            className="file-upload-area"
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".txt,.md"
              onChange={handleFileChange}
              style={{ display: 'none' }}
              disabled={isProcessing}
            />
            {files.length === 0 ? (
              <div className="upload-placeholder">
                <span className="upload-icon">📄</span>
                <p>Drag & drop files here or click to browse</p>
                <small>Supports .txt and .md files</small>
              </div>
            ) : (
              <div className="file-list">
                {files.map((file, index) => (
                  <div key={index} className="file-item">
                    <span className="file-name">{file.name}</span>
                    <span className="file-size">
                      {(file.size / 1024).toFixed(1)} KB
                    </span>
                    {!isProcessing && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFile(index);
                        }}
                        className="remove-file-btn"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Launch Button */}
        <button
          onClick={handleLaunch}
          disabled={isProcessing || files.length === 0}
          className="launch-btn"
        >
          {isProcessing ? '🔄 Processing...' : '🚀 Launch Agent'}
        </button>

        {/* Error Display */}
        {error && (
          <div className="error-message">
            <span className="error-icon">⚠️</span>
            {error}
          </div>
        )}

        {/* Progress Display */}
        {progress.length > 0 && (
          <div className="progress-section">
            <h3>Progress</h3>
            <div className="progress-log">
              {progress.map((msg, index) => (
                <div key={index} className="progress-message">
                  {msg}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Results Display */}
        {results.length > 0 && (
          <div className="results-section">
            <h3>Generated Scripts</h3>
            {results.map((result, index) => {
              // Only show completed results (skip placeholders)
              if (!result.scripts) return null;
              
              return (
                <div key={index} className="result-item">
                  <div className="result-header">
                    <h4>
                      {files[index]?.name || `File ${index + 1}`}
                    </h4>
                    <div className="result-meta">
                      <span className="task-id">Task ID: {result.taskId}</span>
                    </div>
                  </div>

                  <div className="result-content">
                    <pre>
                      {typeof result.scripts === 'string' 
                        ? result.scripts 
                        : JSON.stringify(result.scripts, null, 2)
                      }
                    </pre>
                  </div>

                  <div className="result-actions">
                    <button
                      onClick={() => handleCopyScripts(index)}
                      className="copy-btn"
                    >
                      {copiedIndex === index ? '✅ Copied!' : '📋 Copy Scripts'}
                    </button>
                    <button
                      onClick={() => handleDownloadScripts(index)}
                      className="download-btn"
                    >
                      💾 Download JSON
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
