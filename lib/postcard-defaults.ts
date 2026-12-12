import type { PostcardDraft } from "@/types/postcard";

export const defaultPostcardDraft: Readonly<PostcardDraft> = {
  stage: "back",
  layout: "landscape",
  photo: null,
  frontCaption: "",
  message: "在这里写下想说的话。",
  messageMode: "text",
  handwriting: [],
  stamp: {
    template: "classic",
    topText: "POSTCARD",
    mainText: "24",
    bottomText: "MOMENTS",
    postmark: { applied: false, text: "想念邮局", date: "", color: "red" },
  },
  senderName: "",
  recipientName: "",
};
