<script setup>
import { ref } from 'vue'
import api from '../services/api'
import { useRouter } from 'vue-router'

const router = useRouter()

const title = ref('')
const description = ref('')
const startingPrice = ref(1)
const durationMinutes = ref(10)
const error = ref('')

const createItem = async () => {
  try {
    const res = await api.post('/api/items', {
      title: title.value,
      description: description.value,
      startingPrice: startingPrice.value,
      durationMinutes: durationMinutes.value
    })
    router.push(`/items/${res.data._id}`)
  } catch (err) {
    error.value = err.response?.data?.error || 'Erreur lors de la création'
  }
}
</script>

<template>
  <div class="form-wrapper">
    <h2 class="text-center mb-4">Vendre un objet</h2>
    <form @submit.prevent="createItem">
      <div class="form-group">
        <label>Titre de l'objet</label>
        <input v-model="title" type="text" required placeholder="Que mettez-vous en vente ?" />
      </div>
      <div class="form-group">
        <label>Description</label>
        <textarea v-model="description" required placeholder="Décrivez votre objet..."></textarea>
      </div>
      <div class="flex" style="gap: 1.5rem;">
        <div class="form-group" style="flex:1;">
          <label>Prix de départ (€)</label>
          <input v-model="startingPrice" type="number" min="1" required />
        </div>
        <div class="form-group" style="flex:1;">
          <label>Durée (minutes)</label>
          <input v-model="durationMinutes" type="number" min="1" required />
        </div>
      </div>
      <div class="text-error text-center mb-4" v-if="error">{{ error }}</div>
      <button class="w-full" type="submit">Lancer l'enchère</button>
    </form>
  </div>
</template>
