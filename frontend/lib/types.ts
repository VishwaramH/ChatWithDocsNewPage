export interface DocumentInfo {
  id: string;
  filename: string;
  num_chunks: number;
  uploaded_at: string;
}

export interface SourceChunk {
  document_id: string;
  filename: string;
  chunk_index: number;
  text: string;
  score: number;
}

export interface ChatResponse {
  answer: string;
  sources: SourceChunk[];
  grounded: boolean;
  is_smalltalk: boolean;
}

export type Feedback = "like" | "dislike";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  sources?: SourceChunk[];
  grounded?: boolean;
  is_smalltalk?: boolean;
  error?: boolean;
  stopped?: boolean;
  feedback?: Feedback;
}

export interface Chat {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}
