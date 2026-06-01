<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import api from '../services/api'
import { getSocket } from '../services/socket'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const item = ref(null)
const bids = ref([])
const bidAmount = ref(0)
const error = ref('')
const timeLeft = ref('')

let socket
let timer

const getOwnerId = (ownerId) => {
  if (!ownerId) return null
  if (typeof ownerId === 'string') return ownerId
  if (typeof ownerId === 'object' && ownerId.$oid) return ownerId.$oid
  return null
}

const isOwner = () => {
  return getOwnerId(item.value?.ownerId) === auth.user?.id
}

const updateCountdown = () => {
  if (!item.value || item.value.status === 'ended') {
    timeLeft.value = 'Terminé'
    return
  }
  const diff = new Date(item.value.endsAt) - new Date()
  if (diff <= 0) {
    timeLeft.value = 'Expiration en cours...'
    return
  }
  const m = Math.floor(diff / 60000)
  const s = Math.floor((diff % 60000) / 1000)
  timeLeft.value = `${m}m ${s}s`
}

onMounted(async () => {
  const id = route.params.id
  
  // load item
  const resItem = await api.get(`/api/items/${id}`)
  item.value = resItem.data
  bidAmount.value = item.value.currentPrice + 1

  // load bids
  const resBids = await api.get(`/api/items/${id}/bids`)
  bids.value = resBids.data

  socket = getSocket()
  socket.emit('join-item', id)
  
  socket.on('new-bid', (bid) => {
    bids.value.unshift(bid)
    if (item.value) {
      item.value.currentPrice = bid.amount
      item.value.currentBidder = bid.bidder
    }
  })

  socket.on('bid-rejected', (data) => {
    error.value = `Enchère rejetée : ${data.reason}`
    setTimeout(() => error.value = '', 5000)
  })

  socket.on('auction-ended', (data) => {
    if (item.value && item.value._id === data.itemId) {
      item.value.status = 'ended'
      item.value.winner = data.winner
      updateCountdown()
      alert(`Enchère terminée ! Gagnant : ${data.winner || 'Aucun'}`)
    }
  })

  timer = setInterval(updateCountdown, 1000)
  updateCountdown()
})

onUnmounted(() => {
  clearInterval(timer)
  if (socket) {
    socket.emit('leave-item', route.params.id)
    socket.off('new-bid')
    socket.off('bid-rejected')
    socket.off('auction-ended')
  }
})

const placeBid = () => {
  error.value = ''
  socket.emit('place-bid', {
    itemId: item.value._id,
    amount: bidAmount.value
  })
}

const deleteItem = async () => {
  if (confirm("Êtes-vous sûr de vouloir supprimer cette enchère ?")) {
    try {
      await api.delete(`/api/items/${item.value._id}`)
      router.push('/')
    } catch(err) {
      alert("Impossible de supprimer")
    }
  }
}
</script>

<template>
  <div v-if="item" style="display:flex; gap:2rem; flex-wrap:wrap;">
    
    <!-- Colonne Principale -->
    <div style="flex:2; min-width:300px;">
      <div class="card mb-4" style="padding: 2rem;">
        <div style="display:flex; justify-content:space-between; align-items:center;" class="mb-4">
          <h2 style="margin:0; font-size:2rem;">{{ item.title }}</h2>
          <span :class="['badge', item.status === 'active' ? 'active-badge' : 'ended-badge']" style="font-size:0.9rem;">
            {{ item.status === 'active' ? 'En cours' : 'Terminée' }}
          </span>
        </div>
        <p style="font-size:1.1rem; line-height:1.7; margin-bottom:2rem;">{{ item.description }}</p>
        
        <div style="display:flex; gap:2rem; background:var(--bg-color); padding:1.5rem; border-radius:var(--radius-lg);">
          <div>
            <div style="font-size:0.85rem; color:var(--text-muted); text-transform:uppercase; font-weight:600; letter-spacing:0.5px;">Temps restant</div>
            <div style="font-size:1.4rem; font-weight:700; font-family:monospace; color:var(--text-main);">{{ timeLeft }}</div>
          </div>
          <div>
            <div style="font-size:0.85rem; color:var(--text-muted); text-transform:uppercase; font-weight:600; letter-spacing:0.5px;">Prix courant</div>
            <div style="font-size:1.4rem; font-weight:700; color:var(--primary);">{{ item.currentPrice }} €</div>
            <div style="font-size:0.9rem;" v-if="item.currentBidder">Meilleur : <b>{{ item.currentBidder }}</b></div>
            <div style="font-size:0.9rem; color:var(--text-muted)" v-else>Soyez le premier à miser !</div>
          </div>
        </div>

        <!-- Suppression par le créateur -->
        <div class="mt-4" v-if="item.status === 'ended' && isOwner()">
           <button class="danger w-full" @click="deleteItem" style="margin-top:1rem;">Supprimer l'enchère</button>
        </div>
      </div>
    </div>

    <!-- Panneau Enchères -->
    <div style="flex:1; min-width:300px;">
      
      <!-- Box Surenchérir -->
      <div class="card mb-4" v-if="item.status === 'active' && auth.token && !isOwner()">
        <h3 class="mb-4">Surenchérir</h3>
        <div class="flex" style="flex-direction:column; gap:1rem;">
          <input type="number" v-model="bidAmount" :min="item.currentPrice + 1" style="font-size:1.2rem; padding:1rem; text-align:center;" />
          <button class="w-full" style="padding:1rem; font-size:1.1rem;" @click="placeBid">Miser {{ bidAmount }} €</button>
        </div>
        <div v-if="error" class="text-error text-center mt-4 p-2" style="background:#fee2e2; border-radius:6px;">{{ error }}</div>
      </div>
      <div class="card mb-4 text-center" v-else-if="item.status === 'active' && !auth.token">
        <p class="mb-4">Vous devez être connecté pour participer à cette enchère.</p>
        <router-link to="/login"><button class="w-full">Se connecter</button></router-link>
      </div>
      
      <!-- Historique des mises -->
      <div class="card">
        <h3>Dernières offres</h3>
        <div v-if="bids.length === 0" style="color:var(--text-light); text-align:center; padding:1rem;">Aucune offre pour le moment.</div>
        <ul style="list-style:none; padding:0; margin:0;" v-else>
          <li v-for="bid in bids" :key="bid._id" style="padding:0.75rem 0; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center;">
            <div>
              <span style="font-weight:600;">{{ bid.bidder }}</span><br/>
              <small style="color:var(--text-light)">{{ new Date(bid.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', second:'2-digit'}) }}</small>
            </div>
            <div style="font-weight:700; color:var(--text-main);">{{ bid.amount }} €</div>
          </li>
        </ul>
      </div>

    </div>
  </div>
  <div class="text-center" v-else style="padding:4rem; color:var(--text-muted); font-size:1.2rem;">
    Chargement de l'enchère...
  </div>
</template>
