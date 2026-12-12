export type PostcardStage = "front" | "back" | "preview";
export type PostcardLayout = "landscape" | "portrait";
export type MessageMode = "text" | "handwriting";

export interface HandwritingPoint {
  x: number;
  y: number;
  pressure: number;
}

export interface HandwritingStroke {
  points: HandwritingPoint[];
}

export type StampTemplate = "classic" | "green" | "indigo" | "brown" | "photo" | "date";

export interface StampDesign {
  template: StampTemplate;
  topText: string;
  mainText: string;
  bottomText: string;
  imagePath?: string;
  imageUrl?: string;
  postmark: {
    applied: boolean;
    text: string;
    date: string;
    color: "red" | "blue" | "brown";
  };
}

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
  layout: PostcardLayout;
  photo: PostcardPhoto | null;
  frontCaption: string;
  message: string;
  messageMode: MessageMode;
  handwriting: HandwritingStroke[];
  stamp: StampDesign;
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
  layout: PostcardLayout;
  photo: PostcardPhoto | null;
  frontCaption: string;
  message: string;
  messageMode: MessageMode;
  handwriting: HandwritingStroke[];
  stamp: StampDesign;
  senderName: string;
  recipientName: string;
}
