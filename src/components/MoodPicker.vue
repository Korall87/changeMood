<script setup>
defineProps({
  label: { type: String, required: true },
  side: { type: String, required: true },
  modelValue: { type: String, required: true },
  moods: { type: Array, required: true },
  shakeKey: { type: String, default: '' },
})

defineEmits(['update:modelValue'])
</script>

<template>
  <div>
    <p class="field-label">{{ label }}</p>
    <div class="mood-grid">
      <button
        v-for="mood in moods"
        :key="mood.id"
        class="mood-card"
        :class="{ selected: modelValue === mood.id }"
        :aria-pressed="modelValue === mood.id"
        @click="$emit('update:modelValue', mood.id)"
      >
        <span class="mood-emoji" :class="{ shake: shakeKey === `${side}:${mood.id}` }">{{ mood.emoji }}</span>
        <span class="mood-name">{{ mood.label }}</span>
      </button>
    </div>
  </div>
</template>
