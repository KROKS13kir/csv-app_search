import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // 30 секунд для больших файлов
});

export const getFileInfo = async () => {
  const response = await api.get('/info');
  return response.data;
};

export const searchData = async (query, limit = 100) => {
  const response = await api.get('/search', {
    params: { q: query, limit }
  });
  return response.data;
};

export const getData = async (page = 1, pageSize = 50) => {
  const response = await api.get('/data', {
    params: { page, page_size: pageSize }
  });
  return response.data;
};

export const uploadFile = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  
  const response = await api.post('/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};
