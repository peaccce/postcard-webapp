import type { PostcardDraft } from "@/types/postcard";

export const defaultPostcardDraft: Readonly<PostcardDraft> = {
  stage: "front",
  photo: null,
  frontCaption: "",
  message: "在这里写下想说的话。",
  senderName: "",
  recipientName: "",
};
