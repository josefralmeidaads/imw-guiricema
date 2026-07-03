import axios from 'axios'

/**
 * Instância única do cliente HTTP para a API pública. Sem auth — este app
 * só consome rotas públicas de leitura (`/posts`, `/carousel-images`).
 */
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
})
