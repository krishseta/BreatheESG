import axios from 'axios'

const api = axios.create({
  baseURL: '/api'
})

// In a real app we'd attach the JWT token here using an interceptor
export default api
