<script setup>
import { useAuthStore } from './stores/auth'
import { useRouter } from 'vue-router'

const auth = useAuthStore()
const router = useRouter()

const logout = () => {
  auth.logout()
  router.push('/login')
}
</script>

<template>
  <nav class="navbar">
    <router-link to="/" class="nav-brand">BidNow</router-link>
    <div class="nav-links">
      <router-link to="/">Accueil</router-link>
      <router-link to="/items/new" v-if="auth.token">Vendre un objet</router-link>
      
      <div v-if="auth.token" class="auth-buttons">
        <span><b style="color:var(--text-main)">{{ auth.user?.username }}</b></span>
        <button class="btn-logout" @click="logout">Déconnexion</button>
      </div>
      <div v-else class="auth-buttons">
        <router-link to="/login">Connexion</router-link>
        <router-link to="/register">Inscription</router-link>
      </div>
    </div>
  </nav>

  <main class="container">
    <router-view />
  </main>
</template>

<style>
/* CSS in style.css */
</style>
