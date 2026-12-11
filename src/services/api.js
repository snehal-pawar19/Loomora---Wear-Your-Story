import axios from 'axios';

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const normalizedApiUrl = configuredApiUrl
  ? configuredApiUrl.replace(/\/+$/, '')
  : import.meta.env.PROD
    ? 'https://loomora-wear-your-story.onrender.com/api'
    : '/api';
const apiBaseUrl = /\/api$/i.test(normalizedApiUrl)
  ? normalizedApiUrl
  : `${normalizedApiUrl}/api`;

if (import.meta.env.PROD && !/^https:\/\//i.test(apiBaseUrl)) {
  throw new Error('VITE_API_URL must use HTTPS in production.');
}

const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 10000,
});

export function setAuthToken(token) {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
}

export function getApiError(error) {
  if (error.response?.data?.error) return error.response.data.error;
  if (!error.response) return 'Unable to connect to the Loomora server. Please try again.';
  return error.message || 'The request could not be completed.';
}

export default api;
