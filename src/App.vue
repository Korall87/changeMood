<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from "vue";
import MoodPicker from "./components/MoodPicker.vue";
import Playlist from "./components/Playlist.vue";
import { createPlaylist, moods } from "./data/moods.js";

const fromMood = ref("sad");
const toMood = ref("calm");
const playlist = ref([]);
const activeIndex = ref(0);
const uploadedTracks = ref([]);
const uploadMood = ref("fear");
const bundledTracks = ref([]);
const playlistPlayer = ref(null);
const musicReady = ref(false);
const audioLevel = ref(0);
const audioColor = ref(0);
const musicPlaying = ref(false);
const selectionHint = ref("");
const shakeKey = ref("");
let shakeTimer;

const currentMood = computed(() => {
  return moods.find((mood) => mood.id === fromMood.value) || moods[0];
});
const missingMusic = computed(() =>
  moods.filter(
    (mood) => ![...bundledTracks.value, ...uploadedTracks.value].some((track) => track.mood === mood.id),
  ),
);

const themeStyle = computed(() => ({
  "--tone-a": currentMood.value.a,
  "--tone-b": currentMood.value.b,
  "--glow": currentMood.value.glow,
  "--pulse": audioLevel.value,
  "--music-shift": `${audioColor.value}deg`,
}));

function moodLabel(id) {
  return moods.find((mood) => mood.id === id)?.label || "";
}

function selectMood(side, moodId) {
  if (side === "from") {
    fromMood.value = moodId;
    if (moodId === toMood.value) {
      const alternatives = moods.filter((mood) => mood.id !== moodId);
      toMood.value =
        alternatives[Math.floor(Math.random() * alternatives.length)].id;
    }
    selectionHint.value = "";
    shakeKey.value = "";
    clearTimeout(shakeTimer);
    return;
  }

  if (moodId === fromMood.value) {
    selectionHint.value =
      "Выбери другое настроение — начальное и желаемое должны отличаться.";
    shakeKey.value = `${side}:${moodId}`;
    clearTimeout(shakeTimer);
    shakeTimer = setTimeout(() => {
      shakeKey.value = "";
    }, 600);
    return;
  }

  toMood.value = moodId;
  selectionHint.value = "";
  shakeKey.value = "";
  clearTimeout(shakeTimer);
}

function findMp3Start(bytes) {
  for (let index = 0; index < bytes.length - 2; index += 1) {
    const isId3 =
      bytes[index] === 0x49 &&
      bytes[index + 1] === 0x44 &&
      bytes[index + 2] === 0x33;
    const isMpegFrame =
      bytes[index] === 0xff && (bytes[index + 1] & 0xe0) === 0xe0;
    if (isId3 || isMpegFrame) return index;
  }
  return -1;
}

async function makePlaylist() {
  const route = createPlaylist(fromMood.value, toMood.value);
  if (!route.length) {
    selectionHint.value =
      "Выбери разные настроения для начала и конца маршрута.";
    return;
  }
  playlist.value = route.map((track) => ({
    ...track,
    ...uploadedTracks.value.find((item) => item.mood === track.mood)
      ?? bundledTracks.value.find((item) => item.mood === track.mood),
    cover: moods.find((mood) => mood.id === track.mood).cover,
  }));
  activeIndex.value = 0;
  await nextTick();
  playlistPlayer.value?.resetPlayer();
  const missing = playlist.value.filter((track) => !track.url);
  selectionHint.value = missing.length
    ? `Для маршрута нужны файлы: ${missing.map((track) => `public/music/${track.mood}/track-01.mp3`).join(", ")}. Добавь их или выбери свои треки.`
    : "";
  if (playlist.value[0]?.url)
    playlistPlayer.value?.playTrack(playlist.value[0], 0);
}

onMounted(async () => {
  const placeholders = moods.map((mood) => ({
    title: `${mood.label} · трек 1`,
    artist: "Локальная музыка",
    mood: mood.id,
    url: `/music/${mood.id}/track-01.mp3`,
  }));
  const foundTracks = await Promise.all(
    placeholders.map(async (track) => {
      try {
        const response = await fetch(track.url, { method: "HEAD" });
        if (
          !response.ok ||
          !response.headers.get("content-type")?.startsWith("audio/")
        )
          return null;

        const sampleResponse = await fetch(track.url, {
          headers: { Range: "bytes=0-1023" },
        });
        const sample = new Uint8Array(await sampleResponse.arrayBuffer());
        const audioStart = findMp3Start(sample);
        if (audioStart < 0) return null;

        if (audioStart === 0) return track;

        // Some downloads contain a short server notice before the actual MP3 stream.
        const fullResponse = await fetch(track.url);
        const file = await fullResponse.blob();
        const cleanAudio = file.slice(audioStart, file.size, "audio/mpeg");
        return {
          ...track,
          url: URL.createObjectURL(cleanAudio),
          objectUrl: true,
        };
      } catch {
        return null;
      }
    }),
  );
  bundledTracks.value = foundTracks.filter(Boolean);
  musicReady.value = true;
});

function addAudioFiles(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const previous = uploadedTracks.value.find((track) => track.mood === uploadMood.value);
  if (previous) URL.revokeObjectURL(previous.url);
  uploadedTracks.value = [...uploadedTracks.value.filter((track) => track.mood !== uploadMood.value), {
    title: file.name.replace(/\.[^.]+$/, ""),
    artist: "Ваш файл",
    mood: uploadMood.value,
    url: URL.createObjectURL(file),
  }];
  event.target.value = "";
  if (playlist.value.length) makePlaylist();
}

function setVisualizer({ level, color }) {
  audioLevel.value = level;
  audioColor.value = color;
}

function setMusicPlaying(value) {
  musicPlaying.value = value;
}

onUnmounted(() => {
  clearTimeout(shakeTimer);
  uploadedTracks.value.forEach((track) => URL.revokeObjectURL(track.url));
  bundledTracks.value
    .filter((track) => track.objectUrl)
    .forEach((track) => URL.revokeObjectURL(track.url));
});
</script>

<template>
  <div
    id="mood-app"
    :class="{ 'music-playing': musicPlaying }"
    :style="themeStyle"
  >
    <div class="shell">
      <header class="topbar"></header>

      <main>
        <section class="intro">
          <p class="eyebrow">Твое настроение — это путь</p>
          <h1>Почувствуй себя<br /><span>по-новому.</span></h1>
          <p class="intro-copy">
            Выбери, что чувствуешь сейчас, и куда хочешь прийти. Мы соберем
            музыкальный маршрут, который мягко проведет тебя от одного состояния
            к другому.
          </p>
        </section>

        <section aria-label="Настройка музыкального маршрута">
          <div class="journey">
            <MoodPicker
              :model-value="fromMood"
              label="Сейчас я чувствую"
              side="from"
              :moods="moods"
              :shake-key="shakeKey"
              @update:model-value="selectMood('from', $event)"
            />
            <div class="middle-arrow" aria-hidden="true">→</div>
            <MoodPicker
              :model-value="toMood"
              label="А хочу прийти к"
              side="to"
              :moods="moods"
              :shake-key="shakeKey"
              @update:model-value="selectMood('to', $event)"
            />
          </div>
          <p v-if="selectionHint" class="selection-hint" role="alert">
            {{ selectionHint }}
          </p>
          <button
            class="make-button"
            :disabled="!musicReady"
            @click="makePlaylist"
          >
            {{ musicReady ? "Составить мой плейлист" : "Проверяем музыку…" }}
            <span aria-hidden="true">↗</span>
          </button>
          <div class="upload-controls">
            <label>Настроение трека
              <select v-model="uploadMood">
                <option v-for="mood in moods" :key="mood.id" :value="mood.id">{{ mood.label }}</option>
              </select>
            </label>
            <label class="upload-button">
              Добавить свой трек
              <input type="file" accept="audio/*,.mp3" @change="addAudioFiles" />
            </label>
          </div>
          <p class="upload-note">Файл остаётся на устройстве и доступен до обновления страницы.</p>
          <p v-if="musicReady && missingMusic.length" class="music-warning">
            Не удалось распознать MP3 для настроения:
            {{ missingMusic.map((mood) => mood.label).join(", ") }}. Проверь имя
            и содержимое файла в папке public/music.
          </p>
        </section>

        <div v-show="playlist.length">
          <Playlist
            ref="playlistPlayer"
            :playlist="playlist"
            :active-index="activeIndex"
            @select-track="activeIndex = $event"
            @visualizer="setVisualizer"
            @playing-change="setMusicPlaying"
          />
        </div>
      </main>

      <footer class="footer"></footer>
    </div>
  </div>
</template>
