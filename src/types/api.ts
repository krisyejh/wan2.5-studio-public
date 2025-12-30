// Task status for async operations
export type TaskStatus = 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED' | 'UNKNOWN';

// API Request types
export interface T2IRequest {
  model: string;
  input: {
    prompt: string;
    negative_prompt?: string;
  };
  parameters: {
    size?: string;
    n?: number;
    prompt_extend?: boolean;
    watermark?: boolean;
    seed?: number;
  };
}

export interface I2IRequest {
  model: string;
  input: {
    prompt: string;
    images: string[];
    negative_prompt?: string;
  };
  parameters: {
    n?: number;
    watermark?: boolean;
    seed?: number;
  };
}

export interface I2VRequest {
  model: string;
  input: {
    prompt?: string;
    img_url: string;
    audio_url?: string;
    negative_prompt?: string;
  };
  parameters: {
    resolution?: string;
    duration?: number;
    prompt_extend?: boolean;
    audio?: boolean;
    watermark?: boolean;
    shot_type?: string; // Wan 2.6 parameter: 'multi' or 'single'
    seed?: number;
  };
}

export interface T2VRequest {
  model: string;
  input: {
    prompt: string;
    negative_prompt?: string;
    audio_url?: string;
    reference_video_urls?: string[]; // Wan 2.6 R2V parameter
  };
  parameters: {
    size?: string;
    duration?: number;
    prompt_extend?: boolean;
    audio?: boolean;
    watermark?: boolean;
    shot_type?: string; // Wan 2.6 parameter: 'multi' or 'single'
    seed?: number;
  };
}

export interface KF2VRequest {
  model: string;
  input: {
    first_frame_url: string;
    last_frame_url?: string;
    prompt?: string;
    negative_prompt?: string;
    template?: string;
  };
  parameters: {
    resolution?: string;
    prompt_extend?: boolean;
    watermark?: boolean;
    seed?: number;
  };
}

export interface QwenI2IRequest {
  model: string;
  input: {
    messages: Array<{
      role: string;
      content: Array<{
        image?: string;
        text?: string;
      }>
    }>
  };
  parameters: {
    n?: number;
    negative_prompt?: string;
    watermark?: boolean;
    seed?: number;
  };
}

export interface T2I26Request {
  model: string;
  input: {
    messages: Array<{
      role: string;
      content: Array<{
        text: string;
      }>
    }>
  };
  parameters: {
    size?: string;
    n?: number;
    prompt_extend?: boolean;
    watermark?: boolean;
    negative_prompt?: string;
    seed?: number;
  };
}

export interface I2I26Request {
  model: string;
  input: {
    messages: Array<{
      role: string;
      content: Array<{
        text?: string;
        image?: string;
      }>
    }>
  };
  parameters: {
    size?: string;
    n?: number;
    enable_interleave?: boolean;
    max_images?: number;
    prompt_extend?: boolean;
    watermark?: boolean;
    negative_prompt?: string;
    seed?: number;
  };
}

export interface ZImageRequest {
  model: string;
  input: {
    messages: Array<{
      role: string;
      content: Array<{
        text: string;
      }>
    }>
  };
  parameters: {
    size?: string;
    prompt_extend?: boolean;
    negative_prompt?: string;
    seed?: number;
  };
}

export type ApiRequest = T2IRequest | I2IRequest | I2VRequest | T2VRequest | KF2VRequest | QwenI2IRequest | T2I26Request | I2I26Request | ZImageRequest;

// API Response types
export interface T2IResponse {
  request_id: string;
  output: {
    choices: Array<{
      finish_reason: string;
      message: {
        role: string;
        content: Array<{
          image: string;
        }>;
      };
    }>;
    task_metric: {
      TOTAL: number;
      SUCCEEDED: number;
      FAILED: number;
    };
  };
  usage: {
    image_count: number;
    width: number;
    height: number;
  };
}

export interface QwenI2IResponse {
  request_id: string;
  output: {
    choices: Array<{
      finish_reason: string;
      message: {
        role: string;
        content: Array<{
          image: string;
        }>;
      };
    }>;
  };
  usage: {
    width: number;
    image_count: number;
    height: number;
  };
}

export interface T2I26Response {
  request_id: string;
  output: {
    choices: Array<{
      finish_reason: string;
      message: {
        role: string;
        content: Array<{
          image: string;
          type: string;
        }>
      };
    }>;
    finished: boolean;
  };
  usage: {
    image_count: number;
    size: string;
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
  };
}

export interface ZImageResponse {
  request_id: string;
  output: {
    choices: Array<{
      finish_reason: string;
      message: {
        role: string;
        content: Array<{
          image?: string;
          text?: string;
        }>;
        reasoning_content?: string;
      };
    }>;
  };
  usage: {
    width: number;
    height: number;
    image_count: number;
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
  };
}

export interface AsyncTaskCreationResponse {
  request_id: string;
  output: {
    task_id: string;
    task_status: TaskStatus;
  };
}

export interface ResultItem {
  url: string;
  orig_prompt?: string;
}

export interface AsyncTaskStatusResponse {
  request_id: string;
  output: {
    task_id: string;
    task_status: TaskStatus;
    submit_time?: string;
    scheduled_time?: string;
    end_time?: string;
    finished?: boolean;
    results?: ResultItem[];
    task_metrics?: {
      TOTAL: number;
      SUCCEEDED: number;
      FAILED: number;
    };
    code?: string;
    message?: string;
    // I2V specific fields - video URL directly in output
    video_url?: string;
    image_url?: string;
    orig_prompt?: string;
    actual_prompt?: string;
    // Interleaved content support (for wan2.6-image)
    choices?: Array<{
      finish_reason: string;
      message: {
        role: string;
        content: Array<{
          text?: string;
          image?: string;
          type: string;
        }>;
      };
    }>;
  };
  usage?: {
    image_count?: number;
    duration?: number;
    video_count?: number;
    SR?: number;
    size?: string;
    total_tokens?: number;
    input_tokens?: number;
    output_tokens?: number;
  };
  // Alternative response format (for I2V model)
  isError?: boolean;
  content?: Array<{
    text?: string;
    type?: string;
  }>;
}

export interface ApiErrorResponse {
  request_id: string;
  code: string;
  message: string;
}

// Result types
export interface GeneratedResult {
  type: 'image' | 'video' | 'interleaved';
  url: string;
  urls?: string[]; // Support multiple URLs for n>1 image generation
  interleavedContent?: Array<{  // For wan2.6-image interleaved mode
    type: 'text' | 'image';
    text?: string;
    image?: string;
  }>;
  metadata: {
    model: string;
    prompt?: string;
    timestamp: string;
    width?: number;
    height?: number;
    duration?: number;
    seed?: number;
  };
}
