<script setup>
import { ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useRouter } from 'vue-router'

const auth = useAuthStore()
const router = useRouter()

const email = ref('')
const password = ref('')
const error = ref('')

const doLogin = async () => {
  try {
    await auth.login(email.value, password.value)
    router.push('/')
  } catch (err) {
    error.value = err.response?.data?.error || 'Erreur de connexion'
  }
}
</script>

<template>
  <div class="form-wrapper">
    <h2 class="text-center mb-4">Connexion</h2>
    <form @submit.prevent="doLogin">
      <div class="form-group">
        <label>Adresse Email</label>
        <input v-model="email" type="email" required placeholder="votre@email.com" />
      </div>
      <div class="form-group">
        <label>Mot de passe</label>
        <input v-model="password" type="password" required placeholder="••••••••" />
      </div>
      <div class="text-error text-center mb-4" v-if="error">{{ error }}</div>
      <button class="w-full" type="submit">Se connecter</button>
    </form>
    <p class="text-center mt-4">
      Pas de compte ? <router-link to="/register">Inscrivez-vous</router-link>
    </p>
  </div>
</template>
