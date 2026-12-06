export type PostcardStage = "front" | "back" | "preview";

export interface PostcardPhoto {
  name: string;
  objectUrl: string;
  type: string;
}

export interface PostcardDraft {
  stage: PostcardStage;
  photo: PostcardPhoto | null;
  frontCaption: string;
  message: string;
  senderName: string;
  recipientName: string;
}
