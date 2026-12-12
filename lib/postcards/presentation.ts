import type { PostcardLayout } from "@/types/postcard";

export const POSTCARD_MESSAGE_CHARACTERS: Record<PostcardLayout, number> = {
  landscape: 18,
  portrait: 26,
};

const PROHIBITED_LINE_START = new Set(Array.from("，。！？；：、）》」』】〕〉…—～·,.!?;:)]}%"));
const PROHIBITED_LINE_END = new Set(Array.from("（《「『【〔〈([{“‘"));

export function wrapPostcardMessage(
  value: string,
  layout: PostcardLayout,
  maximumLines = 10,
  charactersPerLine = POSTCARD_MESSAGE_CHARACTERS[layout],
) {
  const lines: string[] = [];
  const maxCharacters = charactersPerLine;

  for (const paragraph of value.split("\n")) {
    const characters = Array.from(paragraph);
    if (characters.length === 0) lines.push("");
    let start = 0;
    while (start < characters.length) {
      let end = Math.min(start + maxCharacters, characters.length);
      if (end < characters.length) {
        while (end > start + 1 && PROHIBITED_LINE_START.has(characters[end])) end -= 1;
        while (end > start + 1 && PROHIBITED_LINE_END.has(characters[end - 1])) end -= 1;
      }
      lines.push(characters.slice(start, end).join(""));
      start = end;
    }
  }

  return lines.slice(0, maximumLines);
}
