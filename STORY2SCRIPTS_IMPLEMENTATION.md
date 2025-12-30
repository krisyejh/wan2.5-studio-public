# Story2Scripts Writer Agent Implementation

## Overview

Successfully implemented the Story2Scripts Writer Agent that converts novel chapters into screenplay format using the Bailian platform workflow application.

## Implementation Details

### Frontend Components

#### 1. **Story2ScriptsAgent.tsx** (`src/components/Story2ScriptsAgent.tsx`)
- Main React component for the Story2Scripts Writer interface
- Features:
  - Application ID input with default placeholder `c37af886cf7b417491d399e8639120c3`
  - Auto-focus behavior: clicks on input automatically fills with placeholder value
  - File upload area supporting drag-and-drop or click-to-browse
  - Supports up to 5 files (.txt or .md format)
  - Pre-loads default files:
    - 三生三世十里桃花_第1-5章.txt
    - 三生三世十里桃花_第6-10章.txt
  - Real-time progress logging
  - Task ID display for each submitted file
  - JSON script display with syntax highlighting
  - Copy Scripts button for one-click clipboard copy
  - Download JSON button for saving scripts locally

#### 2. **Story2ScriptsAgent.css** (`src/components/Story2ScriptsAgent.css`)
- Modern, responsive styling
- Gradient headers and buttons
- Hover effects and transitions
- File upload area with drag-and-drop visual feedback
- Scrollable progress log and results display
- Mobile-friendly design

#### 3. **AgentsSection.tsx** (Updated)
- Added Story2Scripts Writer to the Agents grid
- Navigation handling between agent views
- Back button to return to agent selection

### Backend API

#### Server Endpoints (`server.cjs`)

1. **POST `/api/agents/story2scripts/create`**
   - Creates an async task for story-to-script conversion
   - Parameters:
     - `appId`: Bailian application ID
     - `fileContent`: Novel chapter text content
     - `fileName`: Original filename (for logging)
   - Returns: `{ success, taskId, status }`

2. **GET `/api/agents/story2scripts/status/:taskId`**
   - Queries the status of an async task
   - Headers: `X-App-Id` (optional, defaults to preset app ID)
   - Returns: `{ taskId, status, output, error }`

### Type Definitions

#### `src/types/agents.ts`
- `Story2ScriptsRequest`: Request payload structure
- `Story2ScriptsTaskStatus`: Task status response structure
- `Story2ScriptsResult`: Final result with parsed scripts

### API Service

#### `src/services/story2scriptsApi.ts`
Functions:
- `createStory2ScriptsTasks()`: Upload files and create async tasks
- `pollStory2ScriptsTask()`: Poll a single task until completion
- `pollAllStory2ScriptsTasks()`: Poll multiple tasks concurrently
- `copyToClipboard()`: Copy text to clipboard
- `downloadScripts()`: Download scripts as JSON file

## API Integration

### Bailian Platform Workflow API

The implementation uses the OpenAI-compatible async API:

**Create Task:**
```
POST https://dashscope.aliyuncs.com/api/v2/apps/agent/{APP_ID}/compatible-mode/v1/responses
Headers:
  Authorization: Bearer {API_KEY}
  Content-Type: application/json
Body:
{
  "input": "你是谁?",
  "biz_params": {
    "file_content": "<novel chapter content>"
  },
  "background": true
}
```

**Query Task Status:**
```
GET https://dashscope.aliyuncs.com/api/v2/apps/agent/{APP_ID}/compatible-mode/v1/responses/{TASK_ID}
Headers:
  Authorization: Bearer {API_KEY}
```

### Task Status Flow

1. **queued** → Task is waiting to be processed
2. **running** → Task is currently being processed
3. **completed** → Task finished successfully (output available at `output[0].content[0].text`)
4. **failed** → Task failed with error
5. **cancelled** → Task was cancelled

### Response Structure

When a task is completed, the response structure is:
```json
{
  "id": "task-id",
  "status": "completed",
  "output": [
    {
      "type": "message",
      "content": [
        {
          "text": "{...JSON script data...}",
          "type": "output_text"
        }
      ]
    }
  ]
}
```

The script data is extracted from `output[0].content[0].text`.

## User Workflow

1. User navigates to Agents section
2. Clicks "Launch Agent" on Story2Scripts Writer card
3. (Optional) Modifies Application ID or uses default
4. Uploads 1-5 novel chapter files (.txt or .md) or uses pre-loaded files
5. Clicks "Launch Agent" button
6. System creates async tasks for each file
7. Progress log shows task creation and status updates
8. When completed, results display with:
   - Task ID
   - Generated JSON scripts
   - Copy Scripts button
   - Download JSON button

## File Handling

### Default Files
Default files are copied to `public/agents/story2scripts/`:
- 三生三世十里桃花_第1-5章.txt
- 三生三世十里桃花_第6-10章.txt

These files are automatically loaded when the component mounts and can be submitted directly or replaced by user uploads.

### Upload Constraints
- Maximum 5 files per submission
- Supported formats: `.txt`, `.md`
- Files are read client-side and content is sent to backend

## Error Handling

- API key validation
- File upload validation
- Task creation error handling
- **Polling timeout: 20 minutes (1200 seconds)** - sufficient for processing multiple large files
- Network error handling
- **JSON parsing error handling**: If the API returns non-JSON text, it's displayed directly without wrapping in a `{ text: "..." }` object
  - Valid JSON: Displayed as formatted JSON
  - Non-JSON text: Displayed as plain text
  - Both formats support copy and download functionality
- **Individual task error handling**: If one task fails, others continue processing

## Performance Optimizations

### Incremental Result Display
- **Real-time updates**: Results appear as soon as each task completes
- **No waiting**: Users don't need to wait for all tasks to finish before seeing results
- **Parallel processing**: All tasks run concurrently
- **Progress tracking**: Live progress messages for each task

### Timeout Configuration
- **Frontend**: 1200 seconds (20 minutes) per task
- **Nginx**: 1200 seconds for proxy read/send timeouts
- Sufficient for processing up to 5 large novel chapter files

## Environment Variables

Required in `.env`:
```
VITE_API_KEY=your_dashscope_api_key
```

## Testing

### Development Servers

1. **Frontend (Vite):**
   ```bash
   npm run dev
   # Runs on http://localhost:5173
   ```

2. **Backend (Express):**
   ```bash
   node server.cjs
   # Runs on http://localhost:3001
   ```

### Manual Testing Steps

1. Start both servers
2. Open http://localhost:5173
3. Navigate to Agents
4. Click "Story2Scripts Writer"
5. Verify default files are loaded
6. Click "Launch Agent"
7. Observe progress logs
8. Verify results display
9. Test copy and download buttons

## Future Enhancements

- [ ] Batch processing status visualization
- [ ] Download all scripts as ZIP
- [ ] Script preview with formatted display
- [ ] Error retry mechanism
- [ ] Task cancellation support
- [ ] Progress bar for long-running tasks
- [ ] History of previous conversions
- [ ] Custom prompt input for workflow customization

## Files Modified/Created

### Created:
- `src/components/Story2ScriptsAgent.tsx`
- `src/components/Story2ScriptsAgent.css`
- `src/services/story2scriptsApi.ts`
- `public/agents/story2scripts/三生三世十里桃花_第1-5章.txt`
- `public/agents/story2scripts/三生三世十里桃花_第6-10章.txt`

### Modified:
- `src/components/AgentsSection.tsx`
- `src/types/agents.ts`
- `server.cjs`
- `server.js`

## Notes

- The async API may take 3-5 minutes per task
- Multiple files are processed concurrently
- The frontend polls every 3 seconds for status updates
- Results are automatically parsed as JSON when possible
- The implementation follows the same pattern as the existing StoryboardGeneratorAgent
