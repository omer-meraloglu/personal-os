type AIMode = "local" | "hybrid" | "cloud";
type AIConfig = {
  mode: AIMode;
  provider: string;
  model: string;
  context: number;
  embedding: string;
};
type AIModel = {
  name: string;
  size: number;
  digest: string;
  quantization: string;
  loaded: boolean;
  vram: number;
};
type AIStatus = AIConfig & {
  memory: number;
  free: number;
  credentials: string[];
  endpoints: Record<string, string>;
  local: string[];
  history: Array<{
    at: number;
    provider: string;
    model: string;
    chars: number;
    event: string;
  }>;
};
interface IntelligenceBridge {
  aiStatus(): Promise<AIStatus>;
  aiList(provider: string): Promise<AIModel[]>;
  aiConfigure(
    config: Omit<AIConfig, "embedding"> & { embedding?: string },
  ): Promise<void>;
  aiGenerate(id: string, prompt: string, localOnly?: boolean): Promise<string>;
  aiEmbed(text: string): Promise<number[]>;
  aiCancel(id: string): Promise<void>;
  aiCredential(provider: string, key: string): Promise<void>;
  aiImport(id: string, expected: string): Promise<string>;
  aiManage(
    id: string,
    action: "load" | "unload" | "pull" | "delete" | "inspect",
    model: string,
  ): Promise<string>;
  onAI(id: string, handler: (delta: string) => void): () => void;
}
