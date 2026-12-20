type AIMode = "local" | "hybrid" | "cloud";
type AIConfig = {
  mode: AIMode;
  provider: string;
  model: string;
  context: number;
  embedding: string;
  custom?: string;
};
type Capability = {
  local: boolean;
  text: string;
  vision: string;
  tools: string;
  reasoning: string;
  embeddings: string;
  structured: string;
  streaming: string;
  context: number | null;
  cost: null;
};
type AIModel = {
  capabilities?: Capability;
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
  registry: Record<string, Capability>;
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
  aiRecommend(
    id: string,
    context: number,
    objective: string,
  ): Promise<{
    models: AIModel[];
    choice: (AIModel & { budget: number }) | null;
  }>;
  aiList(provider: string): Promise<AIModel[]>;
  aiConfigure(
    config: Omit<AIConfig, "embedding"> & { embedding?: string },
  ): Promise<void>;
  aiGenerate(id: string, prompt: string, localOnly?: boolean): Promise<string>;
  aiEmbed(text: string): Promise<number[]>;
  aiCancel(id: string): Promise<void>;
  aiCredential(provider: string, key: string, custom?: string): Promise<void>;
  aiImport(id: string, expected: string): Promise<string>;
  aiManage(
    id: string,
    action: "load" | "unload" | "pull" | "delete" | "inspect" | "measure",
    model: string,
  ): Promise<string>;
  onAI(id: string, handler: (delta: string) => void): () => void;
}
