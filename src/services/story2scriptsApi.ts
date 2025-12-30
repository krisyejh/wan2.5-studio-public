import type {
  Story2ScriptsRequest,
  Story2ScriptsTaskStatus,
  Story2ScriptsResult,
  ErrorCallback,
} from '../types/agents';

/**
 * Create Story2Scripts async tasks for multiple files
 */
export async function createStory2ScriptsTasks(
  request: Story2ScriptsRequest,
  onProgress: (message: string) => void,
  onError: ErrorCallback
): Promise<string[]> {
  const { appId, files } = request;

  try {
    onProgress(`Uploading and processing ${files.length} file(s)...`);

    // Read all files
    const fileContents = await Promise.all(
      files.map(async (file) => {
        const text = await file.text();
        return {
          fileName: file.name,
          content: text,
        };
      })
    );

    // Create tasks for each file
    const taskIds: string[] = [];
    
    for (let i = 0; i < fileContents.length; i++) {
      const { fileName, content } = fileContents[i];
      onProgress(`Creating task ${i + 1}/${fileContents.length} for ${fileName}...`);

      const response = await fetch('/api/agents/story2scripts/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          appId,
          fileContent: content,
          fileName,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to create task for ${fileName}: ${errorText}`);
      }

      const data = await response.json();
      taskIds.push(data.taskId);
      onProgress(`Task created for ${fileName}: ${data.taskId}`);
    }

    return taskIds;
  } catch (error) {
    console.error('Task creation error:', error);
    onError(error instanceof Error ? error : new Error('Failed to create tasks'));
    throw error;
  }
}

/**
 * Poll a single task until completion
 */
export async function pollStory2ScriptsTask(
  taskId: string,
  appId: string,
  onProgress: (message: string) => void,
  onError: ErrorCallback,
  interval: number = 3000,
  timeout: number = 1200000 // 20 minutes
): Promise<Story2ScriptsResult> {
  const startTime = Date.now();

  while (true) {
    // Check timeout
    if (Date.now() - startTime > timeout) {
      throw new Error(`Task polling timeout after ${timeout / 1000}s`);
    }

    try {
      const response = await fetch(`/api/agents/story2scripts/status/${taskId}`, {
        headers: {
          'X-App-Id': appId,
        },
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to query task status: ${errorText}`);
      }

      const status: Story2ScriptsTaskStatus = await response.json();
      
      onProgress(`Task ${taskId}: ${status.status}`);

      // Check if completed
      if (status.status === 'completed') {
        if (status.output && status.output.length > 0 && 
            status.output[0].content && status.output[0].content.length > 0) {
          const rawText = status.output[0].content[0].text;
          
          // Try to parse as JSON
          let scripts;
          try {
            scripts = JSON.parse(rawText);
          } catch (e) {
            // If not JSON, return raw text as the scripts value
            // This will be displayed directly in the UI
            scripts = rawText;
          }

          return {
            taskId,
            scripts,
            rawText,
          };
        } else {
          throw new Error('Task completed but no output available');
        }
      }

      // Check if failed
      if (status.status === 'failed' || status.status === 'cancelled') {
        const errorMsg = status.error?.message || `Task ${status.status}`;
        throw new Error(errorMsg);
      }

      // Wait before next poll
      await new Promise((resolve) => setTimeout(resolve, interval));
    } catch (error) {
      console.error('Polling error:', error);
      onError(error instanceof Error ? error : new Error('Polling failed'));
      throw error;
    }
  }
}

/**
 * Poll multiple tasks concurrently with real-time result callbacks
 */
export async function pollAllStory2ScriptsTasks(
  taskIds: string[],
  appId: string,
  onProgress: (message: string) => void,
  onError: ErrorCallback,
  onTaskComplete?: (result: Story2ScriptsResult, index: number) => void
): Promise<Story2ScriptsResult[]> {
  const results: Story2ScriptsResult[] = new Array(taskIds.length);
  
  await Promise.all(
    taskIds.map(async (taskId, index) => {
      try {
        const result = await pollStory2ScriptsTask(
          taskId,
          appId,
          (msg) => onProgress(`[${index + 1}/${taskIds.length}] ${msg}`),
          onError
        );
        
        results[index] = result;
        
        // Call the callback immediately when this task completes
        if (onTaskComplete) {
          onTaskComplete(result, index);
        }
      } catch (error) {
        console.error(`Task ${index + 1} failed:`, error);
        // Store error as result
        results[index] = {
          taskId,
          scripts: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          rawText: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        };
      }
    })
  );

  return results;
}

/**
 * Copy text to clipboard
 */
export async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    // Fallback for older browsers
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  }
}

/**
 * Download scripts as JSON file
 */
export function downloadScripts(scripts: any, filename: string = 'scripts.json'): void {
  const blob = new Blob([JSON.stringify(scripts, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}
