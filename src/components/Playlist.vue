<script setup>
import { computed, onMounted, ref, watch } from 'vue'

const props = defineProps({
  playlist: { type: Array, required: true },
  activeIndex: { type: Number, required: true },
})

const emit = defineEmits(['select-track', 'visualizer', 'playing-change'])
const audioElement = ref(null)
const isPlaying = ref(false)
const volume = ref(0.72)
const playbackError = ref('')
const playingIndex = ref(0)
const currentTrack = computed(() => props.playlist[playingIndex.value] || {
  title: '',
  mood: 'sad',
})

let advancing = false

watch(volume, (value) => {
  if (audioElement.value) audioElement.value.volume = value
})

onMounted(() => {
  if (audioElement.value) audioElement.value.volume = volume.value
})

function playTrack(track, index = -1) {
  if (!track?.url || !audioElement.value) return
  if (index >= 0) playingIndex.value = index
  else {
    const matchedIndex = props.playlist.findIndex((item) => item.url === track.url)
    if (matchedIndex >= 0) playingIndex.value = matchedIndex
  }
  playbackError.value = ''
  const source = new URL(track.url, document.baseURI).href
  if (audioElement.value.src !== source) {
    audioElement.value.pause()
    audioElement.value.src = source
    audioElement.value.load()
  }

  const playback = audioElement.value.play()
  isPlaying.value = true
  emit('playing-change', true)
  playback.catch((error) => {
    isPlaying.value = false
    advancing = false
    playbackError.value = `Не удалось запустить ${track.title}: ${error.name}`
    emit('playing-change', false)
    console.error('Не удалось воспроизвести аудио:', error)
  })
}

function advanceTrack() {
  if (advancing) return
  advancing = true
  const nextIndex = playingIndex.value + 1
  if (nextIndex < props.playlist.length) {
    playingIndex.value = nextIndex
    emit('select-track', nextIndex)
    playTrack(props.playlist[nextIndex], nextIndex)
    setTimeout(() => { advancing = false }, 1200)
    return
  }
  advancing = false
  isPlaying.value = false
  emit('playing-change', false)
  emit('visualizer', { level: 0, color: 0 })
}

function onTimeUpdate() {
  const audio = audioElement.value
  if (audio && !audio.paused && Number.isFinite(audio.duration) && audio.duration > 0
    && audio.currentTime >= audio.duration - 0.2) {
    advanceTrack()
  }
}

function onAudioError() {
  playbackError.value = `Не удалось прочитать файл: ${currentTrack.value.title}`
  isPlaying.value = false
  emit('playing-change', false)
}

defineExpose({ playTrack })
</script>

<template>
  <audio class="hidden-audio" ref="audioElement" @timeupdate="onTimeUpdate" @ended="advanceTrack" @error="onAudioError" />
  <Teleport to="body">
    <div v-if="isPlaying || playbackError" class="floating-player" aria-label="Плеер">
      <span class="floating-title">{{ playbackError || currentTrack.title }}</span>
      <label class="volume-control">
        <span>Громкость</span>
        <input v-model.number="volume" type="range" min="0" max="1" step="0.01" aria-label="Громкость" />
      </label>
    </div>
  </Teleport>
</template>
