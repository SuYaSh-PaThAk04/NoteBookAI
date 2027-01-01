import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  withCredentials: true,
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token && token !== "undefined" && token !== "null") {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("accessToken");
    }
    return Promise.reject(error);
  }
);

const getErrorMessage = (error, fallback) =>
  error.response?.data?.message || error.message || fallback;

export const uploadFile = async (file) => {
  const formData = new FormData();
  formData.append("pdf", file);
  const response = await API.post("/upload", formData);
  return response.data;
};

export const getAnswer = async (query) => {
  const response = await API.post("/retrieve", { query });
  return response.data;
};

export const summarizeSources = async () => {
  const response = await API.post("/summarize");
  return response.data;
};

export const getUploadedFiles = async () => {
  const response = await API.get("/getFiles");
  return response.data;
};

export const uploadYoutubeLink = async (url) => {
  const response = await API.post("/youtubeindex", { url });
  return response.data;
};

export const deleteUploadedItem = async (id, type) => {
  const response = await API.post("/deleteItem", { id, type });
  return response.data;
};

export const indexText = async (text) => {
  const response = await API.post("/indexText", { text });
  return response.data;
};

export const indexWebsite = async (webUrl) => {
  const response = await API.post("/uploadWeb", { webUrl });
  return response.data;
};

export const reset = async () => {
  const response = await API.post("/reset");
  return response.data;
};

export const login = async (email, password) => {
  const res = await API.post("/login", { email, password });
  return res;
};

export const signup = async (email, username, password) => {
  const res = await API.post("/register", { email, username, password });
  return res;
};

export const checkAuth = async () => {
  const res = await API.get("/checkAuth");
  return res;
};

export { getErrorMessage };
