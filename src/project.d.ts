type ProjectFile = { id: string; relative: string; text: string };
type ProjectReview = {
  ticket: string;
  patch: string;
  after: string;
  added: number;
  removed: number;
};
interface ProjectBridge {
  projectPick(): Promise<ProjectFile | null>;
  projectReview(id: string, proposal: string): Promise<ProjectReview>;
  projectExport(ticket: string): Promise<boolean>;
}
