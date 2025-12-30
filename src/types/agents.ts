// Agent configuration and type definitions

export type AgentId = 'storyboard-generator' | 'story2scripts-writer' | 'script-analyzer' | 'video-planner' | 'scripts2video-director';

export interface AgentConfig {
  id: AgentId;
  displayName: string;
  description: string;
  icon: string;
  category: 'generation' | 'analysis' | 'workflow';
  apiType: 'stream' | 'sync';
  inputSchema: InputField[];
  outputType: 'text' | 'json' | 'media';
}

export interface InputField {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'select';
  required: boolean;
  placeholder?: string;
  maxLength?: number;
  options?: Array<{ label: string; value: string }>;
  tooltip?: string;
}

// Storyboard Generator Types

export interface StoryboardRequest {
  appId: string;
  input: {
    prompt: string;
    biz_params: {
      playShotScripts: string;
    };
  };
  parameters?: {
    flow_stream_mode?: string;
  };
}

// Character information from workflow
export interface CharacterInfo {
  name: string;
  personality: string;
  features: string;
  image: string;
}

// Refined shot script from workflow
export interface RefinedShotScript {
  景别: string;
  画面内容: string;
  音效台词: string;
  场景地: string;
}

// Workflow SSE response
export interface WorkflowMessage {
  node_status: string;
  node_type: string;
  node_msg_seq_id: number;
  node_name: string;
  message: {
    content: string;
    role: string;
  };
  node_is_completed: boolean;
  node_id: string;
}

export interface WorkflowSSEData {
  output: {
    session_id: string;
    workflow_message: WorkflowMessage;
    finish_reason: string;
  };
  usage?: {};
  request_id: string;
}

// Storyboard generation result
export interface StoryboardGenerationResult {
  characters: CharacterInfo[];
  refinedScripts: RefinedShotScript[];
  shotImages: string[];
}

export interface StreamingEvent {
  event: 'result' | 'error';
  data: {
    output?: {
      text: string;
      finish_reason?: string;
      session_id?: string;
    };
    usage?: {
      models: Array<{
        model_id: string;
        input_tokens: number;
        output_tokens: number;
      }>;
    };
    error?: {
      code: string;
      message: string;
    };
    request_id?: string;
  };
}

export interface StoryboardResult {
  content: string;
  metadata: {
    appId: string;
    prompt: string;
    sessionId?: string;
    timestamp: string;
    usage?: {
      inputTokens: number;
      outputTokens: number;
      totalTokens: number;
    };
  };
}

// Agent state types

export type AgentStreamingStatus = 'idle' | 'connecting' | 'streaming' | 'completed' | 'error';

export interface AgentState {
  selectedAgent: AgentId | null;
  inputs: Record<string, any>;
  streamingContent: string;
  streamingStatus: AgentStreamingStatus;
  result: StoryboardResult | null;
  error: string | null;
  metadata: {
    requestId?: string;
    sessionId?: string;
    usage?: {
      inputTokens: number;
      outputTokens: number;
      totalTokens: number;
    };
  } | null;
}

// SSE parsing utilities

export interface SSEMessage {
  event?: string;
  data: string;
  id?: string;
  retry?: number;
}

export type StreamCallback = (chunk: string) => void;
export type ErrorCallback = (error: Error) => void;
export type CompleteCallback = () => void;

// Story2Scripts Writer Types

export interface Story2ScriptsRequest {
  appId: string;
  files: File[];
}

export interface Story2ScriptsTaskStatus {
  taskId: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  output?: Array<{
    type: string;
    content: Array<{
      text: string;
      type: string;
    }>;
  }>;
  error?: {
    code: string;
    message: string;
  };
}

export interface Story2ScriptsResult {
  taskId: string;
  scripts: any; // The JSON script data
  rawText: string; // Raw response text
}

// Scripts2Video Director Types

// Background information structure
export interface BackgroundInfo {
  location: string;
  environment: string;
  decoration: string;
  image: string;
}

// Character information structure (extended)
export interface CharacterWithPic {
  name: string;
  personality: string;
  appearance: string;
  image: string;
  character_design?: string; // Design description from workflow
}

// Script entry structure from JSON
export interface ScriptShot {
  shot_id: string;
  visual: string;
  duration: number;
  emotion: string;
  type: string;
  dialogue?: string;
  audio?: string;
  character?: string;
  characters?: string[];
  continuity_note?: string;
  must_preserve?: boolean;
  source?: string;
}

export interface ScriptScene {
  characters: string[];
  event_id: string;
  scene_id: string;
  location: string;
  scene_shots_count: number;
  shots: ScriptShot[];
  transition_from_previous?: string;
}

export interface ScriptEpisode {
  episode: number;
  title: string;
  total_shots: number;
  scenes: ScriptScene[];
  ending_state?: {
    character_state: string;
    location: string;
    time: string;
    cliffhanger?: string;
  };
}

export interface FilmScript {
  episodes: ScriptEpisode[];
}

// Storyboard image entry
export interface StoryboardImage {
  scriptIndex: number;
  imageUrl: string;
  regenerationMetadata?: {
    selectedCharacters: string[];
    customPrompt: string;
  };
}

// Video task entry
export interface VideoTask {
  taskId: string;
  scriptIndex: number;
  storyboardIndex: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  videoUrl?: string;
  error?: string;
}

// Stage 1: Script2Character output
export interface Script2CharacterOutput {
  storySummary: string;
  storyScripts: string[];
  backgroundInfoPics: BackgroundInfo[];
  characterWithPics: CharacterWithPic[];
}

// Stage 2: Script2Shots input
export interface Script2ShotsInput {
  appId: string;
  storySummary: string;
  storyScripts: string[];
  backgroundInfoPics: BackgroundInfo[];
  characterWithPics: CharacterWithPic[];
  pictureStyle: string;
}

// Stage 3: Shot2Video input
export interface Shot2VideoInput {
  appId: string;
  shotImages: string[];
  storySummary: string;
  storyScripts: string[];
  pictureStyle: string;
}

// Workflow callbacks
export type ProgressCallback = (message: string) => void;
