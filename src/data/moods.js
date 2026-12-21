export const moods = [
  {
    id: "sad",
    label: "Грустный",
    emoji: "☁️",
    a: "#202c3b",
    b: "#344b57",
    glow: "#8398a8",
    cover: ["#607985", "#34424d"],
  },
  {
    id: "calm",
    label: "Спокойный",
    emoji: "🌿",
    a: "#263b38",
    b: "#4a5b4e",
    glow: "#9fb294",
    cover: ["#82977d", "#46564f"],
  },
  {
    id: "excited",
    label: "Взволнованный / злой",
    emoji: "⚡",
    a: "#482b30",
    b: "#773e3b",
    glow: "#e29c75",
    cover: ["#cc8866", "#784750"],
  },
];

export const songs = {
  sad: { title: "Holocene", artist: "Bon Iver", mood: "sad" },
  calm: { title: "Sunset Lover", artist: "Petit Biscuit", mood: "calm" },
  excited: { title: "Intro", artist: "The xx", mood: "excited" },
};

const moodOrder = ["sad", "calm", "excited"];

export function createPlaylist(fromMood, toMood) {
  const startIndex = moodOrder.indexOf(fromMood);
  const endIndex = moodOrder.indexOf(toMood);

  if (startIndex < 0 || endIndex < 0 || startIndex === endIndex) return [];

  const step = startIndex < endIndex ? 1 : -1;
  const playlist = [];

  for (
    let index = startIndex;
    step > 0 ? index <= endIndex : index >= endIndex;
    index += step
  ) {
    const mood = moodOrder[index];
    playlist.push(songs[mood]);
  }

  return playlist;
}
