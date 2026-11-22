'use client';

import React, { useState, useEffect } from 'react';
import { SEDE_OPTIONS } from '@/config/sedes';
import {
  Menu,
  X,
  MapPin,
  Search,
  Bell,
  LogOut,
  Plus,
  Sun,
  Moon,
  User as UserIcon,
  ChevronDown
} from 'lucide-react';

interface MtoTopNavbarProps {
  user: {
    name?: string;
    username?: string;
    role?: string;
  } | null;
  selectedSede?: string;
  onSedeChange?: (sede: string) => void;
  searchTerm?: string;
  onSearchChange?: (search: string) => void;
  onOpenCreateTask?: () => void;
  onLogout: () => void;
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
}

export default function MtoTopNavbar({
  user,
  selectedSede = 'ALL',
  onSedeChange = () => {},
  searchTerm = '',
  onSearchChange = () => {},
  onOpenCreateTask,
  onLogout,
  mobileMenuOpen,
  onToggleMobileMenu
}: MtoTopNavbarProps) {
  const [isLightMode, setIsLightMode] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('mto-theme');
      const light = saved === 'light' || document.documentElement.classList.contains('light-clinical');
      setIsLightMode(light);
    }
  }, []);

  const toggleTheme = () => {
    const nextLight = !isLightMode;
    setIsLightMode(nextLight);
    if (typeof window !== 'undefined') {
      localStorage.setItem('mto-theme', nextLight ? 'light' : 'dark');
      if (nextLight) {
        document.documentElement.classList.add('light-clinical');
        document.documentElement.classList.remove('dark');
      } else {
        document.documentElement.classList.remove('light-clinical');
        document.documentElement.classList.add('dark');
      }
    }
  };

  const getRoleLabel = (role?: string) => {
    const r = (role || '').toUpperCase();
    if (r === 'ADMIN') return 'Administrador';
    if (r === 'VIEWER') return 'Solo lectura';
    if (r === 'CREATOR' || r === 'EDITOR') return 'Técnico / Editor';
    return role || 'Usuario';
  };

  const isViewer = (user?.role || '').toUpperCase() === 'VIEWER';

  // Initials for avatar
  const getInitials = (name?: string) => {
    if (!name) return 'US';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <header className="h-14 bg-[#1F2937]/95 backdrop-blur-md border-b border-[#374151] px-3 sm:px-5 lg:px-6 flex items-center justify-between sticky top-0 z-30 select-none no-print">
      {/* Left: Mobile button + Brand + Sede Selector + Quick Search */}
      <div className="flex items-center gap-2.5 sm:gap-4 lg:gap-6">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="lg:hidden p-2 -ml-1 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#182232] transition-colors"
          aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        {/* Brand Shield Logo */}
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#06B6D4] to-[#0891B2] flex items-center justify-center shadow-lg shadow-cyan-500/20 text-[#082F49] font-black text-sm shrink-0">
            <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L4 5V11.09C4 16.14 7.41 20.85 12 22C16.59 20.85 20 16.14 20 11.09V5L12 2Z" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-sm tracking-wide text-[#F9FAFB] leading-tight">MTO Asepsis</span>
            <span className="text-[10px] font-semibold text-[#06B6D4] tracking-wider">
              {selectedSede === 'ALL' || !selectedSede ? 'MTO • TODAS' : `MTO • ${selectedSede}`}
            </span>
          </div>
        </div>

        {/* Sede Selector Dropdown Pill */}
        <div className="hidden sm:flex items-center space-x-1.5 bg-[#111827] border border-[#374151] rounded-xl px-2.5 py-1 text-xs text-[#F9FAFB]">
          <MapPin className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />
          <span className="font-medium text-[#9CA3AF]">Sede:</span>
          <select
            value={selectedSede}
            onChange={(e) => onSedeChange(e.target.value)}
            className="bg-transparent text-[#F9FAFB] font-semibold text-xs focus:outline-none cursor-pointer pr-1"
          >
            <option value="ALL" className="bg-[#1F2937] text-[#F9FAFB]">Todas</option>
            {SEDE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-[#1F2937] text-[#F9FAFB]">
                {opt.shortLabel}
              </option>
            ))}
          </select>
        </div>

        {/* Global Fast Search bar */}
        <div className="hidden md:flex items-center bg-[#111827] border border-[#374151] rounded-xl px-3 py-1.5 text-xs text-[#F9FAFB] w-52 lg:w-64 justify-between focus-within:border-[#06B6D4] focus-within:ring-1 focus-within:ring-[#06B6D4]/25 transition-all">
          <div className="flex items-center space-x-2 w-full">
            <Search className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
            <input
              type="text"
              placeholder="Buscar..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="bg-transparent text-[#F9FAFB] text-xs placeholder-[#9CA3AF] focus:outline-none w-full"
            />
          </div>
          <kbd className="hidden lg:inline-block bg-[#1F2937] text-[10px] text-[#9CA3AF] px-1.5 py-0.5 rounded border border-[#374151] font-mono">
            Ctrl K
          </kbd>
        </div>
      </div>

      {/* Right: Theme Toggle + Action button + User Profile + Logout */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Theme Toggle: Slate Médico (Dark) <-> Clínico Claro (Light) */}
        <button
          type="button"
          onClick={toggleTheme}
          className="py-1.5 px-2.5 rounded-xl bg-[#111827] hover:bg-[#182232] border border-[#374151] text-xs font-bold text-[#F9FAFB] transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
          title={isLightMode ? 'Cambiar a Slate Médico (Oscuro)' : 'Cambiar a Clínico Claro'}
          aria-label="Cambiar tema visual"
        >
          {isLightMode ? (
            <>
              <Moon className="w-3.5 h-3.5 text-[#0891B2]" />
              <span className="hidden md:inline">Oscuro</span>
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden md:inline">Claro</span>
            </>
          )}
        </button>

        {/* Create Task Button (hidden for VIEWER solo lectura) */}
        {onOpenCreateTask && !isViewer && (
          <button
            type="button"
            onClick={onOpenCreateTask}
            className="py-1.5 px-3 sm:px-4 rounded-xl bg-[#06B6D4] hover:bg-[#22D3EE] border border-cyan-400/40 text-xs font-extrabold text-[#082F49] transition-all active:scale-95 flex items-center gap-1.5 shadow-lg shadow-cyan-500/20 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span className="hidden sm:inline">Crear nueva tarea</span>
            <span className="sm:hidden">Nueva</span>
          </button>
        )}

        {/* User Profile */}
        {user && (
          <div className="flex items-center space-x-2 pl-2 border-l border-[#374151]">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#06B6D4] to-[#0891B2] text-[#082F49] flex items-center justify-center font-extrabold text-xs shadow-md shadow-cyan-500/25 shrink-0">
              {getInitials(user.name || user.username)}
            </div>
            <div className="hidden xl:flex flex-col text-left leading-tight max-w-[140px]">
              <span className="text-xs font-semibold text-[#F9FAFB] truncate" title={user.name}>
                {user.name || user.username}
              </span>
              <span className={`text-[10px] font-semibold truncate ${
                isViewer ? 'text-amber-400' : 'text-[#9CA3AF]'
              }`}>
                {getRoleLabel(user.role)}
              </span>
            </div>
          </div>
        )}

        {/* Logout */}
        <button
          type="button"
          onClick={onLogout}
          className="p-2 rounded-xl bg-[#111827] hover:bg-rose-500/15 border border-[#374151] hover:border-rose-500/35 text-[#9CA3AF] hover:text-rose-400 transition-all active:scale-95 cursor-pointer ml-1"
          title="Cerrar Sesión"
          aria-label="Cerrar Sesión"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
