<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import api from '../services/api'
import { getSocket } from '../services/socket'

const items = ref([])
const filter = ref('active')

const fetchItems = async () => {
  const res = await api.get(`/api/items?status=${filter.value}`)
  items.value = res.data
}

let socket

onMounted(() => {
  fetchItems()
  socket = getSocket()
  
  socket.on('item-updated', (update) => {
    // met à jour la liste ou relance fetch
    const item = items.value.find(i => i._id === update.itemId)
    if (item) {
      item.currentPrice = update.currentPrice
      item.currentBidder = update.currentBidder
      item.status = update.status
      
      // enlever de la liste s'il ne match plus le filtre
      if (item.status !== filter.value) {
        items.value = items.value.filter(i => i._id !== update.itemId)
      }
    } else {
      // maybe an item became active/ended?
      fetchItems()
    }
  })
})

onUnmounted(() => {
  if (socket) {
    socket.off('item-updated')
  }
})
</script>

<template>
  <div>
    <div style="display:flex; justify-content:space-between; align-items:center;" class="mb-4">
      <h2>Liste des Enchères</h2>
      <div class="flex">
        <button :class="filter === 'active' ? '' : 'secondary'" @click="filter = 'active'; fetchItems()">Actives</button>
        <button :class="filter === 'ended' ? '' : 'secondary'" @click="filter = 'ended'; fetchItems()">Terminées</button>
      </div>
    </div>
    
    <div v-if="items.length === 0" class="card text-center" style="color:var(--text-muted)">Aucune enchère trouvée dans cette catégorie.</div>
    <div class="flex" style="flex-wrap: wrap;">
      <div v-for="item in items" :key="item._id" class="card" style="flex: 1 1 calc(50% - 1rem); min-width:300px;">
        <div style="display:flex;justify-content:space-between;">
          <h3 style="margin-bottom:0.5rem;"><router-link :to="`/items/${item._id}`">{{ item.title }}</router-link></h3>
          <span :class="['badge', item.status === 'active' ? 'active-badge' : 'ended-badge']">{{ item.status === 'active' ? 'En cours' : 'Terminée' }}</span>
        </div>
        <p style="font-size:0.95rem;">{{ item.description.length > 80 ? item.description.substring(0,80) + '...' : item.description }}</p>
        <div style="background:var(--bg-color); padding: 1rem; border-radius:var(--radius); margin-bottom:1rem;">
          <div style="font-size:0.85rem; color:var(--text-muted); text-transform:uppercase; font-weight:600;">Prix courant</div>
          <div style="font-size:1.5rem; font-weight:700; color:var(--primary); margin-bottom:0.25rem;">{{ item.currentPrice }} €</div>
          <div style="font-size:0.9rem;" v-if="item.currentBidder">Dernière mise par <b>{{ item.currentBidder }}</b></div>
          <div style="font-size:0.9rem; color:var(--text-muted)" v-else>Soyez le premier à miser !</div>
        </div>
        <router-link :to="`/items/${item._id}`" style="display:block;">
          <button class="w-full secondary" style="justify-content:center;">Voir l'enchère</button>
        </router-link>
      </div>
    </div>
  </div>
</template>
