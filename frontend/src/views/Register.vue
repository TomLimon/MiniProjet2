<script setup>
import { ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useRouter } from 'vue-router'

const auth = useAuthStore()
const router = useRouter()

const username = ref('')
const email = ref('')
const password = ref('')
const error = ref('')

const doRegister = async () => {
  try {
    await auth.register(username.value, email.value, password.value)
    router.push('/')
  } catch (err) {
    error.value = err.response?.data?.error || 'Erreur d\'inscription'
  }
}
</script>

<template>
  <div class="form-wrapper">
    <h2 class="text-center mb-4">Créer un compte</h2>
    <form @submit.prevent="doRegister">
      <div class="form-group">
        <label>Nom d'utilisateur</label>
        <input v-model="username" type="text" required placeholder="Ex: eikow" />
      </div>
      <div class="form-group">
        <label>Adresse Email</label>
        <input v-model="email" type="email" required placeholder="votre@email.com" />
      </div>
      <div class="form-group">
        <label>Mot de passe</label>
        <input v-model="password" type="password" required placeholder="••••••••" />
      </div>
      <div class="text-error text-center mb-4" v-if="error">{{ error }}</div>
      <button class="w-full" type="submit">S'inscrire</button>
    </form>
    <p class="text-center mt-4">
      Déjà inscrit ? <router-link to="/login">Connectez-vous</router-link>
    </p>
  </div>
</template>
