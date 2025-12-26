import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export const API_URL = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Format number with commas for Arabic display
export function formatNumber(num) {
  if (num === null || num === undefined) return '0';
  return new Intl.NumberFormat('ar-IQ').format(num);
}

// Format currency (Iraqi Dinar)
export function formatCurrency(amount) {
  if (amount === null || amount === undefined) return '0 د.ع';
  return `${formatNumber(amount)} د.ع`;
}

// Format date in Arabic
export function formatDate(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('ar-IQ', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}

// Format date and time in Arabic
export function formatDateTime(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('ar-IQ', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

// Get status badge class
export function getStatusClass(status) {
  switch (status) {
    case 'active':
      return 'bg-emerald-100 text-emerald-700 border-emerald-200';
    case 'vacation':
      return 'bg-amber-100 text-amber-700 border-amber-200';
    case 'absent':
      return 'bg-rose-100 text-rose-700 border-rose-200';
    default:
      return 'bg-stone-100 text-stone-600 border-stone-200';
  }
}

// Get status text in Arabic
export function getStatusText(status) {
  switch (status) {
    case 'active':
      return 'مداوم';
    case 'vacation':
      return 'إجازة';
    case 'absent':
      return 'غائب';
    default:
      return status;
  }
}

// Get category text in Arabic
export function getCategoryText(category) {
  const categories = {
    fuel: 'وقود',
    maintenance: 'صيانة',
    rent: 'إيجار',
    credit: 'رصيد',
    other: 'أخرى',
  };
  return categories[category] || category;
}

// Get finance type text
export function getFinanceTypeText(type) {
  return type === 'bonus' ? 'مكافأة' : 'خصم';
}

// Get finance type class
export function getFinanceTypeClass(type) {
  return type === 'bonus' 
    ? 'bg-emerald-100 text-emerald-700' 
    : 'bg-rose-100 text-rose-700';
}

// Generate driver initials
export function getInitials(name) {
  if (!name) return '؟';
  const parts = name.split(' ');
  if (parts.length >= 2) {
    return parts[0][0] + parts[1][0];
  }
  return name.substring(0, 2);
}

// Storage helpers
export function getToken() {
  return localStorage.getItem('token');
}

export function setToken(token) {
  localStorage.setItem('token', token);
}

export function removeToken() {
  localStorage.removeItem('token');
}

export function getUser() {
  const user = localStorage.getItem('user');
  return user ? JSON.parse(user) : null;
}

export function setUser(user) {
  localStorage.setItem('user', JSON.stringify(user));
}

export function removeUser() {
  localStorage.removeItem('user');
}

// Check if user is admin
export function isAdmin() {
  const user = getUser();
  return user?.role === 'admin';
}

// API helper with auth
export async function apiRequest(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    removeToken();
    removeUser();
    window.location.href = '/login';
    throw new Error('انتهت صلاحية الجلسة');
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || 'حدث خطأ');
  }

  return response.json();
}

// Rank helper
export function getRankBadge(rank) {
  if (rank === 1) return { text: '🥇', class: 'rank-1' };
  if (rank === 2) return { text: '🥈', class: 'rank-2' };
  if (rank === 3) return { text: '🥉', class: 'rank-3' };
  return { text: `#${rank}`, class: '' };
}
