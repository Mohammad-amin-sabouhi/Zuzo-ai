export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentKey = 'clay' | 'blue' | 'green' | 'violet' | 'rose' | 'amber';

export interface Provider {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  models: string[];
  createdAt: number;
}

export interface NotificationSettings {
  enabled: boolean;
  onComplete: boolean;
  onError: boolean;
  sound: boolean;
}

export interface Settings {
  theme: ThemeMode;
  accent: AccentKey;
  fontScale: number;
  density: 'comfortable' | 'compact';
  reduceMotion: boolean;
  sendOnEnter: boolean;
  autoTitle: boolean;
  showAvatars: boolean;
  notifications: NotificationSettings;
  tokenBudget: number;
  defaultModel?: ModelRef | null;
}

export type AttachmentKind = 'image' | 'text' | 'pdf' | 'other';

export interface Attachment {
  id: string;
  name: string;
  mime: string;
  size: number;
  kind: AttachmentKind;
  dataUrl?: string;
  text?: string;
  note?: string;
}

export interface ToolEvent {
  name: string;
  summary: string;
  ok: boolean;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  attachments?: Attachment[];
  createdAt: number;
  providerId?: string;
  providerName?: string;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  error?: boolean;
  streaming?: boolean;
  toolEvents?: ToolEvent[];
}

export interface Chat {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
  projectId?: string;
  pinned?: boolean;
  providerId?: string | null;
  model?: string | null;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  instructions: string;
  createdAt: number;
  files: Attachment[];
  color: string;
}

export type UsageKind = 'chat' | 'image' | 'video' | 'code' | 'title';

export interface UsageEntry {
  id: string;
  at: number;
  providerId: string;
  providerName: string;
  model: string;
  input: number;
  output: number;
  kind: UsageKind;
}

export interface ModelRef {
  providerId: string;
  model: string;
}

export interface ToolCall {
  id: string;
  name: string;
  args: string;
}

export interface ToolDef {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export type ApiContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface ApiMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | ApiContentPart[];
  tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
  name?: string;
}

export type Screen = 'chat' | 'images' | 'video' | 'code' | 'plugins' | 'projects' | 'project' | 'settings';
