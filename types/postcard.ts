export type PostcardStage = "front" | "back" | "preview";

export interface PostcardPhoto {
  name: string;
  objectUrl: string;
  type: string;
  storagePath?: string;
}

export type PostcardStatus = "draft" | "published";

export interface PersistedPostcard {
  id: string;
  publicSlug: string;
  status: PostcardStatus;
  linkStatus: "active" | "revoked" | null;
  stage: PostcardStage;
  photo: PostcardPhoto | null;
  frontCaption: string;
  message: string;
  senderName: string;
  recipientName: string;
  publishedAt: string | null;
  openedAt: string | null;
  openCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PostcardDraft {
  stage: PostcardStage;
  photo: PostcardPhoto | null;
  frontCaption: string;
  message: string;
  senderName: string;
  recipientName: string;
}
