type TerminalKind = "zsh" | "bash" | "shell" | "claude" | "codex";
interface Window {
  os?: IntelligenceBridge &
    PersonalBridge &
    ProjectBridge & {
      agentBegin(
        runId: string,
        provider: "codex" | "ollama" | "claude",
        count: number,
        goal: string,
        model?: string,
      ): Promise<boolean>;
      agentEnd(runId: string): Promise<void>;
      agentGenerate(
        runId: string,
        prompt: string,
        format?: "specialists",
      ): Promise<string>;
      agentModels(): Promise<string[]>;
      exportFile(data: string): Promise<void>;
      isRepo(dir: string): Promise<boolean>;
      revoke(): Promise<void>;
      load(): Promise<string | null>;
      save(data: string): Promise<void>;
      folder(): Promise<string | null>;
      pickTool(kind: "codex" | "claude"): Promise<string | null>;
      info(): Promise<{
        name: string;
        arch: string;
        platform: string;
        memory: number;
        cpus: number;
        folders: string[];
        tools: Record<string, string | null>;
        home: string;
      }>;
      start(
        id: string,
        kind: TerminalKind,
        cwd: string | undefined,
        cols: number,
        rows: number,
      ): Promise<string | null>;
      stop(id: string): Promise<void>;
      stopAll(): Promise<void>;
      input(id: string, data: string): Promise<void>;
      ack(id: string, count: number): Promise<void>;
      resize(id: string, cols: number, rows: number): Promise<void>;
      subscribe(
        id: string,
        listener: (e: { id: string; data?: string; exitCode?: number }) => void,
      ): () => void;
    };
}
