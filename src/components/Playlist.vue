<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { moods } from '../data/moods.js'

const props = defineProps({
  playlist: { type: Array, required: true },
  activeIndex: { type: Number, required: true },
})
const emit = defineEmits(['select-track', 'visualizer', 'playing-change'])
const audioElement = ref(null)
const isPlaying = ref(false)
const volume = ref(0.72)
const position = ref(0)
const duration = ref(0)
const playbackError = ref('')
const currentTrack = computed(() => props.playlist[props.activeIndex])
let context, analyser, source, frame, frequency

watch(volume, (value) => {
  if (audioElement.value) audioElement.value.volume = value
})
onMounted(() => {
  audioElement.value.volume = volume.value
})

function updatePlaying(value) {
  isPlaying.value = value
  emit('playing-change', value)
  if (!value) {
    cancelAnimationFrame(frame)
    emit('visualizer', { level: 0, color: 0 })
  }
}

function visualize() {
  if (!isPlaying.value || !analyser) return
  analyser.getByteFrequencyData(frequency)
  const bass = frequency.slice(0, 12).reduce((sum, value) => sum + value, 0) / (12 * 255)
  emit('visualizer', { level: bass, color: Math.round(bass * 45) })
  frame = requestAnimationFrame(visualize)
}

function startVisualizer() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    if (!context) {
      context = new AudioContextClass()
      analyser = context.createAnalyser()
      analyser.fftSize = 256
      frequency = new Uint8Array(analyser.frequencyBinCount)
      source = context.createMediaElementSource(audioElement.value)
      source.connect(analyser)
      analyser.connect(context.destination)
    }
    if (context.state === 'suspended') context.resume().catch(() => {})
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(visualize)
  } catch {
    // Playback remains available when audio analysis is unsupported.
  }
}

function resetPlayer() {
  audioElement.value.pause()
  audioElement.value.removeAttribute('src')
  audioElement.value.load()
  position.value = 0
  duration.value = 0
  playbackError.value = ''
  updatePlaying(false)
}

async function playTrack(track, index) {
  if (!track?.url) {
    resetPlayer()
    emit('select-track', index)
    playbackError.value = 'Для этого настроения добавьте аудиофайл.'
    return
  }
  const audio = audioElement.value
  if (!audio) return
  emit('select-track', index)
  playbackError.value = ''
  const url = new URL(track.url, document.baseURI).href
  if (audio.src !== url) {
    audio.src = url
    position.value = 0
    duration.value = 0
  }
  startVisualizer()
  try {
    await audio.play()
  } catch (error) {
    if (error.name !== 'AbortError') {
      playbackError.value = 'Не удалось запустить трек. Нажмите «Играть» или проверьте файл.'
      updatePlaying(false)
    }
  }
}

function toggle() {
  if (isPlaying.value) audioElement.value.pause()
  else playTrack(currentTrack.value, props.activeIndex)
}
function move(offset) {
  const index = props.activeIndex + offset
  if (index >= 0 && index < props.playlist.length) playTrack(props.playlist[index], index)
}
function seek(event) {
  if (duration.value) audioElement.value.currentTime = Number(event.target.value)
}
function timeLabel(seconds) {
  const value = Number.isFinite(seconds) ? Math.floor(seconds) : 0
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`
}
function moodLabel(id) {
  return moods.find((mood) => mood.id === id)?.label || ''
}
function onError() {
  if (!audioElement.value?.getAttribute('src')) return
  playbackError.value = 'Не удалось прочитать аудиофайл.'
  updatePlaying(false)
}
onUnmounted(() => {
  cancelAnimationFrame(frame)
  if (context) context.close().catch(() => {})
})
defineExpose({ playTrack, resetPlayer })
</script>

<template>
  <audio
    ref="audioElement"
    class="hidden-audio"
    @play="updatePlaying(true)"
    @pause="updatePlaying(false)"
    @ended="props.activeIndex + 1 < props.playlist.length ? move(1) : updatePlaying(false)"
    @timeupdate="position = audioElement.currentTime"
    @loadedmetadata="duration = Number.isFinite(audioElement.duration) ? audioElement.duration : 0"
    @error="onError"
  />
  <section class="playlist-wrap" aria-label="Музыкальный маршрут">
    <div class="playlist-head">
      <div>
        <h2 class="playlist-title">Твой плейлист</h2>
        <p class="playlist-sub">Музыкальный маршрут по настроениям</p>
      </div>
      <span class="track-count">Треков: {{ playlist.length }}</span>
    </div>
    <div class="player-panel">
      <div class="now-label">СЕЙЧАС В ПЛЕЙЛИСТЕ</div>
      <div class="track-name">{{ currentTrack?.title }}</div>
      <div class="player-controls">
        <button :disabled="activeIndex === 0" @click="move(-1)">Назад</button>
        <button class="play-button" @click="toggle">{{ isPlaying ? 'Пауза' : 'Играть' }}</button>
        <button :disabled="activeIndex >= playlist.length - 1" @click="move(1)">Далее</button>
        <label class="main-volume"><span>Громкость</span>
          <input v-model.number="volume" type="range" min="0" max="1" step="0.01" />
        </label>
      </div>
      <div class="audio-progress">
        <span>{{ timeLabel(position) }}</span>
        <input aria-label="Позиция воспроизведения" type="range" min="0" :max="duration || 1"
          step="0.1" :value="position" :disabled="!duration" @input="seek" />
        <span>{{ timeLabel(duration) }}</span>
      </div>
      <p v-if="playbackError" class="audio-error" role="alert">{{ playbackError }}</p>
    </div>
    <div class="track-list">
      <button v-for="(track, index) in playlist" :key="track.mood" class="track-row"
        :class="{ active: activeIndex === index }" @click="playTrack(track, index)">
        <span class="track-num">{{ index + 1 }}</span>
        <span class="mini-cover" :style="{ background: `linear-gradient(135deg, ${track.cover?.[0]}, ${track.cover?.[1]})` }">♫</span>
        <span class="track-copy"><span class="row-name">{{ track.title }}</span>
          <span class="row-artist">{{ track.url ? track.artist : 'Аудиофайл отсутствует' }}</span></span>
        <span class="row-mood">{{ moodLabel(track.mood) }}</span>
      </button>
    </div>
  </section>
</template>
