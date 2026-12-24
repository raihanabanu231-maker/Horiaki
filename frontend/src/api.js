import axios from "axios";

// When run via "npm start" with the proxy set in package.json,
// relative paths like "/api/labels" are forwarded to the backend automatically.
const API_BASE = "/api/labels";

export const getLabels = () => axios.get(API_BASE);
export const getLabel = (id) => axios.get(`${API_BASE}/${id}`);
export const createLabel = (data) => axios.post(API_BASE, data);
export const updateLabel = (id, data) => axios.put(`${API_BASE}/${id}`, data);
export const deleteLabel = (id) => axios.delete(`${API_BASE}/${id}`);

export const setLabelStatus = (id, data) => axios.post(`${API_BASE}/${id}/status`, data);

export const addSplit = (id, qty) => axios.post(`${API_BASE}/${id}/split`, { qty });

// Dropdown options (Revision, BH Standard, Vendor Code, Compound Code, Country of Origin)
// live in the database and are managed through these endpoints instead of being fixed in code.
const OPTIONS_BASE = "/api/options";
export const getOptions = () => axios.get(OPTIONS_BASE);
export const addOption = (field_id, value) => axios.post(OPTIONS_BASE, { field_id, value });
export const deleteOption = (id) => axios.delete(`${OPTIONS_BASE}/${id}`);
