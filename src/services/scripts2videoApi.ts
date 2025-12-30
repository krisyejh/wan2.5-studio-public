import type {
  Script2CharacterOutput,
  Script2ShotsInput,
  Shot2VideoInput,
  BackgroundInfo,
  CharacterWithPic,
  ProgressCallback,
  ErrorCallback,
  WorkflowMessage,
} from '../types/agents';

/**
 * Parse SSE stream data from Bailian workflow
 */
function parseSSELine(line: string): { event?: string; data?: string } | null {
  if (line.startsWith('event:')) {
    return { event: line.substring(6).trim() };
  }
  if (line.startsWith('data:')) {
    return { data: line.substring(5).trim() };
  }
  return null;
}

/**
 * Stage 1: Call Script2Character workflow to generate characters and backgrounds
 */
export async function callScript2Character(
  appId: string,
  filmScript: string,
  onProgress: ProgressCallback,
  onError: ErrorCallback
): Promise<Script2CharacterOutput> {
  try {
    onProgress('Starting Script2Character workflow...');

    const response = await fetch('/api/agents/scripts2video/script2character', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        appId,
        filmScript,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Script2Character API error: ${errorText}`);
    }

    // Parse SSE stream
    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('No response body');
    }

    const decoder = new TextDecoder();
    let buffer = '';
    
    const output: Script2CharacterOutput = {
      storySummary: '',
      storyScripts: [],
      backgroundInfoPics: [],
      characterWithPics: [],
    };

    let eventCount = 0;
    let nodeMessages = 0;
    
    // Accumulate content for nodes that stream in chunks
    const nodeContentAccumulator: Record<string, string> = {};

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim() || line.startsWith(':')) continue;

        const parsed = parseSSELine(line);
        if (!parsed?.data) continue;

        try {
          eventCount++;
          const data = JSON.parse(parsed.data);
          
          // Log first few events for debugging
          if (eventCount <= 5) {
            console.log(`[Script2Character] Event ${eventCount}:`, JSON.stringify(data).substring(0, 200));
          }
          
          // Check for workflow message
          if (data.output?.workflow_message) {
            const workflowMsg: WorkflowMessage = data.output.workflow_message;
            const nodeName = workflowMsg.node_name;
            const content = workflowMsg.message.content;
            const isCompleted = workflowMsg.node_is_completed;
            
            nodeMessages++;
            console.log(`[Script2Character] Node: ${nodeName}, Completed: ${isCompleted}, Content length: ${content.length}`);

            onProgress(`Processing node: ${nodeName}`);

            // Accumulate content for streaming nodes
            if (!nodeContentAccumulator[nodeName]) {
              nodeContentAccumulator[nodeName] = '';
            }
            nodeContentAccumulator[nodeName] += content;

            // Process data when node is completed
            if (isCompleted) {
              const fullContent = nodeContentAccumulator[nodeName];
              console.log(`[Script2Character] Node ${nodeName} completed, total content length: ${fullContent.length}`);

              // Extract data based on node name
              if (nodeName === '剧本数组输出') {
                try {
                  const scripts = JSON.parse(fullContent);
                  output.storyScripts = Array.isArray(scripts) ? scripts : [fullContent];
                  console.log(`[Script2Character] ✅ Extracted ${output.storyScripts.length} scripts`);
                  onProgress(`Extracted ${output.storyScripts.length} script entries`);
                } catch (e) {
                  console.error('[Script2Character] Failed to parse scripts:', e);
                  output.storyScripts = [fullContent];
                }
              } else if (nodeName === '故事梗概输出') {
                output.storySummary = fullContent;
                console.log(`[Script2Character] ✅ Extracted story summary (${fullContent.length} chars)`);
                onProgress('Extracted story summary');
              } else if (nodeName === '背景图输出') {
                try {
                  const backgrounds = JSON.parse(fullContent);
                  output.backgroundInfoPics = Array.isArray(backgrounds) ? backgrounds : [backgrounds];
                  console.log(`[Script2Character] ✅ Extracted ${output.backgroundInfoPics.length} backgrounds`);
                  onProgress(`Extracted ${output.backgroundInfoPics.length} background images`);
                } catch (e) {
                  console.error('[Script2Character] Failed to parse background images:', e);
                  console.error('[Script2Character] Background content:', fullContent.substring(0, 500));
                }
              } else if (nodeName === '角色图输出') {
                try {
                  const characters = JSON.parse(fullContent);
                  output.characterWithPics = Array.isArray(characters) ? characters : [characters];
                  console.log(`[Script2Character] ✅ Extracted ${output.characterWithPics.length} characters`);
                  console.log('[Script2Character] Character data sample:', output.characterWithPics[0]);
                  onProgress(`Extracted ${output.characterWithPics.length} character images`);
                } catch (e) {
                  console.error('[Script2Character] Failed to parse character images:', e);
                  console.error('[Script2Character] Character content:', fullContent.substring(0, 500));
                }
              }

              // Clear accumulator for this node
              delete nodeContentAccumulator[nodeName];
            }
          }
        } catch (e) {
          // Ignore parse errors for non-JSON lines
          if (eventCount <= 5) {
            console.warn(`[Script2Character] Failed to parse event ${eventCount}:`, e);
          }
        }
      }
    }

    console.log(`[Script2Character] Stream complete. Total events: ${eventCount}, Node messages: ${nodeMessages}`);
    console.log(`[Script2Character] Output summary:`, {
      storySummary: output.storySummary.length + ' chars',
      storyScripts: output.storyScripts.length + ' items',
      backgrounds: output.backgroundInfoPics.length + ' items',
      characters: output.characterWithPics.length + ' items',
    });

    // Validate that we got the required data
    if (!output.storySummary && output.storyScripts.length === 0 && 
        output.backgroundInfoPics.length === 0 && output.characterWithPics.length === 0) {
      console.error('[Script2Character] ⚠️ No data extracted from workflow!');
      onProgress('⚠️ Warning: No data received from workflow');
    }

    onProgress('Script2Character workflow completed');
    return output;
  } catch (error) {
    console.error('Script2Character error:', error);
    onError(error instanceof Error ? error : new Error('Script2Character failed'));
    throw error;
  }
}

/**
 * Stage 2: Call Script2Shots workflow to generate storyboard images
 */
export async function callScript2Shots(
  input: Script2ShotsInput,
  onProgress: ProgressCallback,
  onError: ErrorCallback
): Promise<string[]> {
  try {
    onProgress('Starting Script2Shots workflow...');

    const response = await fetch('/api/agents/scripts2video/script2shots', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Script2Shots API error: ${errorText}`);
    }

    // Parse SSE stream
    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('No response body');
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let shotImages: string[] = [];
    
    // Accumulate content for nodes that stream in chunks
    const nodeContentAccumulator: Record<string, string> = {};
    let eventCount = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim() || line.startsWith(':')) continue;

        const parsed = parseSSELine(line);
        if (!parsed?.data) continue;

        try {
          eventCount++;
          const data = JSON.parse(parsed.data);
          
          if (data.output?.workflow_message) {
            const workflowMsg: WorkflowMessage = data.output.workflow_message;
            const nodeName = workflowMsg.node_name;
            const content = workflowMsg.message.content;
            const isCompleted = workflowMsg.node_is_completed;

            onProgress(`Processing node: ${nodeName}`);
            
            // Accumulate content for streaming nodes
            if (!nodeContentAccumulator[nodeName]) {
              nodeContentAccumulator[nodeName] = '';
            }
            nodeContentAccumulator[nodeName] += content;

            // Process data when node is completed
            if (nodeName === '分镜图输出' && isCompleted) {
              const fullContent = nodeContentAccumulator[nodeName];
              console.log('[Script2Shots] 分镜图输出 node completed, total content length:', fullContent.length);
              console.log('[Script2Shots] 分镜图输出 node content:', fullContent.substring(0, 500));
              try {
                const images = JSON.parse(fullContent);
                console.log('[Script2Shots] Parsed images:', images);
                shotImages = Array.isArray(images) ? images : [fullContent];
                console.log(`[Script2Shots] ✅ Extracted ${shotImages.length} storyboard images`);
                onProgress(`Extracted ${shotImages.length} storyboard images`);
              } catch (parseError) {
                console.error('[Script2Shots] Failed to parse images:', parseError);
                console.error('[Script2Shots] Content was:', fullContent);
                shotImages = [fullContent];
              }
              
              // Clear accumulator for this node
              delete nodeContentAccumulator[nodeName];
            }
          }
        } catch (e) {
          // Ignore parse errors for non-JSON lines
        }
      }
    }

    console.log(`[Script2Shots] Stream complete. Total events: ${eventCount}`);
    console.log(`[Script2Shots] Output summary: ${shotImages.length} images`);
    onProgress('Script2Shots workflow completed');
    console.log('[Script2Shots] Returning shotImages:', shotImages);
    console.log('[Script2Shots] shotImages length:', shotImages.length);
    return shotImages;
  } catch (error) {
    console.error('Script2Shots error:', error);
    onError(error instanceof Error ? error : new Error('Script2Shots failed'));
    throw error;
  }
}

/**
 * Stage 3: Call Shot2Video workflow to generate video task IDs
 */
export async function callShot2Video(
  input: Shot2VideoInput,
  onProgress: ProgressCallback,
  onError: ErrorCallback
): Promise<string[]> {
  try {
    onProgress('Starting Shot2Video workflow...');

    const response = await fetch('/api/agents/scripts2video/shot2video', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Shot2Video API error: ${errorText}`);
    }

    // Parse SSE stream
    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('No response body');
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let taskIds: string[] = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim() || line.startsWith(':')) continue;

        const parsed = parseSSELine(line);
        if (!parsed?.data) continue;

        try {
          const data = JSON.parse(parsed.data);
          
          if (data.output?.workflow_message) {
            const workflowMsg: WorkflowMessage = data.output.workflow_message;
            const nodeName = workflowMsg.node_name;
            const content = workflowMsg.message.content;

            console.log(`[Shot2Video] Node received: "${nodeName}", is_completed: ${workflowMsg.node_is_completed}`);
            onProgress(`Processing node: ${nodeName}`);

            if (nodeName === 'Video人物taskid输出' && workflowMsg.node_is_completed) {
              console.log(`[Shot2Video] 🎯 Found Video人物taskid输出 node! Content:`, content);
              try {
                const ids = JSON.parse(content);
                taskIds = Array.isArray(ids) ? ids : [content];
                console.log('[Shot2Video] ✅ Extracted task IDs:', taskIds);
                onProgress(`Extracted ${taskIds.length} video task IDs`);
              } catch (parseError) {
                // Content is not JSON, treat as single task ID
                taskIds = [content];
                console.log('[Shot2Video] ✅ Extracted single task ID (non-JSON):', content);
              }
            }
          }
        } catch (e) {
          // Ignore parse errors
        }
      }
    }

    onProgress('Shot2Video workflow completed');
    console.log('[Shot2Video] Final task IDs:', taskIds);
    
    // Validate task IDs were extracted
    if (taskIds.length === 0) {
      const errorMsg = 'No video task IDs were extracted from Shot2Video workflow. The "Video人物taskid输出" node may not have completed or returned empty content.';
      console.error(`[Shot2Video] ❌ ${errorMsg}`);
      throw new Error(errorMsg);
    }
    
    // Validate all task IDs are non-empty strings
    const invalidIds = taskIds.filter(id => !id || typeof id !== 'string' || id.trim() === '');
    if (invalidIds.length > 0) {
      const errorMsg = `Invalid task IDs found: ${invalidIds.length} of ${taskIds.length} IDs are empty or invalid`;
      console.error(`[Shot2Video] ❌ ${errorMsg}`, taskIds);
      throw new Error(errorMsg);
    }
    
    console.log(`[Shot2Video] ✅ Successfully extracted ${taskIds.length} valid task IDs`);
    return taskIds;
  } catch (error) {
    console.error('Shot2Video error:', error);
    onError(error instanceof Error ? error : new Error('Shot2Video failed'));
    throw error;
  }
}

/**
 * Poll video generation task status
 */
export async function pollVideoTask(
  taskId: string,
  onProgress: ProgressCallback,
  interval: number = 10000,
  timeout: number = 900000 // 15 minutes
): Promise<string> {
  // Validate task ID is not empty
  if (!taskId || taskId.trim() === '') {
    const error = new Error('Invalid task ID: taskId is empty or undefined');
    console.error('[pollVideoTask] ❌', error.message);
    throw error;
  }
  
  // Check if this is an invalid task ID
  if (taskId.startsWith('NoTask_id:')) {
    const errorMsg = taskId.substring(10);
    throw new Error(errorMsg);
  }

  console.log(`[pollVideoTask] Starting to poll task: ${taskId}`);
  const startTime = Date.now();
  let consecutiveErrors = 0;
  const MAX_CONSECUTIVE_ERRORS = 5; // Stop after 5 consecutive network errors

  while (true) {
    if (Date.now() - startTime > timeout) {
      throw new Error('Video generation timeout');
    }

    try {
      const url = `/api/v1/tasks/${taskId}`;
      console.log(`[pollVideoTask] Fetching: ${url}`);
      const response = await fetch(url);
      
      console.log(`[pollVideoTask] Response status: ${response.status}`);
      
      // Reset error counter on successful connection
      consecutiveErrors = 0;
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[pollVideoTask] Error response:`, errorText);
        
        // Parse error response to check for specific error codes
        try {
          const errorData = JSON.parse(errorText);
          
          // DNS or connection errors from backend
          if (errorData.code === 'DNS_ERROR' || errorData.code === 'CONNECTION_TIMEOUT' || errorData.code === 'GATEWAY_TIMEOUT') {
            consecutiveErrors++;
            if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
              throw new Error(`Network connectivity issue: ${errorData.message}. Failed after ${MAX_CONSECUTIVE_ERRORS} attempts.`);
            }
            console.warn(`[pollVideoTask] Network error (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS}): ${errorData.message}`);
            await new Promise((resolve) => setTimeout(resolve, interval));
            continue; // Retry
          }
        } catch (parseError) {
          // Not JSON, use status text
        }
        
        throw new Error(`Failed to query task: ${response.statusText}`);
      }

      const data = await response.json();
      const taskStatus = data.output?.task_status;
      
      console.log(`[pollVideoTask] Task status:`, taskStatus, 'Full data:', data);
      onProgress(`Task ${taskId}: ${taskStatus || 'processing'}`);

      if (taskStatus === 'SUCCEEDED') {
        // Log the full output structure for debugging
        console.log(`[pollVideoTask] Full output:`, JSON.stringify(data.output, null, 2));
        
        // Try multiple possible paths for video URL
        let videoUrl = data.output?.video_url;  // Path 1: output.video_url (CORRECT for DashScope video API)
        
        if (!videoUrl && data.output?.results?.[0]?.url) {
          videoUrl = data.output.results[0].url;  // Path 2: output.results[0].url
          console.log(`[pollVideoTask] Found video URL at output.results[0].url`);
        }
        
        if (!videoUrl && data.output?.result?.url) {
          videoUrl = data.output.result.url;  // Path 3: output.result.url
          console.log(`[pollVideoTask] Found video URL at output.result.url`);
        }
        
        if (!videoUrl && data.output?.results?.[0]?.video_url) {
          videoUrl = data.output.results[0].video_url;  // Path 4: output.results[0].video_url
          console.log(`[pollVideoTask] Found video URL at output.results[0].video_url`);
        }
        
        if (!videoUrl) {
          console.error(`[pollVideoTask] ❌ Could not find video URL in response. Full data:`, data);
          console.error(`[pollVideoTask] Output structure:`, Object.keys(data.output || {}));
          if (data.output?.results) {
            console.error(`[pollVideoTask] Results[0] structure:`, Object.keys(data.output.results[0] || {}));
          }
          throw new Error('No video URL in completed task');
        }
        
        console.log(`[pollVideoTask] ✅ Task succeeded, video URL:`, videoUrl);
        return videoUrl;
      }

      if (taskStatus === 'FAILED') {
        throw new Error(data.output?.message || 'Video generation failed');
      }

      // Continue polling only if status is PENDING or RUNNING
      if (taskStatus !== 'PENDING' && taskStatus !== 'RUNNING') {
        throw new Error(`Unexpected task status: ${taskStatus}`);
      }

      // Wait before next poll
      await new Promise((resolve) => setTimeout(resolve, interval));
    } catch (error) {
      // Check for terminal errors that should stop polling immediately
      if (error instanceof Error) {
        const errorMsg = error.message;
        
        // These errors should stop polling immediately
        if (
          errorMsg.includes('timeout') ||
          errorMsg.includes('FAILED') ||
          errorMsg.includes('Unexpected task status') ||
          errorMsg.includes('No video URL') ||
          errorMsg.includes('Network connectivity issue')
        ) {
          throw error;
        }
        
        // Network fetch errors (DNS, connection refused, etc.)
        if (error.name === 'TypeError' && errorMsg.includes('fetch')) {
          consecutiveErrors++;
          if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
            throw new Error(`Network error: Unable to connect to server. Failed after ${MAX_CONSECUTIVE_ERRORS} attempts.`);
          }
          console.warn(`[pollVideoTask] Fetch error (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS}):`, errorMsg);
          await new Promise((resolve) => setTimeout(resolve, interval));
          continue; // Retry
        }
      }
      
      // Log unknown error but continue polling (with error counter)
      consecutiveErrors++;
      if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
        throw new Error(`Polling failed after ${MAX_CONSECUTIVE_ERRORS} consecutive errors: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
      
      console.warn(`[pollVideoTask] Polling error (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS}):`, error);
      await new Promise((resolve) => setTimeout(resolve, interval));
    }
  }
}

/**
 * Poll all video tasks concurrently
 */
export async function pollAllVideoTasks(
  taskIds: string[],
  onProgress: ProgressCallback,
  onTaskComplete?: (videoUrl: string, index: number) => void
): Promise<(string | null)[]> {
  const results: (string | null)[] = new Array(taskIds.length).fill(null);
  let completedCount = 0;
  let succeededCount = 0;
  let failedCount = 0;

  await Promise.all(
    taskIds.map(async (taskId, index) => {
      try {
        const videoUrl = await pollVideoTask(
          taskId,
          (msg: string) => onProgress(`[Video ${index + 1}/${taskIds.length}] ${msg}`)
        );
        results[index] = videoUrl;
        completedCount++;
        succeededCount++;
        onProgress(`✅ Video ${index + 1}/${taskIds.length} completed successfully (${completedCount}/${taskIds.length} total)`);
        if (onTaskComplete) {
          onTaskComplete(videoUrl, index);
        }
      } catch (error) {
        console.error(`Video task ${index + 1} failed:`, error);
        results[index] = null;
        completedCount++;
        failedCount++;
        onProgress(`❌ Video ${index + 1}/${taskIds.length} failed: ${error instanceof Error ? error.message : 'Unknown error'} (${completedCount}/${taskIds.length} total)`);
      }
    })
  );

  // All tasks are completed (either SUCCEEDED or FAILED)
  onProgress(`\n📊 All video tasks completed: ${succeededCount} succeeded, ${failedCount} failed`);
  return results;
}

/**
 * Regenerate background image using Text-to-Image model
 */
export async function regenerateBackgroundImage(
  prompt: string,
  onProgress: ProgressCallback
): Promise<string> {
  onProgress('Generating background image...');

  const response = await fetch('/api/v1/services/aigc/text2image/image-synthesis', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-DashScope-Async': 'enable',
    },
    body: JSON.stringify({
      model: 'wan2.5-t2i-preview',
      input: { prompt },
      parameters: {
        size: '1024*1024',
        n: 1,
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('[RegenerateImage] API Error:', response.status, errorText);
    let errorMessage = `Image generation failed: ${response.statusText}`;
    try {
      const errorData = JSON.parse(errorText);
      if (errorData.message) {
        errorMessage = `Image generation failed: ${errorData.message}`;
      }
    } catch (e) {
      // Use default error message
    }
    throw new Error(errorMessage);
  }

  const data = await response.json();
  console.log('[RegenerateImage] Response:', data);
  const taskId = data.output?.task_id;

  if (!taskId) {
    throw new Error('No task ID returned from image generation API');
  }

  // Poll for result
  return await pollImageTask(taskId, onProgress);
}

/**
 * Regenerate character image using Text-to-Image model
 */
export async function regenerateCharacterImage(
  prompt: string,
  onProgress: ProgressCallback
): Promise<string> {
  return await regenerateBackgroundImage(prompt, onProgress);
}

/**
 * Regenerate storyboard image using Image-to-Image model
 * Note: Only character images are passed as references, not the base storyboard image
 */
export async function regenerateStoryboardImage(
  characterImages: string[],
  prompt: string,
  onProgress: ProgressCallback
): Promise<string> {
  onProgress('Generating storyboard image...');

  const response = await fetch('/api/v1/services/aigc/image2image/image-synthesis', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-DashScope-Async': 'enable',
    },
    body: JSON.stringify({
      model: 'wan2.5-i2i-preview',
      input: {
        prompt: prompt,
        ...(characterImages.length > 0 && { images: characterImages }),
      },
      parameters: {
        n: 1,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Image generation failed: ${response.statusText}`);
  }

  const data = await response.json();
  const taskId = data.output?.task_id;

  if (!taskId) {
    throw new Error('No task ID returned');
  }

  return await pollImageTask(taskId, onProgress);
}

/**
 * Poll image generation task
 */
async function pollImageTask(
  taskId: string,
  onProgress: ProgressCallback,
  interval: number = 3000,
  timeout: number = 300000 // 5 minutes
): Promise<string> {
  const startTime = Date.now();

  while (true) {
    if (Date.now() - startTime > timeout) {
      throw new Error('Image generation timeout');
    }

    try {
      const response = await fetch(`/api/v1/tasks/${taskId}`);
      
      if (!response.ok) {
        throw new Error(`Failed to query task: ${response.statusText}`);
      }

      const data = await response.json();
      
      onProgress(`Image task: ${data.output?.task_status || 'processing'}`);

      if (data.output?.task_status === 'SUCCEEDED') {
        const imageUrl = data.output?.results?.[0]?.url;
        if (!imageUrl) {
          throw new Error('No image URL in completed task');
        }
        return imageUrl;
      }

      if (data.output?.task_status === 'FAILED') {
        throw new Error(data.output?.message || 'Image generation failed');
      }

      await new Promise((resolve) => setTimeout(resolve, interval));
    } catch (error) {
      if (error instanceof Error && error.message.includes('timeout')) {
        throw error;
      }
      console.warn('Image polling error:', error);
      await new Promise((resolve) => setTimeout(resolve, interval));
    }
  }
}

/**
 * Generate HTML export of the complete workflow result
 */
export function generateHTMLExport(
  storySummary: string,
  characterWithPics: CharacterWithPic[],
  backgroundInfoPics: BackgroundInfo[],
  storyScripts: string[],
  storyboardImages: string[],
  videos: (string | null)[]
): string {
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Scripts2Video Production</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      line-height: 1.6;
      color: #333;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 2rem;
    }
    .container {
      max-width: 1200px;
      margin: 0 auto;
      background: white;
      border-radius: 16px;
      padding: 3rem;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
    }
    h1 { color: #667eea; margin-bottom: 2rem; font-size: 2.5rem; }
    h2 { color: #764ba2; margin: 2rem 0 1rem; font-size: 1.8rem; border-bottom: 2px solid #667eea; padding-bottom: 0.5rem; }
    h3 { color: #555; margin: 1.5rem 0 0.5rem; font-size: 1.3rem; }
    .summary { background: #f8f9fa; padding: 1.5rem; border-radius: 8px; margin-bottom: 2rem; border-left: 4px solid #667eea; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1.5rem; margin: 1rem 0; }
    .card { background: #fff; border: 1px solid #e0e0e0; border-radius: 8px; padding: 1rem; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
    .card img { width: 100%; height: 200px; object-fit: cover; border-radius: 6px; margin-top: 0.5rem; }
    .card p { margin: 0.5rem 0; }
    .script-entry { background: #f8f9fa; padding: 1.5rem; margin: 1rem 0; border-radius: 8px; border-left: 4px solid #764ba2; }
    .script-entry .storyboard { margin-top: 1rem; }
    .script-entry .storyboard img { max-width: 100%; border-radius: 8px; margin-bottom: 1rem; }
    .script-entry .video { margin-top: 1rem; }
    .script-entry .video video { max-width: 100%; border-radius: 8px; }
    .footer { text-align: center; margin-top: 3rem; padding-top: 2rem; border-top: 1px solid #e0e0e0; color: #999; }
  </style>
</head>
<body>
  <div class="container">
    <h1>🎬 Scripts2Video Production</h1>
    
    <h2>📖 Story Summary</h2>
    <div class="summary">${storySummary}</div>
    
    <h2>👥 Characters</h2>
    <div class="grid">
      ${characterWithPics.map(char => `
        <div class="card">
          <h3>${char.name}</h3>
          <p><strong>Personality:</strong> ${char.personality}</p>
          <p><strong>Appearance:</strong> ${char.appearance}</p>
          <img src="${char.image}" alt="${char.name}" />
        </div>
      `).join('')}
    </div>
    
    <h2>🏞️ Backgrounds</h2>
    <div class="grid">
      ${backgroundInfoPics.map(bg => `
        <div class="card">
          <p><strong>Location:</strong> ${bg.location}</p>
          <p><strong>Environment:</strong> ${bg.environment}</p>
          <p><strong>Decoration:</strong> ${bg.decoration}</p>
          <img src="${bg.image}" alt="${bg.location}" />
        </div>
      `).join('')}
    </div>
    
    <h2>🎞️ Production Sequence</h2>
    ${storyScripts.map((script, index) => `
      <div class="script-entry">
        <h3>Scene ${index + 1}</h3>
        <p>${script}</p>
        ${storyboardImages[index] ? `
          <div class="storyboard">
            <h4>Storyboard:</h4>
            <img src="${storyboardImages[index]}" alt="Storyboard ${index + 1}" />
          </div>
        ` : ''}
        ${videos[index] ? `
          <div class="video">
            <h4>Video:</h4>
            <video controls>
              <source src="${videos[index]}" type="video/mp4">
              Your browser does not support the video tag.
            </video>
          </div>
        ` : ''}
      </div>
    `).join('')}
    
    <div class="footer">
      <p>Generated by Scripts2Video Director Agent - Wanxiang 2.5 Studio</p>
      <p>${new Date().toLocaleString()}</p>
    </div>
  </div>
</body>
</html>
  `;

  return html;
}

/**
 * Download HTML file
 */
export function downloadHTML(html: string, filename: string = 'scripts2video-production.html'): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
