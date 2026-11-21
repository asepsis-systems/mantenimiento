'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { SEDE_OPTIONS, normalizeSede, formatSedeName } from '@/config/sedes';
import { 
  Plus,
  LogOut, 
  User as UserIcon, 
  AlertCircle,
  CheckCircle,
  Search,
  Calendar,
  RotateCcw,
  Edit2,
  Trash2,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  TrendingUp,
  ClipboardList,
  CheckCircle2,
  AlertTriangle,
  ArrowUpDown,
  ChevronUp,
  ChevronDown,
  Check,
  X,
  Clock,
  LayoutDashboard,
  Eye,
  Paperclip,
  SlidersHorizontal,
  FileText,
  Download,
  Wrench,
  MapPin
} from 'lucide-react';

import { TaskModal } from '@/components/TaskModal';
import { TaskForm } from '@/components/TaskForm';
import MtoTopNavbar from '@/components/MtoTopNavbar';
import MtoSidebar from '@/components/MtoSidebar';
import MtoLoadingScreen from '@/components/MtoLoadingScreen';
import MtoIncidenciasSection, { IncidenciaMto } from '@/components/MtoIncidenciasSection';

interface User {
  id: string;
  username: string;
  name: string;
  role: string;
}

interface Tarea {
  id: string;
  responsable: string;
  descripcion: string;
  estado: string;
  fecha_creacion: string;
  fecha_actualizacion: string;
  itemNumber?: number | null;
  fecha?: string | null;
  equipo?: string | null;
  sede?: string | null;
  falla?: string | null;
  tipo?: string | null;
  repuestos?: string | null;
  cantidad?: string | null;
  frecuenciaMeses?: number | null;
  fechaUltimaEjecucion?: string | null;
  proximaEjecucion?: string | null;
  esRecurrente?: boolean;
  tareaPadreId?: string | null;
  certificadoNombre?: string | null;
  certificadoPath?: string | null;
  fechaCulminado?: string | null;
  horaInicio?: number | null;
  frecuenciaHrs?: number | null;
  proximoMantenimientoHrs?: number | null;
}

interface Responsable {
  id: string;
  nombre: string;
}

const DAYS_OF_WEEK = ['DO', 'LU', 'MA', 'MI', 'JU', 'VI', 'SA'];
const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

function normalizeString(val: string): string {
  return val
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]/g, "");
}

function isAutoclave(equipo: string): boolean {
  const eqNorm = normalizeString(equipo);
  if (eqNorm.includes('AUTOCLAVE')) return true;
  return ['V1', 'V2', 'V3', 'V4', 'V5', 'V6'].some(v => eqNorm === v || eqNorm === `V${v.substring(1)}`);
}

function isSteriVac(equipo: string): boolean {
  const eqNorm = normalizeString(equipo);
  if (eqNorm.includes('STERI') || eqNorm.includes('OE')) return true;
  const steriPatterns = [
    '4XL1', '5XL2', '4XL3', '5XL4', '5XL5', '5XL6', 
    '8XL7', '8XL8', '4XL9', '5XL10', '4XLTRUJILLO', '5XLTRUJILLO'
  ];
  return steriPatterns.some(p => eqNorm.includes(p) || eqNorm === p);
}

export default function Dashboard() {
  const router = useRouter();
  
  // App states
  const [user, setUser] = useState<User | null>(null);
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [responsables, setResponsables] = useState<Responsable[]>([]);
  const [incidencias, setIncidencias] = useState<IncidenciaMto[]>([]);
  const [derivedTaskPrefill, setDerivedTaskPrefill] = useState<any | null>(null);
  
  // Loading & Feedback states
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTableLoading, setIsTableLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Filters & Inputs
  const [selectedEquipoFilter, setSelectedEquipoFilter] = useState<string | null>(null);
  const [selectedSedeFilter, setSelectedSedeFilter] = useState<string | null>(null);
  const [selectedResponsableFilter, setSelectedResponsableFilter] = useState<string | null>(null);
  const [selectedTipoFilter, setSelectedTipoFilter] = useState<string | null>(null);
  const [selectedDocFilter, setSelectedDocFilter] = useState<'ALL' | 'CON_DOC' | 'SIN_DOC'>('ALL');
  const [selectedFrecuenciaFilter, setSelectedFrecuenciaFilter] = useState<string | null>(null);

  const equipoOptions = Array.from(
    new Set(
      tareas
        .flatMap((t) => {
          const eq = t.equipo;
          if (!eq) return [];
          if (eq.includes(' | ')) {
            return eq.split(' | ').map(s => s.trim());
          }
          return [eq.trim()];
        })
        .filter((e): e is string => typeof e === 'string' && e.trim() !== '')
    )
  ).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base', numeric: true }));

  const responsableOptions = Array.from(
    new Set(
      tareas
        .map((t) => t.responsable)
        .filter((r): r is string => typeof r === 'string' && r.trim() !== '')
    )
  ).sort((a, b) => a.localeCompare(b));

  const tipoOptions = Array.from(
    new Set([
      'PREVENTIVO', 'CORRECTIVO', 'PREDICTIVO',
      ...tareas.map((t) => (t.tipo || '').toUpperCase()).filter(Boolean)
    ])
  ).sort((a, b) => a.localeCompare(b));

  const frecuenciaOptions = Array.from(
    new Set([
      '1', '2', '3', '4', '6', '12',
      ...tareas
        .map((t) => t.frecuenciaMeses)
        .filter((f): f is number => f !== null && f !== undefined)
        .map(f => String(f))
    ])
  ).sort((a, b) => Number(a) - Number(b));

  const [searchRespQuery, setSearchRespQuery] = useState('');
  const [newRespName, setNewRespName] = useState('');

  // Advanced Filters
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDIENTE' | 'EN_PROCESO' | 'ENVEJECIDAS' | 'CULMINADO'>('ALL');
  const [quickRange, setQuickRange] = useState<string>('ALL');

  // Date Filter & More Filters Popover States
  const [isDatePopoverOpen, setIsDatePopoverOpen] = useState(false);
  const [tempFromDate, setTempFromDate] = useState('');
  const [tempToDate, setTempToDate] = useState('');
  const datePopoverRef = useRef<HTMLDivElement>(null);
  const [isMoreFiltersOpen, setIsMoreFiltersOpen] = useState(false);
  const moreFiltersRef = useRef<HTMLDivElement>(null);

  // Side Detail Drawer State (2nd image layout)
  const [selectedDetailTaskId, setSelectedDetailTaskId] = useState<string | null>(null);
  const [drawerFiles, setDrawerFiles] = useState<any[]>([]);
  const [drawerLoadingFiles, setDrawerLoadingFiles] = useState(false);
  const [showPulsePanel, setShowPulsePanel] = useState(true);

  // Sorting
  const [sortField, setSortField] = useState<'fecha' | 'responsable' | 'equipo' | 'estado' | 'cantidad'>('fecha');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isPremiumDarkMode, setIsPremiumDarkMode] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'tareas' | 'incidencias'>('dashboard');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedSidebar = localStorage.getItem('mto_sidebar_collapsed');
      if (savedSidebar !== null) setSidebarCollapsed(savedSidebar === 'true');

      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam === 'tareas' || tabParam === 'dashboard' || tabParam === 'incidencias') {
        setActiveTab(tabParam as 'dashboard' | 'tareas' | 'incidencias');
      } else {
        const savedTab = localStorage.getItem('mto_active_tab');
        if (savedTab === 'tareas' || savedTab === 'dashboard' || savedTab === 'incidencias') {
          setActiveTab(savedTab as 'dashboard' | 'tareas' | 'incidencias');
        }
      }
    }
  }, []);

  const handleTabChange = (tab: 'dashboard' | 'tareas' | 'incidencias') => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      localStorage.setItem('mto_active_tab', tab);
      window.history.replaceState(
        null,
        '',
        tab === 'tareas' ? '/?tab=tareas' : tab === 'incidencias' ? '/?tab=incidencias' : '/?tab=dashboard'
      );
    }
  };

  const handleToggleSidebar = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('mto_sidebar_collapsed', String(next));
      }
      return next;
    });
  };

  // Modal control states
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Tarea | null>(null);
  const [editingDateId, setEditingDateId] = useState<string | null>(null);
  const [tempDate, setTempDate] = useState<string>('');
  const [calYear, setCalYear] = useState<number>(new Date().getFullYear());
  const [calMonth, setCalMonth] = useState<number>(new Date().getMonth());
  const editContainerRef = useRef<HTMLDivElement | null>(null);
  const [uploadingTaskId, setUploadingTaskId] = useState<string | null>(null);
  const [isMultiUploadOpen, setIsMultiUploadOpen] = useState(false);
  const [multiUploadTaskId, setMultiUploadTaskId] = useState<string | null>(null);
  const [multiUploadSlots, setMultiUploadSlots] = useState<{ name: string, file: File | null }[]>([
    { name: 'Certificado 1', file: null },
    { name: 'Certificado 2', file: null },
    { name: 'Certificado 3', file: null },
    { name: 'Certificado 4', file: null },
  ]);
  const [multiUploadHistoryFiles, setMultiUploadHistoryFiles] = useState<any[]>([]);
  
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteRespId, setConfirmDeleteRespId] = useState<string | null>(null);

  // Click outside handling for inline date picker
  useEffect(() => {
    if (!editingDateId) return;
    const handleDocumentClick = (e: MouseEvent) => {
      // Ignore clicks on body/html because Chrome native datepicker overlay clicks are reported as body/html
      if (e.target === document.body || e.target === document.documentElement) {
        return;
      }
      if (editContainerRef.current && !editContainerRef.current.contains(e.target as Node)) {
        setEditingDateId(null);
      }
    };
    document.addEventListener('mousedown', handleDocumentClick);
    return () => document.removeEventListener('mousedown', handleDocumentClick);
  }, [editingDateId]);

  // Files modal (historial)
  const [filesModalOpen, setFilesModalOpen] = useState(false);
  const [modalFiles, setModalFiles] = useState<any[]>([]);
  const [activeHistoryTaskId, setActiveHistoryTaskId] = useState<string | null>(null);
  const [modalLoadingFiles, setModalLoadingFiles] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState<string | null>(null);
  const [previewExt, setPreviewExt] = useState<string | null>(null);

  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [renamingResp, setRenamingResp] = useState<Responsable | null>(null);
  const [newRenamedName, setNewRenamedName] = useState('');

  // Security: Logout on browser back button navigation
  useEffect(() => {
    window.history.pushState(null, '', window.location.href);
    const handlePopState = async () => {
      try {
        await fetch('/api/auth/logout', { method: 'POST' });
      } catch (err) {
        console.error('Error logging out on back navigation:', err);
      } finally {
        window.location.href = '/login';
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  // Fetch initial data (all in parallel + instant sessionStorage cache for 0ms section transitions)
  const fetchData = async () => {
    try {
      if (typeof window !== 'undefined') {
        const cached = sessionStorage.getItem('mto_home_cache_v1');
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            if (parsed.user) setUser(parsed.user);
            if (Array.isArray(parsed.tareas)) setTareas(parsed.tareas);
            if (Array.isArray(parsed.responsables)) setResponsables(parsed.responsables);
            if (Array.isArray(parsed.incidencias)) setIncidencias(parsed.incidencias);
            setLoading(false);
          } catch {}
        }
      }

      const [meRes, tareasRes, respRes, incRes] = await Promise.all([
        fetch('/api/auth/me'),
        fetch('/api/tareas'),
        fetch('/api/responsables'),
        fetch('/api/incidencias')
      ]);

      if (!meRes.ok) {
        router.push('/login');
        return;
      }

      const [meData, tareasData, respData, incData] = await Promise.all([
        meRes.json(),
        tareasRes.json(),
        respRes.json(),
        incRes.json().catch(() => ({ success: false, incidencias: [] }))
      ]);

      setUser(meData.user);

      if (tareasData.success) {
        setTareas(tareasData.tareas);
      } else {
        setError(tareasData.error || 'Error al cargar tareas');
      }

      if (respData.success) {
        setResponsables(respData.responsables);
      } else {
        setError(respData.error || 'Error al cargar responsables');
      }

      if (incData.success) {
        setIncidencias(incData.incidencias || []);
      }

      if (typeof window !== 'undefined' && tareasData.success) {
        try {
          sessionStorage.setItem(
            'mto_home_cache_v1',
            JSON.stringify({
              user: meData.user,
              tareas: tareasData.tareas,
              responsables: respData.responsables || [],
              incidencias: incData.incidencias || []
            })
          );
        } catch {}
      }
    } catch (err) {
      setError('Error de comunicación con el servidor');
    } finally {
      setLoading(false);
    }
  };

  const fetchIncidencias = async () => {
    try {
      const res = await fetch('/api/incidencias');
      const data = await res.json();
      if (res.ok && data.success) {
        setIncidencias(data.incidencias || []);
      }
    } catch (err) {
      console.error('Error fetching incidencias:', err);
    }
  };

  const fetchResponsables = async () => {
    try {
      const res = await fetch('/api/responsables');
      const data = await res.json();
      if (res.ok && data.success) {
        setResponsables(data.responsables);
      }
    } catch (err) {
      console.error('Error fetching responsables:', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, [router]);

  // Toast feedback helper
  const showFeedback = (type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError('');
      setTimeout(() => setSuccess(''), 3000);
    } else {
      setError(msg);
      setSuccess('');
      setTimeout(() => setError(''), 4000);
    }
  };

  // Open files modal and fetch history
  const openFilesModal = async (tareaId: string) => {
    setActiveHistoryTaskId(tareaId);
    setModalLoadingFiles(true);
    try {
      const res = await fetch(`/api/tareas/archivo?id=${encodeURIComponent(tareaId)}&list=true`);
      const data = await res.json();
      if (res.ok && data.success) {
        setModalFiles(data.files || []);
        setFilesModalOpen(true);
      } else {
        showFeedback('error', data.error || 'No se pudo obtener historial de archivos');
      }
    } catch (err) {
      showFeedback('error', 'Error de red al solicitar historial');
    } finally {
      setModalLoadingFiles(false);
    }
  };

  const openMultiUploadModal = async (tareaId: string) => {
    setMultiUploadTaskId(tareaId);
    setMultiUploadSlots([
      { name: 'Certificado 1', file: null },
      { name: 'Certificado 2', file: null },
      { name: 'Certificado 3', file: null },
      { name: 'Certificado 4', file: null },
    ]);
    setMultiUploadHistoryFiles([]);
    setIsMultiUploadOpen(true);
    try {
      const res = await fetch(`/api/tareas/archivo?id=${encodeURIComponent(tareaId)}&list=true`);
      const data = await res.json();
      if (res.ok && data.success) {
        setMultiUploadHistoryFiles(data.files || []);
      }
    } catch (err) {
      console.error('Error al precargar archivos para multi-upload:', err);
    }
  };

  const handleDeleteHistoryFile = async (fileId: string) => {
    if (!confirm('¿Estás seguro de que deseas eliminar este archivo del historial?')) return;
    try {
      const res = await fetch(`/api/tareas/archivo?id=${encodeURIComponent(fileId)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showFeedback('success', 'Archivo eliminado con éxito.');
        // Re-load history files
        if (activeHistoryTaskId) {
          openFilesModal(activeHistoryTaskId);
        }
        // Re-load main dashboard tasks to update active certificate status
        fetchData();
      } else {
        showFeedback('error', data.error || 'No se pudo eliminar el archivo');
      }
    } catch (err) {
      showFeedback('error', 'Error de red al intentar eliminar el archivo');
    }
  };

  const openPreview = (fileName: string | undefined, originalName?: string) => {
    if (!fileName) return;
    const url = `/api/tareas/archivo?file=${encodeURIComponent(fileName)}`;
    const ext = fileName.split('.').pop()?.toLowerCase() || '';
    setPreviewUrl(url);
    setPreviewName(originalName || fileName);
    setPreviewExt(ext);
    setIsPreviewOpen(true);
  };

  const closePreview = () => {
    setIsPreviewOpen(false);
    setPreviewUrl(null);
    setPreviewName(null);
    setPreviewExt(null);
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } catch (err) {
      console.error('Error logging out:', err);
    }
  };

  // --- RESPONSABLES CRUD ---
  const handleAddResponsible = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRespName.trim()) return;

    try {
      const res = await fetch('/api/responsables', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: newRespName })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setResponsables(prev => [...prev, data.responsable].sort((a, b) => a.nombre.localeCompare(b.nombre)));
        setNewRespName('');
        showFeedback('success', 'Responsable agregado con éxito.');
      } else {
        showFeedback('error', data.error || 'Error al agregar responsable.');
      }
    } catch (err) {
      showFeedback('error', 'Error de red al agregar responsable.');
    }
  };

  const handleRenameResponsible = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingResp || !newRenamedName.trim()) return;

    try {
      const res = await fetch(`/api/responsables/${renamingResp.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: newRenamedName })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        // Update list of responsibles
        setResponsables(prev => 
          prev.map(r => r.id === renamingResp.id ? data.responsable : r)
              .sort((a, b) => a.nombre.localeCompare(b.nombre))
        );
        
        // Update local tasks associated with the old name
        setTareas(prev => 
          prev.map(t => t.responsable === renamingResp.nombre ? { ...t, responsable: data.responsable.nombre } : t)
        );

        setIsRenameModalOpen(false);
        setRenamingResp(null);
        showFeedback('success', 'Responsable renombrado con éxito.');
      } else {
        showFeedback('error', data.error || 'Error al renombrar responsable.');
      }
    } catch (err) {
      showFeedback('error', 'Error de red al renombrar responsable.');
    }
  };

  const handleDeleteResponsible = async () => {
    if (!confirmDeleteRespId) return;

    try {
      const respToDelete = responsables.find(r => r.id === confirmDeleteRespId);
      const res = await fetch(`/api/responsables/${confirmDeleteRespId}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data.success) {
        setResponsables(prev => prev.filter(r => r.id !== confirmDeleteRespId));
        
        setConfirmDeleteRespId(null);
        showFeedback('success', 'Responsable eliminado con éxito.');
      } else {
        showFeedback('error', data.error || 'Error al eliminar responsable.');
      }
    } catch (err) {
      showFeedback('error', 'Error de red al eliminar responsable.');
    }
  };

  // --- TAREAS CRUD ---
  const handleCreateOrUpdateTask = async (values: any) => {
    setIsSubmitting(true);
    try {
      if (editingTask) {
        // Update task
        const res = await fetch(`/api/tareas/${editingTask.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(values)
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setTareas(prev => prev.map(t => t.id === editingTask.id ? data.tarea : t));
          setIsTaskModalOpen(false);
          setEditingTask(null);
          showFeedback('success', 'Tarea actualizada con éxito.');
          await fetchResponsables();
        } else {
          showFeedback('error', data.error || 'Error al actualizar tarea.');
        }
      } else {
        // Create task
        const res = await fetch('/api/tareas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(values)
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setTareas(prev => [data.tarea, ...prev]);
          setIsTaskModalOpen(false);
          setDerivedTaskPrefill(null);
          showFeedback('success', 'Tarea creada con éxito.');
          await fetchResponsables();
        } else {
          showFeedback('error', data.error || 'Error al crear tarea.');
        }
      }
    } catch (err) {
      showFeedback('error', 'Error de comunicación con el servidor.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUploadCertificado = async (taskId: string, file: File) => {
    if (!file) return;
    setUploadingTaskId(taskId);
    setIsTableLoading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('id', taskId);

      const res = await fetch('/api/tareas/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setTareas(prev => prev.map(t => t.id === taskId ? data.tarea : t));
        showFeedback('success', 'Certificado cargado con éxito.');
      } else {
        showFeedback('error', data.error || 'Error al cargar el certificado.');
      }
    } catch (err) {
      showFeedback('error', 'Error de red al subir el certificado.');
    } finally {
      setUploadingTaskId(null);
      setIsTableLoading(false);
    }
  };

  const handleMultiUpload = async () => {
    if (!multiUploadTaskId) return;
    const filesToUpload = multiUploadSlots.filter(s => s.file !== null);
    if (filesToUpload.length === 0) {
      showFeedback('error', 'Por favor seleccione al menos un archivo.');
      return;
    }

    setIsSubmitting(true);
    try {
      // Validar límite máximo de 4 archivos
      const checkRes = await fetch(`/api/tareas/archivo?id=${encodeURIComponent(multiUploadTaskId)}&list=true`);
      const checkData = await checkRes.json();
      const existingCount = checkData.success ? (checkData.files || []).length : 0;

      if (existingCount + filesToUpload.length > 4) {
        throw new Error(`Esta tarea ya tiene ${existingCount} archivos en su historial. No puedes subir ${filesToUpload.length} más ya que superaría el límite máximo de 4 archivos por tarea. Elimina algunos en la papelera para continuar.`);
      }

      for (const slot of filesToUpload) {
        if (!slot.file) continue;
        const formData = new FormData();
        formData.append('file', slot.file);
        formData.append('id', multiUploadTaskId);
        formData.append('customName', slot.name);

        const res = await fetch('/api/tareas/upload', {
          method: 'POST',
          body: formData,
        });
        
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Error subiendo uno de los archivos');
        }
      }

      // Refresh data
      const res = await fetch(`/api/tareas/${multiUploadTaskId}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setTareas(prev => prev.map(t => t.id === multiUploadTaskId ? data.tarea : t));
      }
      if (selectedDetailTaskId === multiUploadTaskId) {
        await handleSelectDetailTask(multiUploadTaskId);
      }

      showFeedback('success', 'Todos los archivos han sido cargados.');
      setIsMultiUploadOpen(false);
    } catch (err: any) {
      showFeedback('error', err.message || 'Error en la subida múltiple');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateFechaCulminado = async (taskId: string, val: string) => {
    setEditingDateId(null);
    setIsTableLoading(true);

    try {
      const res = await fetch(`/api/tareas/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          fechaCulminado: val,
          ...(val ? { estado: 'CULMINADO' } : {})
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setTareas(prev => prev.map(t => t.id === taskId ? data.tarea : t));
        showFeedback('success', 'Fecha de culminación actualizada con éxito.');
      } else {
        showFeedback('error', data.error || 'Error al actualizar fecha.');
      }
    } catch (err) {
      showFeedback('error', 'Error de red al actualizar fecha.');
    } finally {
      setIsTableLoading(false);
    }
  };

  const handleToggleStatus = async (id: string, targetEstado: string) => {
    const task = tareas.find(t => t.id === id);
    if (!task || task.estado === targetEstado) return;

    const originalEstado = task.estado;

    // Optimistic Update
    setTareas(prev => prev.map(t => t.id === id ? { ...t, estado: targetEstado } : t));

    try {
      const res = await fetch(`/api/tareas/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado: targetEstado })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setTareas(prev => prev.map(t => t.id === id ? { ...t, estado: originalEstado } : t));
        showFeedback('error', data.error || 'Error al cambiar estado.');
      } else {
        showFeedback('success', 'Estado de tarea actualizado con éxito.');
      }
    } catch (err) {
      setTareas(prev => prev.map(t => t.id === id ? { ...t, estado: originalEstado } : t));
      showFeedback('error', 'Error de red al actualizar estado.');
    }
  };

  const handleDeleteTask = async () => {
    if (!confirmDeleteId) return;

    try {
      const res = await fetch(`/api/tareas/${confirmDeleteId}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data.success) {
        setTareas(prev => prev.filter(t => t.id !== confirmDeleteId));
        setConfirmDeleteId(null);
        showFeedback('success', 'Tarea eliminada con éxito.');
      } else {
        showFeedback('error', data.error || 'Error al eliminar tarea.');
      }
    } catch (err) {
      showFeedback('error', 'Error de red al eliminar tarea.');
    }
  };

  // --- FILTERS & COMPUTATIONS ---

  // Reset pagination to page 1 whenever any filter parameter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [fromDate, toDate, searchTerm, selectedEquipoFilter, selectedSedeFilter, selectedTipoFilter, selectedDocFilter, selectedFrecuenciaFilter, statusFilter, quickRange, pageSize]);

  // Close date popover and more filters popover on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (datePopoverRef.current && !datePopoverRef.current.contains(event.target as Node)) {
        setIsDatePopoverOpen(false);
      }
      if (moreFiltersRef.current && !moreFiltersRef.current.contains(event.target as Node)) {
        setIsMoreFiltersOpen(false);
      }
    };
    if (isDatePopoverOpen || isMoreFiltersOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isDatePopoverOpen, isMoreFiltersOpen]);

  // Open Detail Drawer & fetch attached files
  const handleSelectDetailTask = async (taskId: string | null) => {
    if (!taskId) {
      setSelectedDetailTaskId(null);
      setDrawerFiles([]);
      return;
    }
    setSelectedDetailTaskId(taskId);
    setDrawerLoadingFiles(true);
    try {
      const res = await fetch(`/api/tareas/archivo?id=${encodeURIComponent(taskId)}&list=true`);
      const data = await res.json();
      if (res.ok && data.success) {
        setDrawerFiles(data.files || []);
      } else {
        setDrawerFiles([]);
      }
    } catch {
      setDrawerFiles([]);
    } finally {
      setDrawerLoadingFiles(false);
    }
  };

  // Extract task date in YYYY-MM-DD format
  const getTaskDate = (t: Tarea) => {
    if (t.fechaCulminado && (t.estado === 'CULMINADO' || t.estado === 'HECHO')) {
      return t.fechaCulminado;
    }
    if (t.fecha) return t.fecha;
    if (t.fecha_creacion) return t.fecha_creacion.substring(0, 10);
    return '';
  };

  // Spanish date formatter (e.g., "Jueves, 02 de Julio de 2026")
  const formatFriendlyDate = (dateStr: string) => {
    if (!dateStr) return 'Sin fecha';
    const cleanStr = dateStr.includes('T') ? dateStr.substring(0, 10) : dateStr;
    const parts = cleanStr.split('-');
    if (parts.length === 3) {
      const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      const formatter = new Intl.DateTimeFormat('es-PE', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      const formatted = formatter.format(dateObj);
      return formatted.charAt(0).toUpperCase() + formatted.slice(1);
    }
    return dateStr;
  };

  // Small date formatter (e.g. "02/07/2026")
  const formatSmallDate = (dateStr: string) => {
    if (!dateStr) return '';
    const cleanStr = dateStr.includes('T') ? dateStr.substring(0, 10) : dateStr;
    const parts = cleanStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
  };

  // Task aging check: PENDIENTE and older than 7 days
  const isTaskDelayed = (t: Tarea) => {
    if (t.estado !== 'PENDIENTE') return false;
    const tDate = getTaskDate(t);
    if (!tDate) return false;
    const parts = tDate.split('-');
    if (parts.length === 3) {
      const taskTime = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getTime();
      const todayTime = new Date().setHours(0, 0, 0, 0);
      const diffDays = (todayTime - taskTime) / (1000 * 60 * 60 * 24);
      return diffDays > 7;
    }
    return false;
  };

  const todayStr = new Date().toISOString().split('T')[0];

  const getDaysDiff = (date1: string, date2: string) => {
    const parts1 = date1.split('-');
    const parts2 = date2.split('-');
    if (parts1.length !== 3 || parts2.length !== 3) return 0;
    const d1 = new Date(Number(parts1[0]), Number(parts1[1]) - 1, Number(parts1[2]));
    const d2 = new Date(Number(parts2[0]), Number(parts2[1]) - 1, Number(parts2[2]));
    const diffTime = d2.getTime() - d1.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  const getIsCurrentMonth = (dateStr: string) => {
    const parts = dateStr.split('-');
    if (parts.length < 2) return false;
    const todayParts = todayStr.split('-');
    return parts[0] === todayParts[0] && parts[1] === todayParts[1];
  };

  const addMonths = (dateStr: string, months: number): string => {
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1; // 0-indexed
    const day = parseInt(parts[2], 10);

    const date = new Date(year, month, 1);
    date.setMonth(date.getMonth() + months);
    const maxDays = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    const targetDay = Math.min(day, maxDays);
    date.setDate(targetDay);

    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const renderProximoBadge = (t: Tarea) => {
    // Si es una compresora, mostrar las horas
    if (t.equipo && (t.equipo.toUpperCase().includes('COMPRESOR') || t.equipo.toUpperCase().includes('COMPRESORA'))) {
      if (t.proximoMantenimientoHrs !== null && t.proximoMantenimientoHrs !== undefined) {
        return (
          <span className={`font-semibold text-xs select-none transition-colors duration-300 ${
            isPremiumDarkMode ? 'text-indigo-400' : 'text-indigo-700'
          }`}>
            {t.proximoMantenimientoHrs} Hrs
          </span>
        );
      }
      return (
        <span className={`font-light text-xs transition-colors duration-300 ${
          isPremiumDarkMode ? 'text-slate-500' : 'text-slate-400'
        }`}>-</span>
      );
    }

    // Si la frecuencia es única, el próximo mantenimiento siempre es sin recurrencia
    if (!t.frecuenciaMeses || t.esRecurrente === false) {
      return (
        <span className={`font-medium text-xs select-none transition-colors duration-300 ${
          isPremiumDarkMode ? 'text-slate-500' : 'text-slate-400'
        }`}>
          Sin recurrencia
        </span>
      );
    }

    // 1. Si la tarea tiene una fecha de culminación explícita
    if (t.fechaCulminado) {
      const targetDate = addMonths(t.fechaCulminado, t.frecuenciaMeses);
      const diff = getDaysDiff(todayStr, targetDate);
      const tooltipText = `Próximo mantenimiento: ${formatSmallDate(targetDate)}`;

      if (diff < 0) {
        const absDiff = Math.abs(diff);
        return (
          <div className="relative group/badge inline-block select-none cursor-help" title={tooltipText}>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold rounded-full border transition-colors ${
              isPremiumDarkMode
                ? 'bg-rose-500/10 border-rose-500/25 text-rose-400'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isPremiumDarkMode ? 'bg-rose-500' : 'bg-rose-600'}`}></span>
              <span>Vence hace {absDiff} d</span>
            </span>
          </div>
        );
      } else {
        return (
          <span className={`font-medium text-xs select-none transition-colors duration-300 ${
            isPremiumDarkMode ? 'text-slate-300' : 'text-slate-600'
          }`} title={tooltipText}>
            {formatSmallDate(targetDate)}
          </span>
        );
      }
    }

    // 2. Si es una tarea ya culminada pero sin fechaCulminado (fallback heredado)
    const isCompleted = t.estado === 'CULMINADO' || t.estado === 'HECHO';
    if (isCompleted) {
      const targetDate = t.proximaEjecucion;
      if (!targetDate) {
        return <span className={`font-light text-xs transition-colors duration-300 ${
          isPremiumDarkMode ? 'text-slate-500' : 'text-slate-400'
        }`}>-</span>;
      }
      const diff = getDaysDiff(todayStr, targetDate);
      const tooltipText = `Próximo mantenimiento: ${formatSmallDate(targetDate)}`;

      if (diff < 0) {
        const absDiff = Math.abs(diff);
        return (
          <div className="relative group/badge inline-block select-none cursor-help" title={tooltipText}>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold rounded-full border transition-colors ${
              isPremiumDarkMode
                ? 'bg-rose-500/10 border-rose-500/25 text-rose-400'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isPremiumDarkMode ? 'bg-rose-500' : 'bg-rose-600'}`}></span>
              <span>Vence hace {absDiff} d</span>
            </span>
          </div>
        );
      } else {
        return (
          <span className={`font-medium text-xs select-none transition-colors duration-300 ${
            isPremiumDarkMode ? 'text-slate-300' : 'text-slate-600'
          }`} title={tooltipText}>
            {formatSmallDate(targetDate)}
          </span>
        );
      }
    }

    // 3. Tareas pendientes o en proceso sin fecha de culminación (usa fecha de planificación t.fecha)
    const targetDate = t.fecha;
    if (!targetDate) {
      return <span className={`font-light text-xs transition-colors duration-300 ${
        isPremiumDarkMode ? 'text-slate-500' : 'text-slate-400'
      }`}>-</span>;
    }

    const diff = getDaysDiff(todayStr, targetDate);
    const tooltipText = `Próximo mantenimiento: ${formatSmallDate(targetDate)}`;

    if (diff < 0) {
      const absDiff = Math.abs(diff);
      return (
        <div className="relative group/badge inline-block select-none cursor-help" title={tooltipText}>
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold rounded-full border transition-colors ${
            isPremiumDarkMode
              ? 'bg-rose-500/10 border-rose-500/25 text-rose-400'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${isPremiumDarkMode ? 'bg-rose-500' : 'bg-rose-600'}`}></span>
            <span>Vence hace {absDiff} d</span>
          </span>
        </div>
      );
    } else {
      return (
        <span className={`font-medium text-xs select-none transition-colors duration-300 ${
          isPremiumDarkMode ? 'text-slate-300' : 'text-slate-600'
        }`} title={tooltipText}>
          {formatSmallDate(targetDate)}
        </span>
      );
    }
  };

  // Filter computation
  const filteredTareas = tareas.filter(t => {
    // Equipo/Máquina filter
    if (selectedEquipoFilter) {
      const eqLower = (t.equipo || '').toLowerCase();
      const filterLower = selectedEquipoFilter.toLowerCase();
      const isMatch = eqLower === filterLower || 
        eqLower.split(' | ').map(s => s.trim()).includes(filterLower);
      
      if (!isMatch) return false;
    }

    // Sede filter
    if (selectedSedeFilter && (t.sede || '').toLowerCase() !== selectedSedeFilter.toLowerCase()) {
      return false;
    }

    // Responsable filter
    if (selectedResponsableFilter && (t.responsable || '').toLowerCase() !== selectedResponsableFilter.toLowerCase()) {
      return false;
    }

    // Tipo filter
    if (selectedTipoFilter && (t.tipo || '').toLowerCase() !== selectedTipoFilter.toLowerCase()) {
      return false;
    }

    // Document filter
    if (selectedDocFilter === 'CON_DOC' && !t.certificadoPath) return false;
    if (selectedDocFilter === 'SIN_DOC' && t.certificadoPath) return false;

    // Frecuencia filter
    if (selectedFrecuenciaFilter) {
      if (selectedFrecuenciaFilter === 'UNICA' && t.frecuenciaMeses !== null) return false;
      if (selectedFrecuenciaFilter === 'RECURRENTE' && t.frecuenciaMeses === null) return false;
      if (!['UNICA', 'RECURRENTE'].includes(selectedFrecuenciaFilter) && String(t.frecuenciaMeses) !== selectedFrecuenciaFilter) return false;
    }

    // Date range filter
    const tDate = getTaskDate(t);
    if (fromDate && tDate < fromDate) return false;
    if (toDate && tDate > toDate) return false;

    // Search query matching
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const cleanEst = t.estado === 'HECHO' ? 'culminado' : t.estado.toLowerCase();
      const matches = 
        (t.responsable || '').toLowerCase().includes(q) ||
        (t.equipo || '').toLowerCase().includes(q) ||
        (t.falla || '').toLowerCase().includes(q) ||
        (t.descripcion || '').toLowerCase().includes(q) ||
        (t.repuestos || '').toLowerCase().includes(q) ||
        (t.tipo || '').toLowerCase().includes(q) ||
        cleanEst.includes(q);
      if (!matches) return false;
    }

    return true;
  });

  // KPI counters calculated over the entire dataset (tareas) so they remain stable and represent the full system state
  const totalCount = tareas.length;
  const pendientesCount = tareas.filter(t => t.estado === 'PENDIENTE').length;
  const enProcesoCount = tareas.filter(t => t.estado === 'EN_PROCESO').length;
  const envejecidasCount = tareas.filter(t => isTaskDelayed(t)).length;
  const culminadasCount = tareas.filter(t => t.estado === 'CULMINADO' || t.estado === 'HECHO').length;

  // Dynamic tab counters based on current search/sede/extra filters (excluding statusFilter)
  const tabAllCount = filteredTareas.length;
  const tabPendientesCount = filteredTareas.filter(t => t.estado === 'PENDIENTE').length;
  const tabEnProcesoCount = filteredTareas.filter(t => t.estado === 'EN_PROCESO').length;
  const tabEnvejecidasCount = filteredTareas.filter(t => isTaskDelayed(t)).length;
  const tabCulminadasCount = filteredTareas.filter(t => t.estado === 'CULMINADO' || t.estado === 'HECHO').length;

  // Extra filters count for "Más Filtros (N)" badge
  const extraFiltersCount = [
    selectedTipoFilter,
    selectedDocFilter !== 'ALL' ? selectedDocFilter : null,
    selectedFrecuenciaFilter,
    quickRange !== 'ALL' ? quickRange : null,
    selectedEquipoFilter,
    selectedResponsableFilter
  ].filter(Boolean).length;

  // CMMS KPI Counters (calculated over the entire dataset to support arbitrary task years and stay stable)
  const conDocsProximosCount = tareas.filter(t => t.certificadoPath).length;
  const sinDocsProximosCount = tareas.filter(t => !t.certificadoPath).length;
  const estaSemanaCount = tareas.filter(t => t.estado !== 'CULMINADO' && t.fecha && getDaysDiff(todayStr, t.fecha) >= 0 && getDaysDiff(todayStr, t.fecha) <= 7).length;
  const esteMesCount = tareas.filter(t => t.estado !== 'CULMINADO' && t.fecha && getIsCurrentMonth(t.fecha)).length;

  // Apply quick status filter
  const finalFilteredTareas = filteredTareas.filter(t => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'PENDIENTE') return t.estado === 'PENDIENTE';
    if (statusFilter === 'EN_PROCESO') return t.estado === 'EN_PROCESO';
    if (statusFilter === 'ENVEJECIDAS') return isTaskDelayed(t);
    if (statusFilter === 'CULMINADO') return t.estado === 'CULMINADO' || t.estado === 'HECHO';
    return true;
  });

  // Sorting computation
  const sortedTareas = [...finalFilteredTareas].sort((a, b) => {
    let valA: any = '';
    let valB: any = '';

    if (sortField === 'fecha') {
      valA = getTaskDate(a);
      valB = getTaskDate(b);
    } else if (sortField === 'responsable') {
      valA = (a.responsable || '').toLowerCase();
      valB = (b.responsable || '').toLowerCase();
    } else if (sortField === 'equipo') {
      valA = (a.equipo || '').toLowerCase();
      valB = (b.equipo || '').toLowerCase();
    } else if (sortField === 'estado') {
      const priority = (s: string) => {
        const clean = s === 'HECHO' ? 'CULMINADO' : s;
        if (clean === 'PENDIENTE') return 1;
        if (clean === 'EN_PROCESO') return 2;
        if (clean === 'CULMINADO') return 3;
        return 4;
      };
      valA = priority(a.estado);
      valB = priority(b.estado);
    } else if (sortField === 'cantidad') {
      valA = parseInt(a.cantidad || '0', 10) || 0;
      valB = parseInt(b.cantidad || '0', 10) || 0;
    }

    if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
    if (valA > valB) return sortOrder === 'asc' ? 1 : -1;

    // Secondary sort: itemNumber DESCENDING or creation date DESCENDING
    if (sortField !== 'fecha') {
      const dateA = getTaskDate(a);
      const dateB = getTaskDate(b);
      if (dateA !== dateB) return dateA > dateB ? -1 : 1;
    }
    const itemA = a.itemNumber || 0;
    const itemB = b.itemNumber || 0;
    if (itemA !== itemB) {
      return itemB - itemA; // Descending itemNumber
    }
    return new Date(b.fecha_creacion).getTime() - new Date(a.fecha_creacion).getTime(); // Descending creation date
  });

  // Stable monthly correlatives computation starting from 1 up to N (render-time sequential)
  // Maps task.id to its index within its month group (YYYY-MM)
  const getStableItemNumbers = () => {
    const groups: Record<string, string[]> = {};
    
    // Group all task IDs by month
    sortedTareas.forEach(t => {
      const d = getTaskDate(t);
      if (d) {
        const monthStr = d.substring(0, 7);
        if (!groups[monthStr]) groups[monthStr] = [];
        groups[monthStr].push(t.id);
      }
    });

    const itemMap: Record<string, number> = {};
    Object.keys(groups).forEach(monthStr => {
      // Sort tasks within this month descending (newest first) to keep order stable
      const monthTasks = groups[monthStr].map(id => tareas.find(x => x.id === id)!);
      monthTasks.sort((a, b) => {
        const dateA = getTaskDate(a);
        const dateB = getTaskDate(b);
        if (dateA !== dateB) {
          return dateB.localeCompare(dateA); // Newest date first
        }
        const itemA = a.itemNumber || 0;
        const itemB = b.itemNumber || 0;
        if (itemA !== itemB) {
          return itemB - itemA; // Highest original itemNumber first
        }
        return new Date(b.fecha_creacion).getTime() - new Date(a.fecha_creacion).getTime(); // Newest creation date first
      });

      monthTasks.forEach((t, idx) => {
        itemMap[t.id] = monthTasks.length - idx; // Ascending chronological monthly count (1, 2, 3, ..., N)
      });
    });

    return itemMap;
  };

  const computedItemNumbers = getStableItemNumbers();

  // Pagination slicing
  const filteredTotalCount = sortedTareas.length;
  const totalPages = Math.max(1, Math.ceil(filteredTotalCount / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filteredTotalCount);
  const paginatedTareas = sortedTareas.slice(startIndex, endIndex);
  const selectedDetailTask = selectedDetailTaskId ? tareas.find(t => t.id === selectedDetailTaskId) || null : null;

  // Trigger search trigger visual feedback
  const handleSearchTrigger = () => {
    setIsTableLoading(true);
    setTimeout(() => setIsTableLoading(false), 350);
  };

  const handleQuickRangeChange = (range: string) => {
    setQuickRange(range);
    if (range === 'ALL') {
      setFromDate('');
      setToDate('');
      handleSearchTrigger();
      return;
    }

    const today = new Date();
    const formatDate = (date: Date) => {
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    };

    if (range === 'ESTA_SEMANA') {
      const currentDay = today.getDay(); // 0: Sunday, 1: Monday...
      const daysToMonday = currentDay === 0 ? -6 : 1 - currentDay;
      const monday = new Date(today);
      monday.setDate(today.getDate() + daysToMonday);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      
      setFromDate(formatDate(monday));
      setToDate(formatDate(sunday));
    } else if (range === 'SEMANA_PASADA') {
      const currentDay = today.getDay();
      const daysToMonday = currentDay === 0 ? -6 : 1 - currentDay;
      const monday = new Date(today);
      monday.setDate(today.getDate() + daysToMonday - 7);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);

      setFromDate(formatDate(monday));
      setToDate(formatDate(sunday));
    } else if (range === 'ESTE_MES') {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);

      setFromDate(formatDate(firstDay));
      setToDate(formatDate(lastDay));
    } else if (range === 'MES_PASADO') {
      const firstDay = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const lastDay = new Date(today.getFullYear(), today.getMonth(), 0);

      setFromDate(formatDate(firstDay));
      setToDate(formatDate(lastDay));
    }
    handleSearchTrigger();
  };

  // Popover date filter handlers
  const handleOpenDatePopover = () => {
    setTempFromDate(fromDate);
    setTempToDate(toDate);
    setIsDatePopoverOpen((prev) => !prev);
  };

  const handleApplyDateFilter = () => {
    setFromDate(tempFromDate);
    setToDate(tempToDate);
    setIsDatePopoverOpen(false);
    handleSearchTrigger();
  };

  const handleClearDateFilter = () => {
    setTempFromDate('');
    setTempToDate('');
    setFromDate('');
    setToDate('');
    setIsDatePopoverOpen(false);
    handleSearchTrigger();
  };

  // Clear all advanced date filters and search terms
  const handleClearFilters = () => {
    setIsTableLoading(true);
    setFromDate('');
    setToDate('');
    setTempFromDate('');
    setTempToDate('');
    setIsDatePopoverOpen(false);
    setSearchTerm('');
    setSelectedEquipoFilter(null);
    setSelectedSedeFilter(null);
    setSelectedResponsableFilter(null);
    setSelectedTipoFilter(null);
    setSelectedDocFilter('ALL');
    setSelectedFrecuenciaFilter(null);
    setStatusFilter('ALL');
    setQuickRange('ALL');
    setTimeout(() => setIsTableLoading(false), 300);
    showFeedback('success', 'Filtros restaurados con éxito.');
  };

  // Print friendly PDF respecting current filters
  const handleExportTasksPDF = () => {
    const origin = window.location.origin;
    const escapeHtml = (s?: string) => {
      if (!s) return '';
      return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    };

    // Build visual grouping of rows by date for the PDF report
    let lastDate = '';
    const rowsHtml = sortedTareas.map(t => {
      const currDate = getTaskDate(t);
      const isHeaderNeeded = currDate !== lastDate;
      lastDate = currDate;

      const itemNum = computedItemNumbers[t.id] || t.itemNumber || 1;
      
      const headerRow = isHeaderNeeded ? `
        <tr style="background-color:#f1f5f9; font-weight:bold;">
          <td colspan="9" style="padding:8px; border:1px solid #cbd5e1; font-size:10px; color:#1e293b;">
            📅 ${formatFriendlyDate(currDate)} (${sortedTareas.filter(x => getTaskDate(x) === currDate).length} tareas)
          </td>
        </tr>
      ` : '';

      const stateBadge = t.estado === 'PENDIENTE' ? '<span style="background-color:#ffe4e6;color:#9f1239;padding:2px 6px;border-radius:10px;font-weight:bold;font-size:10px;">Pendiente</span>' :
                         t.estado === 'EN_PROCESO' ? '<span style="background-color:#fef3c7;color:#92400e;padding:2px 6px;border-radius:10px;font-weight:bold;font-size:10px;">En Proceso</span>' :
                         '<span style="background-color:#d1fae5;color:#065f46;padding:2px 6px;border-radius:10px;font-weight:bold;font-size:10px;">Culminado</span>';

      const targetDate = (t.estado === 'CULMINADO' || t.estado === 'HECHO') ? t.proximaEjecucion : t.fecha;
      const proximoText = targetDate ? formatSmallDate(targetDate) : '-';
      const frecuenciaText = t.frecuenciaMeses ? `${t.frecuenciaMeses} ${t.frecuenciaMeses === 1 ? 'Mes' : 'Meses'}` : 'Única';

      return `
        ${headerRow}
        <tr>
          <td style="padding:6px;border:1px solid #e2e8f0;font-size:9px;text-align:center;font-weight:bold;">${itemNum}</td>
          <td style="padding:6px;border:1px solid #e2e8f0;font-size:9px;font-weight:600;">${escapeHtml(t.responsable)}</td>
          <td style="padding:6px;border:1px solid #e2e8f0;font-size:9px;"><strong>${escapeHtml(t.equipo || '')}</strong></td>
          <td style="padding:6px;border:1px solid #e2e8f0;font-size:9px;color:#b91c1c;">${escapeHtml(t.falla || '-')}</td>
          <td style="padding:6px;border:1px solid #e2e8f0;font-size:9px;"><strong>${escapeHtml(t.tipo || '')}</strong><br/>${escapeHtml(t.descripcion)}</td>
          <td style="padding:6px;border:1px solid #e2e8f0;font-size:9px;text-align:center;">${t.fechaCulminado ? formatSmallDate(t.fechaCulminado) : '-'}</td>
          <td style="padding:6px;border:1px solid #e2e8f0;font-size:9px;text-align:center;">${stateBadge}</td>
          <td style="padding:6px;border:1px solid #e2e8f0;font-size:9px;text-align:center;">${escapeHtml(frecuenciaText)}</td>
          <td style="padding:6px;border:1px solid #e2e8f0;font-size:9px;text-align:center;font-weight:500;">${escapeHtml(proximoText)}</td>
        </tr>
      `;
    }).join('\n');

    const activeRangeText = fromDate || toDate 
      ? `Período: ${fromDate ? formatSmallDate(fromDate) : 'Inicio'} hasta ${toDate ? formatSmallDate(toDate) : 'Fin'}`
      : '';

    const activeSearchText = searchTerm.trim() ? `Búsqueda: "${escapeHtml(searchTerm)}"` : '';
    const activeEquipoText = selectedEquipoFilter ? `Filtrado por equipo/máquina: ${escapeHtml(selectedEquipoFilter)}` : '';

    const html = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Control de Reportes de Mantenimiento - Export PDF</title>
          <style>
            @media print {
              @page { size: 29cm 21cm; margin: 2mm; }
              body { margin: 0; }
              /* KPI boxes: destacar un poco más para legibilidad en el header */
              .kpi-row { gap: 4px; }
              .kpi-box { min-width: 72px; padding: 4px 6px; }
              .kpi-title { font-size: 7px; }
              .kpi-num { font-size: 12px; font-weight: 700; }

              /* Tabla: reducir ligeramente la fuente y el padding para ganar espacio */
              th { padding: 2px 4px; font-size: 8px; }
              td { padding: 2px 4px; font-size: 6.5px; }
              th, td { line-height: 1.02; }

              .report-title { font-size: 13px; }
              .report-subtitle, .report-meta, .print-note { font-size: 6px; }
              .print-note { margin-top: 12px; padding-top: 5px; }
            }
            body{font-family:'Segoe UI',Inter,sans-serif;color:#0f172a;padding:6px 8px;background-color:#fff;font-size:9px;}
            table{border-collapse:collapse;width:100%;max-width:100%;margin-top:8px;table-layout:fixed;}
            th{background-color:#0f172a;color:#ffffff;padding:6px 7px;border:1px solid #475569;text-align:left;font-size:9px;text-transform:uppercase;letter-spacing:0.25px;}
            td{vertical-align:top;line-height:1.1;padding:4px 6px;font-size:8px;word-break:break-word;}
            .kpi-row{display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap;}
            .kpi-box{border:1px solid #e2e8f0;border-radius:10px;padding:6px 8px;text-align:center;flex:1;min-width:90px;}
            .kpi-title{font-size:8px;text-transform:uppercase;color:#64748b;font-weight:bold;margin-bottom:2px;letter-spacing:0.14em;}
            .kpi-num{font-size:14px;font-weight:bold;}
            .report-header{display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1.5px solid #0f172a;padding-bottom:8px;margin-bottom:12px;}
            .report-title{margin:0;font-size:16px;letter-spacing:-0.4px;color:#0f172a;}
            .report-subtitle{font-size:10px;color:#64748b;font-weight:500;line-height:1.2;}
            .report-meta{font-size:9px;color:#64748b;text-align:right;line-height:1.2;}
            .print-note{margin-top:24px;display:flex;justify-content:space-between;font-size:8px;color:#64748b;border-top:1px dashed #cbd5e1;padding-top:8px;}
          </style>
        </head>
        <body>
          <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #0f172a;padding-bottom:15px;margin-bottom:20px;">
            <div style="display:flex;align-items:center;gap:15px;">
              <img src="${origin}/logo2.jpg" alt="Logo" style="height:48px;object-fit:contain;border-radius:8px;" />
              <div>
                <h1 style="margin:0;font-size:22px;letter-spacing:-0.5px;color:#0f172a;">Control de Reportes de Mantenimiento</h1>
                <div style="font-size:12px;color:#64748b;font-weight:500;">Módulo CMMS Empresarial • T&CH ASEPSIS S.A.C.</div>
              </div>
            </div>
            <div style="margin-left:auto;text-align:right;font-size:11px;color:#64748b;min-width:200px;">
              <strong>Generado por:</strong> ${escapeHtml(user?.name || 'Administrador')}<br/>
              <strong>Fecha:</strong> ${new Date().toLocaleString('es-PE')}
            </div>
          </div>

          ${activeRangeText || activeSearchText || activeEquipoText ? `
          <div style="font-size:12px;background-color:#f8fafc;padding:10px 15px;border-radius:8px;border-left:4px solid #263fff;margin-bottom:20px;">
            ${activeRangeText}${activeRangeText && activeSearchText ? ' | ' : ''}${activeSearchText}${(activeRangeText || activeSearchText) && activeEquipoText ? ' | ' : ''}${activeEquipoText}
          </div>
          ` : ''}
          <div class="kpi-row">
            <div class="kpi-box" style="border-left:4px solid #2563eb;">
              <div class="kpi-title">Total Tareas</div>
              <div class="kpi-num" style="color:#2563eb;">${totalCount}</div>
            </div>
            <div class="kpi-box" style="border-left:4px solid #dc2626;">
              <div class="kpi-title">Pendientes</div>
              <div class="kpi-num" style="color:#dc2626;">${pendientesCount}</div>
            </div>
            <div class="kpi-box" style="border-left:4px solid #d97706;">
              <div class="kpi-title">En Proceso</div>
              <div class="kpi-num" style="color:#d97706;">${enProcesoCount}</div>
            </div>
            <div class="kpi-box" style="border-left:4px solid #16a34a;">
              <div class="kpi-title">Culminadas</div>
              <div class="kpi-num" style="color:#16a34a;">${culminadasCount}</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width:4%;text-align:center;">Item</th>
                <th style="width:14%;">Responsable</th>
                <th style="width:16%;">Equipo / Máquina</th>
                <th style="width:14%;">Falla</th>
                <th style="width:26%;">Tipo y Descripción</th>
                <th style="width:9%;text-align:center;">Fecha Culm.</th>
                <th style="width:8%;text-align:center;">Estado</th>
                <th style="width:7%;text-align:center;">Frecuencia</th>
                <th style="width:8%;text-align:center;">Próximo Mant.</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="9" style="text-align:center;padding:20px;color:#94a3b8;">No se encontraron registros para los filtros seleccionados.</td></tr>'}
            </tbody>
          </table>
          
          <div style="margin-top:40px;display:flex;justify-content:space-between;font-size:11px;color:#64748b;border-top:1px dashed #cbd5e1;padding-top:15px;">
            <span>T&CH ASEPSIS S.A.C. - Sistema de Mantenimiento Preventivo Programado (CMMS)</span>
            <span>Página 1 de 1</span>
          </div>
        </body>
      </html>`;

    const win = window.open('', '_blank');
    if (!win) {
      alert('Por favor, permite las ventanas emergentes para poder imprimir o guardar el reporte en PDF.');
      return;
    }
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 800);
  };

  const handleExportTasksExcel = () => {
    const escapeHtml = (s?: string) => {
      if (!s) return '';
      return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    };

    // Calculate rowspans for Columns: A (FECHA REPORTE) and C (RESPONSABLE) across the whole sorted list
    const N = sortedTareas.length;
    const dateRowspanMap = new Array(N).fill(1);
    const respRowspanMap = new Array(N).fill(1);

    // 1. FECHA REPORTE Spans
    let currentDate = '';
    let firstDateIdx = -1;
    let dateSpanCount = 0;

    sortedTareas.forEach((t, idx) => {
      const dateStr = getTaskDate(t);
      const formattedDate = dateStr ? formatSmallDate(dateStr) : '--/--/----';
      if (formattedDate === currentDate && idx > 0) {
        dateSpanCount++;
        dateRowspanMap[idx] = 0; // Hide
        dateRowspanMap[firstDateIdx] = dateSpanCount;
      } else {
        currentDate = formattedDate;
        dateSpanCount = 1;
        firstDateIdx = idx;
        dateRowspanMap[idx] = 1;
      }
    });

    // 2. RESPONSABLE Spans
    let currentResp = '';
    let firstRespIdx = -1;
    let respSpanCount = 0;

    sortedTareas.forEach((t, idx) => {
      const resp = t.responsable || '';
      if (resp === currentResp && idx > 0) {
        respSpanCount++;
        respRowspanMap[idx] = 0; // Hide
        respRowspanMap[firstRespIdx] = respSpanCount;
      } else {
        currentResp = resp;
        respSpanCount = 1;
        firstRespIdx = idx;
        respRowspanMap[idx] = 1;
      }
    });

    // Build Table Body Rows (without date headers!)
    let rowsHtml = '';
    let dataRowIndex = 0;

    sortedTareas.forEach((t, idx) => {
      const itemNum = computedItemNumbers[t.id] || t.itemNumber || 1;
      const rowBgColor = dataRowIndex % 2 === 0 ? '#F8F9FA' : '#FFFFFF';
      dataRowIndex++;

      // FECHA REPORTE
      const dateStr = getTaskDate(t);
      const formattedDate = dateStr ? formatSmallDate(dateStr) : '--/--/----';

      // Status Badge Style matching professional conditional formatting
      let stateStyle = '';
      if (t.estado === 'PENDIENTE') {
        stateStyle = 'background-color:#FFC7CE; color:#9C0006; font-weight:bold;';
      } else if (t.estado === 'EN_PROCESO') {
        stateStyle = 'background-color:#FFEB9C; color:#9C6500; font-weight:bold;';
      } else {
        stateStyle = 'background-color:#C6EFCE; color:#006100; font-weight:bold;';
      }

      const stateLabel = t.estado === 'PENDIENTE' ? 'Pendiente' :
                         t.estado === 'EN_PROCESO' ? 'En Proceso' : 'Culminado';

      // Recurrence / Next execution details
      let proximoText = 'Sin recurrencia';
      let frecuenciaText = t.frecuenciaMeses ? `${t.frecuenciaMeses} ${t.frecuenciaMeses === 1 ? 'Mes' : 'Meses'}` : 'Única';
      const isCompTask = !!(t.equipo && (t.equipo.toUpperCase().includes('COMPRESOR') || t.equipo.toUpperCase().includes('COMPRESORA')));
      const proximoFormatStyle = isCompTask ? '' : "mso-number-format:'dd\\/mm\\/yyyy';";

      if (isCompTask) {
        frecuenciaText = t.frecuenciaHrs ? `${t.frecuenciaHrs} Hrs` : 'Única';
        proximoText = t.proximoMantenimientoHrs ? `${t.proximoMantenimientoHrs} Hrs` : '-';
      } else {
        if (t.frecuenciaMeses && t.esRecurrente !== false) {
          const targetDate = t.fechaCulminado ? addMonths(t.fechaCulminado, t.frecuenciaMeses) : (t.estado === 'CULMINADO' || t.estado === 'HECHO' ? t.proximaEjecucion : t.fecha);
          proximoText = targetDate ? formatSmallDate(targetDate) : '-';
        }
      }

      rowsHtml += `
        <tr style="height:40px; background-color:${rowBgColor};">
          <!-- FECHA REPORTE (WITH DAY MERGE) -->
          ${dateRowspanMap[idx] > 0 ? `
            <td rowspan="${dateRowspanMap[idx]}" style="padding:10px; border:1px solid #D9D9D9; font-size:10pt; text-align:center; font-family:'Calibri', sans-serif; vertical-align:middle; mso-number-format:'dd\\/mm\\/yyyy';">
              ${formattedDate}
            </td>
          ` : ''}

          <!-- ITEM -->
          <td style="padding:10px; border:1px solid #D9D9D9; font-size:10pt; text-align:center; font-family:'Calibri', sans-serif; vertical-align:middle;">${itemNum}</td>
          
          <!-- RESPONSABLE (WITH CONSECUTIVE MERGE) -->
          ${respRowspanMap[idx] > 0 ? `
            <td rowspan="${respRowspanMap[idx]}" style="padding:10px; border:1px solid #D9D9D9; font-size:10pt; text-align:center; font-family:'Calibri', sans-serif; vertical-align:middle; font-weight: 500;">
              ${escapeHtml(t.responsable)}
            </td>
          ` : ''}
          
          <!-- EQUIPO / MÁQUINA -->
          <td style="padding:10px; border:1px solid #D9D9D9; font-size:10pt; font-weight:bold; text-align:left; font-family:'Calibri', sans-serif; vertical-align:middle;">${escapeHtml(t.equipo || '')}</td>
          
          <!-- SEDE -->
          <td style="padding:10px; border:1px solid #D9D9D9; font-size:10pt; text-align:center; font-family:'Calibri', sans-serif; vertical-align:middle; text-transform:uppercase;">${escapeHtml(t.sede || '-')}</td>
          
          <!-- FALLA REPORTADA -->
          <td style="padding:10px; border:1px solid #D9D9D9; font-size:10pt; text-align:left; font-family:'Calibri', sans-serif; vertical-align:middle; white-space:normal; word-wrap:break-word;">${escapeHtml(t.falla || '-')}</td>
          
          <!-- TIPO MANT. -->
          <td style="padding:10px; border:1px solid #D9D9D9; font-size:10pt; text-align:center; font-family:'Calibri', sans-serif; vertical-align:middle; text-transform:uppercase; font-weight:bold;">${escapeHtml(t.tipo || '')}</td>
          
          <!-- DESCRIPCIÓN DE ACTIVIDAD -->
          <td style="padding:10px; border:1px solid #D9D9D9; font-size:10pt; text-align:left; font-family:'Calibri', sans-serif; vertical-align:middle; white-space:normal; word-wrap:break-word;">${escapeHtml(t.descripcion)}</td>
          
          <!-- FECHA CULMINADO -->
          <td style="padding:10px; border:1px solid #D9D9D9; font-size:10pt; text-align:center; font-family:'Calibri', sans-serif; vertical-align:middle; mso-number-format:'dd\\/mm\\/yyyy';">${t.fechaCulminado ? formatSmallDate(t.fechaCulminado) : '--/--/----'}</td>
          
          <!-- ESTADO -->
          <td style="padding:10px; border:1px solid #D9D9D9; font-size:10pt; text-align:center; font-family:'Calibri', sans-serif; vertical-align:middle; ${stateStyle}">${stateLabel}</td>
          
          <!-- FRECUENCIA -->
          <td style="padding:10px; border:1px solid #D9D9D9; font-size:10pt; text-align:center; font-family:'Calibri', sans-serif; vertical-align:middle;">${escapeHtml(frecuenciaText)}</td>
          
          <!-- PROX. MANT. -->
          <td style="padding:10px; border:1px solid #D9D9D9; font-size:10pt; text-align:center; font-weight:bold; font-family:'Calibri', sans-serif; vertical-align:middle; ${proximoFormatStyle}">${escapeHtml(proximoText)}</td>
        </tr>
      `;
    });

    // Date Range Formatting
    let rangeTextStr = '(RANGO DE FECHAS: Completo)';
    if (fromDate || toDate) {
      rangeTextStr = `(RANGO DE FECHAS: Del ${fromDate ? formatSmallDate(fromDate) : 'Inicio'} al ${toDate ? formatSmallDate(toDate) : 'Fin'})`;
    } else if (sortedTareas.length > 0) {
      // Automatic fallback from data bounds
      const taskDates = sortedTareas.map(t => getTaskDate(t)).filter(Boolean).sort();
      if (taskDates.length > 0) {
        rangeTextStr = `(RANGO DE FECHAS: Del ${formatSmallDate(taskDates[0])} al ${formatSmallDate(taskDates[taskDates.length - 1])})`;
      }
    }

    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <!--[if gte mso 9]>
        <xml>
          <x:ExcelWorkbook>
            <x:ExcelWorksheets>
              <x:ExcelWorksheet>
                <x:Name>Mantenimiento</x:Name>
                <x:WorksheetOptions>
                  <x:DisplayGridlines/>
                </x:WorksheetOptions>
              </x:ExcelWorksheet>
            </x:ExcelWorksheets>
          </x:ExcelWorkbook>
        </xml>
        <![endif]-->
        <meta charset="utf-8" />
        <style>
          body { font-family: 'Calibri', Arial, sans-serif; color: #0D1B2A; }
          table { border-collapse: collapse; width: 100%; }
          td, th { border: 1px solid #D9D9D9; padding: 10px; font-family: 'Calibri', Arial, sans-serif; }
          th { background-color: #1B2A4A; color: #ffffff; text-align: center; font-weight: bold; font-size: 11pt; text-transform: uppercase; }
          .title { font-size: 16pt; font-weight: bold; color: #1B2A4A; font-family: 'Calibri', Arial, sans-serif; }
          .subtitle { font-size: 11pt; color: #475569; font-family: 'Calibri', Arial, sans-serif; }
          .meta { font-size: 10pt; color: #475569; text-align: right; font-family: 'Calibri', Arial, sans-serif; }
          .kpi-title { font-size: 10pt; text-transform: uppercase; font-weight: bold; text-align: center; font-family: 'Calibri', Arial, sans-serif; }
          .kpi-value { font-size: 16pt; font-weight: bold; text-align: center; font-family: 'Calibri', Arial, sans-serif; }
        </style>
      </head>
      <body>
        <!-- Header Section -->
        <table>
          <tr>
            <td colspan="8" class="title" style="border:none; padding-bottom:5px; font-weight: bold;">Control de Reportes de Mantenimiento</td>
            <td colspan="4" class="meta" style="border:none; padding-bottom:5px;">
              <strong>Generado por:</strong> ${escapeHtml(user?.name || 'Administrador')}<br/>
              <strong>Fecha:</strong> ${new Date().toLocaleString('es-PE')}
            </td>
          </tr>
          <tr>
            <td colspan="4" class="subtitle" style="border:none; padding-bottom:15px; font-weight: normal;">Módulo CMMS Empresarial • T&CH ASEPSIS S.A.C.</td>
            <td colspan="4" style="border:none; font-size:10pt; color:#1B2A4A; font-weight:bold; text-align:center; vertical-align:middle; font-style: italic;">
              ${escapeHtml(rangeTextStr)}
            </td>
            <td colspan="4" style="border:none;"></td>
          </tr>
          <tr><td colspan="12" style="border:none; height:10px;"></td></tr>
          
          <!-- KPI Section -->
          <tr style="height:25px;">
            <td colspan="3" class="kpi-title" style="background-color:#D9E1F2; color:#1F4E79; border:1px solid #D9D9D9; font-weight:bold;">TOTAL TAREAS</td>
            <td colspan="3" class="kpi-title" style="background-color:#FCE4D6; color:#C00000; border:1px solid #D9D9D9; font-weight:bold;">PENDIENTES</td>
            <td colspan="3" class="kpi-title" style="background-color:#FFF2CC; color:#B25900; border:1px solid #D9D9D9; font-weight:bold;">EN PROCESO</td>
            <td colspan="3" class="kpi-title" style="background-color:#E2EFDA; color:#385723; border:1px solid #D9D9D9; font-weight:bold;">CULMINADAS</td>
          </tr>
          <tr style="height:35px;">
            <td colspan="3" class="kpi-value" style="background-color:#D9E1F2; color:#1F4E79; border:1px solid #D9D9D9; font-weight:bold; font-size:16pt;">${totalCount}</td>
            <td colspan="3" class="kpi-value" style="background-color:#FCE4D6; color:#C00000; border:1px solid #D9D9D9; font-weight:bold; font-size:16pt;">${pendientesCount}</td>
            <td colspan="3" class="kpi-value" style="background-color:#FFF2CC; color:#B25900; border:1px solid #D9D9D9; font-weight:bold; font-size:16pt;">${enProcesoCount}</td>
            <td colspan="3" class="kpi-value" style="background-color:#E2EFDA; color:#385723; border:1px solid #D9D9D9; font-weight:bold; font-size:16pt;">${culminadasCount}</td>
          </tr>
          <tr><td colspan="12" style="border:none; height:15px;"></td></tr>
          
          <thead>
            <tr style="height:35px;">
              <th style="width:120px; background-color:#1B2A4A; color:#ffffff; font-weight:bold; border:1px solid #D9D9D9; text-align:center; padding:10px;">FECHA REPORTE</th>
              <th style="width:60px; background-color:#1B2A4A; color:#ffffff; font-weight:bold; border:1px solid #D9D9D9; text-align:center; padding:10px;">ITEM</th>
              <th style="width:180px; background-color:#1B2A4A; color:#ffffff; font-weight:bold; border:1px solid #D9D9D9; text-align:left; padding:10px;">RESPONSABLE</th>
              <th style="width:200px; background-color:#1B2A4A; color:#ffffff; font-weight:bold; border:1px solid #D9D9D9; text-align:left; padding:10px;">EQUIPO / MÁQUINA</th>
              <th style="width:100px; background-color:#1B2A4A; color:#ffffff; font-weight:bold; border:1px solid #D9D9D9; text-align:center; padding:10px;">SEDE</th>
              <th style="width:380px; background-color:#1B2A4A; color:#ffffff; font-weight:bold; border:1px solid #D9D9D9; text-align:left; padding:10px;">FALLA REPORTADA</th>
              <th style="width:130px; background-color:#1B2A4A; color:#ffffff; font-weight:bold; border:1px solid #D9D9D9; text-align:center; padding:10px;">TIPO MANT.</th>
              <th style="width:450px; background-color:#1B2A4A; color:#ffffff; font-weight:bold; border:1px solid #D9D9D9; text-align:left; padding:10px;">DESCRIPCIÓN DE ACTIVIDAD</th>
              <th style="width:140px; background-color:#1B2A4A; color:#ffffff; font-weight:bold; border:1px solid #D9D9D9; text-align:center; padding:10px;">FECHA CULMINADO</th>
              <th style="width:120px; background-color:#1B2A4A; color:#ffffff; font-weight:bold; border:1px solid #D9D9D9; text-align:center; padding:10px;">ESTADO</th>
              <th style="width:120px; background-color:#1B2A4A; color:#ffffff; font-weight:bold; border:1px solid #D9D9D9; text-align:center; padding:10px;">FRECUENCIA</th>
              <th style="width:140px; background-color:#1B2A4A; color:#ffffff; font-weight:bold; border:1px solid #D9D9D9; text-align:center; padding:10px;">PROX. MANT.</th>
            </tr>
          </thead>
          
          <!-- Table Body -->
          <tbody>
            ${rowsHtml || '<tr><td colspan="12" style="text-align:center;padding:20px;color:#cbd5e1;font-family:\'Calibri\', Arial, sans-serif;">No se encontraron registros para los filtros seleccionados.</td></tr>'}
          </tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Control_de_Reportes_de_Mantenimiento.xls';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSort = (field: 'fecha' | 'responsable' | 'equipo' | 'estado' | 'cantidad') => {
    if (sortField === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const isViewer = user?.role === 'VIEWER';

  if (loading) {
    return (
      <MtoLoadingScreen 
        message="Cargando Tareas de Planta y Dashboard..." 
        submessage="Sincronizando información de mantenimiento"
      />
    );
  }

  // Visual variables for visual agrupations in current paginated index
  let lastGroupDate = '';

  return (
    <div className="min-h-screen bg-[#080d1a] flex flex-col text-slate-100 selection:bg-cyan-500/30 selection:text-cyan-200">
      
      {/* Floating Dark Translucent Toast Notifications */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 max-w-sm pointer-events-none">
        {success && (
          <div className="pointer-events-auto bg-slate-900/95 text-slate-100 border border-slate-750 backdrop-blur-md rounded-2xl p-4.5 shadow-xl flex items-center gap-3 animate-in slide-in-from-bottom-5 fade-in duration-300">
            <div className="bg-emerald-500/10 rounded-xl p-1 shrink-0">
              <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold leading-tight text-white">Éxito</p>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">{success}</p>
            </div>
          </div>
        )}
        {error && (
          <div className="pointer-events-auto bg-slate-900/95 text-slate-100 border border-slate-750 backdrop-blur-md rounded-2xl p-4.5 shadow-xl flex items-center gap-3 animate-in slide-in-from-bottom-5 fade-in duration-300">
            <div className="bg-rose-500/10 rounded-xl p-1 shrink-0">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold leading-tight text-white">Atención</p>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">{error}</p>
            </div>
          </div>
        )}
      </div>

      {/* Modern ERP TopNavbar */}
      <MtoTopNavbar
        user={user}
        selectedSede={selectedSedeFilter ? selectedSedeFilter.toUpperCase() : 'ALL'}
        onSedeChange={(sede) => {
          if (sede === 'ALL') {
            setSelectedSedeFilter(null);
          } else {
            setSelectedSedeFilter(formatSedeName(sede));
          }
          setCurrentPage(1);
          handleSearchTrigger();
        }}
        searchTerm={searchTerm}
        onSearchChange={(val) => {
          setSearchTerm(val);
          handleSearchTrigger();
        }}
        onOpenCreateTask={() => {
          setEditingTask(null);
          setIsTaskModalOpen(true);
        }}
        onLogout={handleLogout}
        mobileMenuOpen={mobileSidebarOpen}
        onToggleMobileMenu={() => setMobileSidebarOpen(!mobileSidebarOpen)}
      />

      {/* App Body with Sidebar */}
      <div className="flex-1 flex min-h-[calc(100vh-3.5rem)]">
        <MtoSidebar
          collapsed={sidebarCollapsed}
          mobileOpen={mobileSidebarOpen}
          onToggleCollapse={handleToggleSidebar}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          userRole={user?.role}
          activeSection={activeTab}
          onSelectSection={handleTabChange}
        />

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 bg-[#080d1a] overflow-y-auto px-4 sm:px-6 lg:px-8 py-5">

          {/* Top Pill Navigation Bar: Dashboard | Tareas de Planta | Incidencias de Planta */}
          <div className="flex flex-wrap items-center gap-2 mb-5 p-1.5 bg-[#0b1120] border border-slate-800/80 rounded-2xl w-fit shadow-md">
            <button
              type="button"
              onClick={() => handleTabChange('dashboard')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#121c33]/70'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 text-cyan-400" />
              <span>Dashboard</span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('tareas')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'tareas'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#121c33]/70'
              }`}
            >
              <ClipboardList className="w-4 h-4 text-cyan-400" />
              <span>Tareas de Planta</span>
              <span className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === 'tareas' ? 'bg-white/20 text-white' : 'bg-slate-800 text-cyan-400 border border-slate-700'
              }`}>
                {totalCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('incidencias')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'incidencias'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-md shadow-amber-500/20 font-extrabold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#121c33]/70'
              }`}
            >
              <AlertTriangle className={`w-4 h-4 ${activeTab === 'incidencias' ? 'text-slate-950' : 'text-amber-400'}`} />
              <span>Incidencias de Planta</span>
              <span className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                activeTab === 'incidencias'
                  ? 'bg-slate-950/25 text-slate-950'
                  : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
              }`}>
                {incidencias.filter((i) => i.estado !== 'CERRADA').length}
              </span>
            </button>
          </div>

          {activeTab === 'dashboard' ? (
            <div className="space-y-6">
          
          {/* Welcome Hero Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Bienvenido, {user?.name || user?.username || 'Sistema'}
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className="inline-flex items-center gap-1.5 bg-[#121c33] border border-slate-700/60 rounded-xl px-3 py-1 text-xs text-slate-300 font-medium">
                  <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="capitalize">{new Date().toLocaleDateString('es-PE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                  <span className="text-slate-600">•</span>
                  <span className="text-cyan-400 font-semibold">Sede {selectedSedeFilter ? selectedSedeFilter : 'Todas'}</span>
                </span>
                <span className="text-xs text-slate-400 hidden md:inline">• Supervisión y control integral de actividades mecánicas de planta.</span>
              </div>
            </div>
          </div>

          {/* --- STATS CARDS DASHBOARD HEADER --- */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            
            {/* Card: TOTAL */}
            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL');
                setSelectedDocFilter('ALL');
                setQuickRange('ALL');
                setFromDate('');
                setToDate('');
                setCurrentPage(1);
                handleSearchTrigger();
                handleTabChange('tareas');
              }}
              className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all duration-300 outline-none select-none cursor-pointer w-full group/card ${
                statusFilter === 'ALL' && selectedDocFilter === 'ALL' && quickRange === 'ALL'
                  ? 'bg-[#121c33] border-blue-500 shadow-lg shadow-blue-500/20 ring-1 ring-blue-500/40 scale-[1.02]'
                  : 'bg-[#0f172a]/80 backdrop-blur-md border-slate-800/80 shadow-md shadow-black/20 hover:border-slate-700 hover:bg-[#121c33]/70 hover:scale-[1.02]'
              }`}
            >
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Total de Tareas</span>
                <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight block mt-1">{totalCount}</span>
                <span className="text-[10px] text-slate-400 mt-1 block">Filtradas actualmente</span>
              </div>
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-300 border ${
                statusFilter === 'ALL' && selectedDocFilter === 'ALL' && quickRange === 'ALL'
                  ? 'bg-blue-950/80 border-blue-500/60 text-blue-400 shadow-md shadow-blue-500/20 scale-110'
                  : 'bg-blue-950/40 border-blue-500/30 text-blue-400 group-hover/card:scale-110 group-hover/card:bg-blue-950/70'
              }`}>
                <ClipboardList className="w-5 h-5" />
              </div>
            </button>

            {/* Card: PENDIENTES */}
            <button
              type="button"
              onClick={() => {
                setStatusFilter('PENDIENTE');
                setSelectedDocFilter('ALL');
                setQuickRange('ALL');
                setFromDate('');
                setToDate('');
                setCurrentPage(1);
                handleSearchTrigger();
                handleTabChange('tareas');
              }}
              className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all duration-300 outline-none select-none cursor-pointer w-full group/card ${
                statusFilter === 'PENDIENTE'
                  ? 'bg-[#1e1320] border-rose-500 shadow-lg shadow-rose-500/20 ring-1 ring-rose-500/40 scale-[1.02]'
                  : 'bg-[#0f172a]/80 backdrop-blur-md border-slate-800/80 shadow-md shadow-black/20 hover:border-slate-700 hover:bg-[#161d31] hover:scale-[1.02]'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Pendientes</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
                </div>
                <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight block mt-1">{pendientesCount}</span>
                <span className="text-[10px] text-rose-400/80 mt-1 block font-medium">Esperando atención</span>
              </div>
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-300 border ${
                statusFilter === 'PENDIENTE'
                  ? 'bg-rose-950/80 border-rose-500/60 text-rose-400 shadow-md shadow-rose-500/20 scale-110'
                  : 'bg-rose-950/40 border-rose-500/30 text-rose-400 group-hover/card:scale-110 group-hover/card:bg-rose-950/70'
              }`}>
                <AlertCircle className="w-5 h-5" />
              </div>
            </button>

            {/* Card: EN PROCESO */}
            <button
              type="button"
              onClick={() => {
                setStatusFilter('EN_PROCESO');
                setSelectedDocFilter('ALL');
                setQuickRange('ALL');
                setFromDate('');
                setToDate('');
                setCurrentPage(1);
                handleSearchTrigger();
                handleTabChange('tareas');
              }}
              className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all duration-300 outline-none select-none cursor-pointer w-full group/card ${
                statusFilter === 'EN_PROCESO'
                  ? 'bg-[#221a14] border-amber-500 shadow-lg shadow-amber-500/20 ring-1 ring-amber-500/40 scale-[1.02]'
                  : 'bg-[#0f172a]/80 backdrop-blur-md border-slate-800/80 shadow-md shadow-black/20 hover:border-slate-700 hover:bg-[#161d31] hover:scale-[1.02]'
              }`}
            >
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">En Proceso</span>
                <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight block mt-1">{enProcesoCount}</span>
                <span className="text-[10px] text-amber-400/80 mt-1 block font-medium">Siendo ejecutadas</span>
              </div>
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-300 border ${
                statusFilter === 'EN_PROCESO'
                  ? 'bg-amber-950/80 border-amber-500/60 text-amber-400 shadow-md shadow-amber-500/20 scale-110'
                  : 'bg-amber-950/40 border-amber-500/30 text-amber-400 group-hover/card:scale-110 group-hover/card:bg-amber-950/70'
              }`}>
                <TrendingUp className="w-5 h-5" />
              </div>
            </button>

            {/* Card: CULMINADAS */}
            <button
              type="button"
              onClick={() => {
                setStatusFilter('CULMINADO');
                setSelectedDocFilter('ALL');
                setQuickRange('ALL');
                setFromDate('');
                setToDate('');
                setCurrentPage(1);
                handleSearchTrigger();
                handleTabChange('tareas');
              }}
              className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all duration-300 outline-none select-none cursor-pointer w-full group/card ${
                statusFilter === 'CULMINADO'
                  ? 'bg-[#0f241a] border-emerald-500 shadow-lg shadow-emerald-500/20 ring-1 ring-emerald-500/40 scale-[1.02]'
                  : 'bg-[#0f172a]/80 backdrop-blur-md border-slate-800/80 shadow-md shadow-black/20 hover:border-slate-700 hover:bg-[#161d31] hover:scale-[1.02]'
              }`}
            >
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Culminadas</span>
                <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight block mt-1">{culminadasCount}</span>
                <span className="text-[10px] text-emerald-400/80 mt-1 block font-medium">Finalizadas con éxito</span>
              </div>
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-300 border ${
                statusFilter === 'CULMINADO'
                  ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-400 shadow-md shadow-emerald-500/20 scale-110'
                  : 'bg-emerald-950/40 border-emerald-500/30 text-emerald-400 group-hover/card:scale-110 group-hover/card:bg-emerald-950/70'
              }`}>
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </button>

          </section>

          {/* --- CMMS PREVENTIVE KPI CARDS --- */}
          <div className="mb-4 flex items-center gap-2">
            <Clock className="w-4.5 h-4.5 text-cyan-400 shrink-0" />
            <h3 className="font-extrabold text-slate-200 text-sm tracking-tight">Mantenimiento Preventivo Programado (CMMS)</h3>
          </div>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {/* Card: CON DOCUMENTOS */}
            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL');
                setSelectedDocFilter('CON_DOC');
                setQuickRange('ALL');
                setFromDate('');
                setToDate('');
                setCurrentPage(1);
                handleSearchTrigger();
                handleTabChange('tareas');
              }}
              className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all duration-300 outline-none select-none cursor-pointer w-full group/card ${
                selectedDocFilter === 'CON_DOC'
                  ? 'bg-[#0f241a] border-emerald-500 shadow-lg shadow-emerald-500/20 ring-1 ring-emerald-500/40 scale-[1.02]'
                  : 'bg-[#0f172a]/80 backdrop-blur-md border-slate-800/80 shadow-md shadow-black/20 hover:border-slate-700 hover:bg-[#161d31] hover:scale-[1.02]'
              }`}
            >
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Con Documentos</span>
                <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight block mt-1">{conDocsProximosCount}</span>
                <span className="text-[10px] text-slate-400 mt-1 block">Registros totales</span>
              </div>
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-300 border ${
                selectedDocFilter === 'CON_DOC'
                  ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-400 shadow-md shadow-emerald-500/20 scale-110'
                  : 'bg-emerald-950/40 border-emerald-500/30 text-emerald-400 group-hover/card:scale-110 group-hover/card:bg-emerald-950/70'
              }`}>
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </button>

            {/* Card: SIN DOCUMENTOS */}
            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL');
                setSelectedDocFilter('SIN_DOC');
                setQuickRange('ALL');
                setFromDate('');
                setToDate('');
                setCurrentPage(1);
                handleSearchTrigger();
                handleTabChange('tareas');
              }}
              className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all duration-300 outline-none select-none cursor-pointer w-full group/card ${
                selectedDocFilter === 'SIN_DOC'
                  ? 'bg-[#1e1320] border-rose-500 shadow-lg shadow-rose-500/20 ring-1 ring-rose-500/40 scale-[1.02]'
                  : 'bg-[#0f172a]/80 backdrop-blur-md border-slate-800/80 shadow-md shadow-black/20 hover:border-slate-700 hover:bg-[#161d31] hover:scale-[1.02]'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Atención Requerida</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
                </div>
                <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight block mt-1">{sinDocsProximosCount}</span>
                <span className="text-[10px] text-rose-400/80 mt-1 block font-medium">Pendientes y Alertas</span>
              </div>
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-300 border ${
                selectedDocFilter === 'SIN_DOC'
                  ? 'bg-rose-950/80 border-rose-500/60 text-rose-400 shadow-md shadow-rose-500/20 scale-110'
                  : 'bg-rose-950/40 border-rose-500/30 text-rose-400 group-hover/card:scale-110 group-hover/card:bg-rose-950/70'
              }`}>
                <AlertCircle className="w-5 h-5" />
              </div>
            </button>

            {/* Card: ESTA SEMANA */}
            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL');
                setSelectedDocFilter('ALL');
                handleQuickRangeChange('ESTA_SEMANA');
                setCurrentPage(1);
                handleTabChange('tareas');
              }}
              className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all duration-300 outline-none select-none cursor-pointer w-full group/card ${
                quickRange === 'ESTA_SEMANA'
                  ? 'bg-[#1b1429] border-purple-500 shadow-lg shadow-purple-500/20 ring-1 ring-purple-500/40 scale-[1.02]'
                  : 'bg-[#0f172a]/80 backdrop-blur-md border-slate-800/80 shadow-md shadow-black/20 hover:border-slate-700 hover:bg-[#161d31] hover:scale-[1.02]'
              }`}
            >
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Esta Semana</span>
                <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight block mt-1">{estaSemanaCount}</span>
                <span className="text-[10px] text-purple-400/80 mt-1 block font-medium">Siguientes 7 días</span>
              </div>
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-300 border ${
                quickRange === 'ESTA_SEMANA'
                  ? 'bg-purple-950/80 border-purple-500/60 text-purple-400 shadow-md shadow-purple-500/20 scale-110'
                  : 'bg-purple-950/40 border-purple-500/30 text-purple-400 group-hover/card:scale-110 group-hover/card:bg-purple-950/70'
              }`}>
                <Clock className="w-5 h-5" />
              </div>
            </button>

            {/* Card: ESTE MES */}
            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL');
                setSelectedDocFilter('ALL');
                handleQuickRangeChange('ESTE_MES');
                setCurrentPage(1);
                handleTabChange('tareas');
              }}
              className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all duration-300 outline-none select-none cursor-pointer w-full group/card ${
                quickRange === 'ESTE_MES'
                  ? 'bg-[#0f222e] border-cyan-500 shadow-lg shadow-cyan-500/20 ring-1 ring-cyan-500/40 scale-[1.02]'
                  : 'bg-[#0f172a]/80 backdrop-blur-md border-slate-800/80 shadow-md shadow-black/20 hover:border-slate-700 hover:bg-[#161d31] hover:scale-[1.02]'
              }`}
            >
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Este Mes</span>
                <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight block mt-1">{esteMesCount}</span>
                <span className="text-[10px] text-cyan-400/80 mt-1 block font-medium">Mes calendario actual</span>
              </div>
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-300 border ${
                quickRange === 'ESTE_MES'
                  ? 'bg-cyan-950/80 border-cyan-500/60 text-cyan-400 shadow-md shadow-cyan-500/20 scale-110'
                  : 'bg-cyan-950/40 border-cyan-500/30 text-cyan-400 group-hover/card:scale-110 group-hover/card:bg-cyan-950/70'
              }`}>
                <RotateCcw className="w-5 h-5" />
              </div>
            </button>
          </section>


              {/* Quick Action Banner to Tareas */}
              <div className="p-6 rounded-2xl bg-gradient-to-r from-[#0d1627] to-[#111e38] border border-slate-800/80 shadow-md flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-cyan-400" />
                    <span>Gestión Operativa de Tareas de Planta</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Accede a la lista completa de {totalCount} tareas, filtros por fecha, equipo, responsable y exportación en PDF o Excel.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleTabChange('tareas')}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer shrink-0"
                >
                  Ver Listado de Tareas →
                </button>
              </div>
            </div>
          ) : activeTab === 'incidencias' ? (
            <MtoIncidenciasSection
              incidencias={incidencias}
              equiposCatalogo={equipoOptions}
              responsablesCatalogo={responsables.map((r) => r.nombre)}
              globalSedeFilter={selectedSedeFilter}
              onGlobalSedeChange={(sede) => {
                setSelectedSedeFilter(sede);
                setCurrentPage(1);
                handleSearchTrigger();
              }}
              onRefreshIncidencias={fetchIncidencias}
              onNavigateToEquipoInTareas={(equipoName, sedeName) => {
                setSelectedEquipoFilter(equipoName);
                if (sedeName) setSelectedSedeFilter(sedeName);
                handleTabChange('tareas');
              }}
              onDerivarATareaCorrectiva={(inc) => {
                setEditingTask(null);
                setDerivedTaskPrefill({
                  responsable: inc.responsable || '',
                  descripcion:
                    inc.accionesCorrectivas ||
                    inc.accionesInmediatas ||
                    `Atención correctiva derivada de incidencia ${inc.codigo}: ${inc.ocurrencia}`,
                  estado: 'PENDIENTE',
                  itemNumber: '',
                  fecha: inc.fecha || todayStr,
                  equipo: inc.equipo || '',
                  sede: inc.sede || 'Lima',
                  falla: `[${inc.codigo}] ${inc.ocurrencia}`,
                  tipo: 'CORRECTIVO',
                  repuestos: '',
                  cantidad: '',
                  frecuenciaMeses: null,
                  esRecurrente: false
                });
                setIsTaskModalOpen(true);
              }}
              showFeedback={showFeedback}
              isViewer={isViewer}
              currentUserName={user?.name || user?.username || ''}
            />
          ) : (
            <div className="space-y-4">
              {/* Header for Tareas de Planta */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
                    <ClipboardList className="w-7 h-7 text-cyan-400" />
                    <span>Tareas de Planta</span>
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  {isTableLoading && <Loader2 className="animate-spin h-4 w-4 text-cyan-400 shrink-0" />}
                  {!selectedDetailTask && (
                    <button
                      type="button"
                      onClick={() => setShowPulsePanel(prev => !prev)}
                      className={`hidden xl:inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition-all cursor-pointer ${
                        showPulsePanel && sidebarCollapsed
                          ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                          : 'bg-[#0f182d] hover:bg-[#15223e] border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                      title={showPulsePanel ? 'Ocultar Pulso Operativo' : 'Mostrar Pulso Operativo'}
                    >
                      <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
                      <span>Pulso Operativo</span>
                    </button>
                  )}
                  <span className="bg-[#0f182d] border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-400 font-semibold">
                    Mostrando <span className="text-slate-200 font-bold">{filteredTotalCount > 0 ? startIndex + 1 : 0}–{endIndex}</span> de <span className="text-sky-400 font-bold">{filteredTotalCount}</span>
                  </span>
                </div>
              </div>

              {/* --- STATUS QUICK TABS BAR (2nd Image Visual Focus) --- */}
              <div className="flex items-center gap-1 sm:gap-2 border-b border-slate-800/90 overflow-x-auto no-scrollbar">
                {[
                  { id: 'ALL', label: 'Todas', count: tabAllCount, badgeColor: 'text-sky-400' },
                  { id: 'PENDIENTE', label: 'Pendientes', count: tabPendientesCount, badgeColor: 'text-rose-400' },
                  { id: 'EN_PROCESO', label: 'En proceso', count: tabEnProcesoCount, badgeColor: 'text-amber-400' },
                  { id: 'ENVEJECIDAS', label: 'Envejecidas', count: tabEnvejecidasCount, badgeColor: 'text-rose-400' },
                  { id: 'CULMINADO', label: 'Completadas', count: tabCulminadasCount, badgeColor: 'text-emerald-400' },
                ].map((tab) => {
                  const isActive = statusFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setStatusFilter(tab.id as any);
                        setCurrentPage(1);
                        handleSearchTrigger();
                      }}
                      className={`relative px-3.5 py-2.5 text-xs sm:text-[13px] font-bold transition-all whitespace-nowrap cursor-pointer select-none flex items-center gap-1.5 rounded-t-xl ${
                        isActive
                          ? 'text-sky-400 bg-sky-500/[0.07]'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className={`text-xs font-extrabold ${isActive ? 'text-sky-300' : 'text-slate-500'}`}>
                        ({tab.count})
                      </span>
                      {isActive && (
                        <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-gradient-to-r from-sky-400 to-blue-500 rounded-full shadow-[0_0_10px_rgba(56,189,248,0.6)]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* --- MASTER-DETAIL FLEX CONTAINER (Table + Right Detail Panel) --- */}
              <div className="flex flex-col lg:flex-row gap-4 items-start">

                {/* --- LEFT: MAIN DATA GRID CARD --- */}
                <section className={`flex-1 min-w-0 w-full rounded-2xl border transition-all duration-300 relative shadow-lg ${
                  isPremiumDarkMode 
                    ? 'bg-[#0b101e] border-[#1b263b]' 
                    : 'bg-white border-slate-200'
                }`}>

                  {/* STREAMLINED FILTER BAR (Search + Date + Sede + Más Filtros + Export) */}
                  <div className="p-3.5 sm:px-5 border-b border-[#1b263b] bg-[#0d1426]/80 rounded-t-2xl space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Quick Search */}
                      <div className="relative min-w-[210px] flex-1 max-w-xs">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        <input
                          type="text"
                          value={searchTerm}
                          onChange={(e) => { setSearchTerm(e.target.value); handleSearchTrigger(); }}
                          placeholder="Buscar por resp., equipo, actividad..."
                          className="w-full bg-[#111a2e] hover:bg-[#152038] border border-slate-700/80 rounded-xl py-2 pl-9 pr-8 text-xs font-semibold text-slate-200 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/30 transition-all placeholder-slate-500"
                        />
                        {searchTerm && (
                          <button
                            type="button"
                            onClick={() => { setSearchTerm(''); handleSearchTrigger(); }}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5 rounded transition-colors cursor-pointer"
                            title="Borrar búsqueda"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Botón Popover: Filtrar Fechas */}
                      <div className="relative" ref={datePopoverRef}>
                        <button
                          type="button"
                          onClick={handleOpenDatePopover}
                          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all select-none cursor-pointer whitespace-nowrap ${
                            fromDate || toDate
                              ? 'bg-sky-500/15 border-sky-500/60 text-sky-300 shadow-sm shadow-sky-500/10'
                              : 'bg-[#111a2e] hover:bg-[#152038] border-slate-700/80 text-slate-300 hover:text-white'
                          }`}
                        >
                          <Calendar className={`w-3.5 h-3.5 ${fromDate || toDate ? 'text-sky-400' : 'text-slate-400'}`} />
                          <span>Filtrar fechas</span>
                          {(fromDate || toDate) && (
                            <span className="px-1.5 py-0.5 rounded-md bg-sky-500/25 border border-sky-400/30 text-[10px] text-sky-200 font-mono">
                              {fromDate && toDate
                                ? `${formatSmallDate(fromDate)} - ${formatSmallDate(toDate)}`
                                : fromDate
                                ? `Desde ${formatSmallDate(fromDate)}`
                                : `Hasta ${formatSmallDate(toDate)}`}
                            </span>
                          )}
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                        </button>

                        {isDatePopoverOpen && (
                          <div className="absolute top-full mt-2 left-0 z-50 w-72 sm:w-80 bg-[#0e1729] border border-slate-700/90 rounded-2xl shadow-2xl shadow-black/80 p-4 sm:p-5 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-sky-400 mb-3">Rango de fechas</h4>
                            <div className="space-y-3">
                              <div>
                                <label className="text-xs font-semibold text-slate-400 block mb-1">Desde</label>
                                <input
                                  type="date"
                                  value={tempFromDate}
                                  onChange={(e) => setTempFromDate(e.target.value)}
                                  onKeyDown={(e) => { if (e.key === 'Enter') handleApplyDateFilter(); }}
                                  className="w-full bg-[#131d33] border border-slate-700/80 rounded-xl py-2 px-3 text-xs font-medium text-slate-200 focus:outline-none focus:border-sky-500 [color-scheme:dark]"
                                />
                              </div>
                              <div>
                                <label className="text-xs font-semibold text-slate-400 block mb-1">Hasta</label>
                                <input
                                  type="date"
                                  value={tempToDate}
                                  onChange={(e) => setTempToDate(e.target.value)}
                                  onKeyDown={(e) => { if (e.key === 'Enter') handleApplyDateFilter(); }}
                                  className="w-full bg-[#131d33] border border-slate-700/80 rounded-xl py-2 px-3 text-xs font-medium text-slate-200 focus:outline-none focus:border-sky-500 [color-scheme:dark]"
                                />
                              </div>
                            </div>
                            <div className="flex items-center justify-between mt-4 pt-2.5 border-t border-slate-800">
                              <button
                                type="button"
                                onClick={handleClearDateFilter}
                                className="flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Limpiar</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleApplyDateFilter}
                                className="px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-lg shadow-sky-600/30 cursor-pointer"
                              >
                                Aplicar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Sede Filter */}
                      <select
                        value={selectedSedeFilter ?? ''}
                        onChange={(e) => { setSelectedSedeFilter(e.target.value === '' ? null : e.target.value as any); handleSearchTrigger(); }}
                        className={`text-xs font-semibold rounded-xl px-3.5 py-2 border outline-none transition-all cursor-pointer ${
                          selectedSedeFilter
                            ? 'bg-sky-500/15 border-sky-500/60 text-sky-300'
                            : 'bg-[#111a2e] hover:bg-[#152038] border-slate-700/80 text-slate-300'
                        }`}
                      >
                        <option value="">Sede (Todas)</option>
                        {SEDE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.shortLabel}>
                            Sede: {opt.shortLabel}
                          </option>
                        ))}
                      </select>

                      {/* Botón Popover: Más Filtros (4) */}
                      <div className="relative" ref={moreFiltersRef}>
                        <button
                          type="button"
                          onClick={() => setIsMoreFiltersOpen(prev => !prev)}
                          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer select-none ${
                            extraFiltersCount > 0 || isMoreFiltersOpen
                              ? 'bg-blue-600/20 border-sky-500/60 text-sky-300 shadow-sm shadow-sky-500/10'
                              : 'bg-[#111a2e] hover:bg-[#152038] border-slate-700/80 text-slate-300 hover:text-white'
                          }`}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                          <span>Más Filtros</span>
                          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                            extraFiltersCount > 0 ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {extraFiltersCount > 0 ? extraFiltersCount : '4'}
                          </span>
                        </button>

                        {isMoreFiltersOpen && (
                          <div className="absolute top-full mt-2 left-0 sm:left-auto sm:right-0 z-50 w-72 sm:w-80 bg-[#0d1629] border border-slate-700/90 rounded-2xl shadow-2xl shadow-black/80 p-4 space-y-3 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150">
                            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">Filtros Avanzados</span>
                              {extraFiltersCount > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedTipoFilter(null);
                                    setSelectedDocFilter('ALL');
                                    setSelectedFrecuenciaFilter(null);
                                    handleQuickRangeChange('ALL');
                                    setSelectedEquipoFilter(null);
                                    setSelectedResponsableFilter(null);
                                  }}
                                  className="text-[11px] font-semibold text-rose-400 hover:text-rose-300 cursor-pointer"
                                >
                                  Resetear
                                </button>
                              )}
                            </div>

                            <div>
                              <label className="text-[11px] font-semibold text-slate-400 block mb-1">Tipo de Mantenimiento</label>
                              <select
                                value={selectedTipoFilter ?? ''}
                                onChange={(e) => { setSelectedTipoFilter(e.target.value === '' ? null : e.target.value); handleSearchTrigger(); }}
                                className="w-full bg-[#131d33] border border-slate-700/80 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 outline-none focus:border-sky-500"
                              >
                                <option value="">Todos los tipos</option>
                                {tipoOptions.map(t => (
                                  <option key={t} value={t}>{t.toUpperCase()}</option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="text-[11px] font-semibold text-slate-400 block mb-1">Certificado / Documento</label>
                              <select
                                value={selectedDocFilter}
                                onChange={(e) => { setSelectedDocFilter(e.target.value as any); handleSearchTrigger(); }}
                                className="w-full bg-[#131d33] border border-slate-700/80 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 outline-none focus:border-sky-500"
                              >
                                <option value="ALL">Todos (Con y sin documento)</option>
                                <option value="CON_DOC">Con Documento Adjunto</option>
                                <option value="SIN_DOC">Sin Documento Adjunto</option>
                              </select>
                            </div>

                            <div>
                              <label className="text-[11px] font-semibold text-slate-400 block mb-1">Frecuencia</label>
                              <select
                                value={selectedFrecuenciaFilter ?? ''}
                                onChange={(e) => { setSelectedFrecuenciaFilter(e.target.value === '' ? null : e.target.value); handleSearchTrigger(); }}
                                className="w-full bg-[#131d33] border border-slate-700/80 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 outline-none focus:border-sky-500"
                              >
                                <option value="">Todas las frecuencias</option>
                                <option value="UNICA">Única</option>
                                <option value="RECURRENTE">Recurrente</option>
                                {frecuenciaOptions.map(f => (
                                  <option key={f} value={f}>Cada {f} Meses</option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="text-[11px] font-semibold text-slate-400 block mb-1">Período Rápido</label>
                              <select
                                value={quickRange}
                                onChange={(e) => handleQuickRangeChange(e.target.value)}
                                className="w-full bg-[#131d33] border border-slate-700/80 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 outline-none focus:border-sky-500"
                              >
                                <option value="ALL">Cualquier período</option>
                                <option value="ESTA_SEMANA">Esta Semana (Lun - Dom)</option>
                                <option value="SEMANA_PASADA">Semana Pasada</option>
                                <option value="ESTE_MES">Este Mes</option>
                                <option value="MES_PASADO">Mes Pasado</option>
                              </select>
                            </div>

                            <div className="pt-2 border-t border-slate-800 flex justify-end">
                              <button
                                type="button"
                                onClick={() => setIsMoreFiltersOpen(false)}
                                className="px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                              >
                                Listo
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Export & Reset Actions on the right */}
                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          type="button"
                          onClick={handleExportTasksPDF}
                          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold transition-all cursor-pointer border bg-[#131d33] text-slate-200 border-slate-700/80 hover:bg-slate-800 hover:border-slate-600"
                          title="Exportar vista actual a PDF"
                        >
                          <Download className="w-3.5 h-3.5 text-sky-400" />
                          <span className="hidden sm:inline">PDF</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleExportTasksExcel}
                          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold transition-all cursor-pointer border bg-[#064e3b]/70 text-emerald-300 border-emerald-700/60 hover:bg-emerald-900/70"
                          title="Exportar vista actual a Excel"
                        >
                          <FileText className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="hidden sm:inline">Excel</span>
                        </button>

                        {(fromDate || toDate || searchTerm || selectedEquipoFilter || selectedSedeFilter || selectedTipoFilter || selectedDocFilter !== 'ALL' || selectedFrecuenciaFilter || statusFilter !== 'ALL' || quickRange !== 'ALL') && (
                          <button
                            type="button"
                            onClick={handleClearFilters}
                            className="p-2 rounded-xl bg-[#131d33] hover:bg-rose-500/20 border border-slate-700/80 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 transition-all cursor-pointer"
                            title="Limpiar todos los filtros"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Quick Sub-filter Pills (Tipo / Doc / Frecuencia / Período) - like 2nd Image */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const next = !selectedTipoFilter ? 'PREVENTIVO' : selectedTipoFilter === 'PREVENTIVO' ? 'CORRECTIVO' : null;
                          setSelectedTipoFilter(next);
                          handleSearchTrigger();
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                          selectedTipoFilter
                            ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                            : 'bg-[#11192c] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        Tipo{selectedTipoFilter ? `: ${selectedTipoFilter}` : ''}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const next = selectedDocFilter === 'ALL' ? 'CON_DOC' : selectedDocFilter === 'CON_DOC' ? 'SIN_DOC' : 'ALL';
                          setSelectedDocFilter(next);
                          handleSearchTrigger();
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                          selectedDocFilter !== 'ALL'
                            ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                            : 'bg-[#11192c] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        Doc{selectedDocFilter === 'CON_DOC' ? ': Con Adjunto' : selectedDocFilter === 'SIN_DOC' ? ': Sin Adjunto' : ''}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const next = !selectedFrecuenciaFilter ? '6' : selectedFrecuenciaFilter === '6' ? '12' : selectedFrecuenciaFilter === '12' ? 'UNICA' : null;
                          setSelectedFrecuenciaFilter(next);
                          handleSearchTrigger();
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                          selectedFrecuenciaFilter
                            ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                            : 'bg-[#11192c] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        Frecuencia{selectedFrecuenciaFilter ? `: ${selectedFrecuenciaFilter === 'UNICA' ? 'Única' : `${selectedFrecuenciaFilter}M`}` : ''}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const next = quickRange === 'ALL' ? 'ESTA_SEMANA' : quickRange === 'ESTA_SEMANA' ? 'ESTE_MES' : 'ALL';
                          handleQuickRangeChange(next);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                          quickRange !== 'ALL'
                            ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                            : 'bg-[#11192c] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        Período{quickRange === 'ESTA_SEMANA' ? ': Esta Semana' : quickRange === 'ESTE_MES' ? ': Este Mes' : ''}
                      </button>
                    </div>
                  </div>

                  {/* --- DESKTOP CONSOLIDATED TABLE VIEW (No horizontal cutoff!) --- */}
                  <div className="hidden lg:block overflow-x-auto overflow-y-auto min-h-[420px] max-h-[72vh] dark-scroll">
                    <table className="w-full text-sm table-auto border-collapse">
                      <thead className="sticky top-0 z-20 bg-[#0d1527] shadow-sm">
                        <tr className="text-[11px] tracking-[0.14em] uppercase font-extrabold border-b border-slate-800 text-slate-300">
                          <th className="px-3.5 py-3.5 text-center w-14">#</th>
                          <th
                            onClick={() => handleSort('responsable')}
                            className="px-4 py-3.5 text-left w-36 cursor-pointer select-none hover:bg-white/5 transition-colors"
                          >
                            <span>Responsable</span>
                          </th>
                          <th
                            onClick={() => handleSort('equipo')}
                            className="px-4 py-3.5 text-left w-48 cursor-pointer select-none hover:bg-white/5 transition-colors"
                          >
                            <span>Equipo</span>
                          </th>
                          <th className="px-4 py-3.5 text-center w-28">Sede</th>
                          <th className="px-4 py-3.5 text-left">Actividad</th>
                          <th className="px-4 py-3.5 text-center w-40">Próx. Mant. / Fecha</th>
                          <th className="px-4 py-3.5 text-center w-40">Certificado</th>
                          <th
                            onClick={() => handleSort('estado')}
                            className="px-4 py-3.5 text-center w-36 cursor-pointer select-none hover:bg-white/5 transition-colors"
                          >
                            <span>Estado</span>
                          </th>
                          <th className="px-4 py-3.5 text-right w-28 pr-5">Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedTareas.length > 0 ? (
                          paginatedTareas.map((t) => {
                            const taskDate = getTaskDate(t);
                            const isNewGroup = taskDate !== lastGroupDate;
                            lastGroupDate = taskDate;

                            const itemIndex = computedItemNumbers[t.id] || t.itemNumber || 1;
                            const delayed = isTaskDelayed(t);
                            const isOverdue = t.estado !== 'CULMINADO' && t.estado !== 'HECHO' && t.fecha && getDaysDiff(todayStr, t.fecha) < 0;
                            const isSelectedRow = selectedDetailTaskId === t.id;
                            const hasDocs = Boolean(t.certificadoPath || (t as any).archivos?.length > 0);
                            const docCount = (t as any).archivos?.length || (t.certificadoPath ? 1 : 0);
                            const equiposList = (t.equipo || '-')
                              .split('|')
                              .map((s) => s.trim())
                              .filter(Boolean);

                            return (
                              <>
                                {/* Date Group Divider */}
                                {isNewGroup && (
                                  <tr key={`group-${taskDate}`} className="select-none">
                                    <td colSpan={9} className="px-5 py-3 bg-[#0e182c]/90 border-y border-[#1b2842]">
                                      <div className="flex items-center gap-2.5">
                                        <Calendar className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                        <span className="text-[11px] font-extrabold tracking-[0.14em] uppercase text-slate-200">
                                          {formatFriendlyDate(taskDate)}
                                        </span>
                                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300">
                                          {sortedTareas.filter(x => getTaskDate(x) === taskDate).length} {sortedTareas.filter(x => getTaskDate(x) === taskDate).length === 1 ? 'Tarea' : 'Tareas'}
                                        </span>
                                      </div>
                                    </td>
                                  </tr>
                                )}

                                <tr
                                  key={t.id}
                                  onClick={() => handleSelectDetailTask(isSelectedRow ? null : t.id)}
                                  className={`border-b border-[#182338] transition-all duration-150 cursor-pointer group/row ${
                                    isSelectedRow
                                      ? 'bg-[#142240] border-l-[3px] border-l-sky-400'
                                      : isOverdue || delayed
                                      ? 'bg-[#111629] hover:bg-[#152039] border-l-[3px] border-l-rose-500'
                                      : 'bg-[#0b101e] hover:bg-[#121c33]'
                                  }`}
                                >
                                  {/* 1. Item # + Warning icon */}
                                  <td className="px-3 py-3.5 text-center align-middle select-none">
                                    <div className="inline-flex items-center justify-center gap-1 font-bold text-xs text-slate-300">
                                      {(isOverdue || delayed) && (
                                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                      )}
                                      <span>{itemIndex}</span>
                                    </div>
                                  </td>

                                  {/* 2. Responsable */}
                                  <td className="px-4 py-3.5 align-middle">
                                    <span className="text-[13px] font-semibold text-slate-200 block truncate max-w-[140px]" title={t.responsable}>
                                      {t.responsable}
                                    </span>
                                  </td>

                                  {/* 3. Equipo (with smart multi-equipo chips) */}
                                  <td className="px-4 py-3.5 align-middle">
                                    {equiposList.length > 1 ? (
                                      <div className="flex flex-wrap gap-1 max-w-[220px]">
                                        {equiposList.map((eqName, eqIdx) => (
                                          <span
                                            key={eqIdx}
                                            className="px-1.5 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/25 text-sky-300 text-[10px] font-extrabold tracking-tight"
                                          >
                                            {eqName}
                                          </span>
                                        ))}
                                      </div>
                                    ) : (
                                      <span className="text-[13px] font-extrabold text-sky-400 tracking-wide leading-tight">
                                        {equiposList[0] || '-'}
                                      </span>
                                    )}
                                  </td>

                                  {/* 4. Sede (Separada en su propia columna) */}
                                  <td className="px-4 py-3.5 text-center align-middle">
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-[0.14em] bg-slate-800/90 border border-slate-700/80 text-slate-300">
                                      {t.sede || 'LIMA'}
                                    </span>
                                  </td>

                                  {/* 5. Actividad + Meta subtitle */}
                                  <td className="px-4 py-3.5 align-middle">
                                    <div className="space-y-1.5 max-w-md">
                                      <p className="text-[13px] font-medium text-slate-200 line-clamp-2 leading-snug">
                                        {t.descripcion}
                                      </p>
                                      <div className="flex flex-wrap items-center gap-2 text-[10px]">
                                        {t.tipo && (
                                          <span className={`font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                                            t.tipo.toUpperCase() === 'CORRECTIVO'
                                              ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                                              : t.tipo.toUpperCase() === 'PREVENTIVO'
                                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                                              : 'bg-sky-500/10 border-sky-500/30 text-sky-400'
                                          }`}>
                                            {t.tipo}
                                          </span>
                                        )}
                                        <span className="text-slate-400 font-semibold">
                                          • {t.frecuenciaHrs ? `${t.frecuenciaHrs} Hrs` : t.frecuenciaMeses ? `${t.frecuenciaMeses}M` : 'Única'}
                                        </span>
                                        {t.falla && t.falla !== '-' && (
                                          <span className="text-rose-400/90 font-medium truncate max-w-[200px]" title={`Falla: ${t.falla}`}>
                                            • Falla: {t.falla}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </td>

                                  {/* 6. Próx. Mantenimiento & Fecha Culminado */}
                                  <td className="px-3 py-3.5 text-center align-middle select-none">
                                    <div className="flex flex-col items-center justify-center gap-1">
                                      {renderProximoBadge(t)}
                                      <span className="text-[10px] text-slate-400 font-medium">
                                        {t.fechaCulminado
                                          ? `Culm: ${formatSmallDate(t.fechaCulminado)}`
                                          : t.fecha
                                          ? `Prog: ${formatSmallDate(t.fecha)}`
                                          : 'Sin fecha culm.'}
                                      </span>
                                    </div>
                                  </td>

                                  {/* 7. Certificado */}
                                  <td
                                    className="px-3 py-3.5 text-center align-middle select-none"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="flex flex-col items-center justify-center">
                                      {hasDocs ? (
                                        <button
                                          type="button"
                                          onClick={() => openFilesModal(t.id)}
                                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-[10px] font-bold transition-all cursor-pointer"
                                        >
                                          <Paperclip className="w-3 h-3 text-sky-400" />
                                          <span>Certificado ({docCount})</span>
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => openMultiUploadModal(t.id)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#11192d] hover:bg-[#17233f] border border-dashed border-slate-700 hover:border-sky-500/40 text-slate-400 hover:text-sky-300 text-[10px] font-semibold transition-all cursor-pointer"
                                        >
                                          <Paperclip className="w-3 h-3" />
                                          <span>Subir Certif.</span>
                                        </button>
                                      )}
                                    </div>
                                  </td>

                                  {/* 8. Estado + Envejecido badge */}
                                  <td className="px-4 py-3.5 text-center align-middle select-none">
                                    <div className="flex flex-col items-center justify-center gap-1">
                                      {t.estado === 'PENDIENTE' && (
                                        <span className="inline-flex px-3 py-1 text-[10px] font-extrabold rounded-full border bg-rose-500/15 border-rose-500/35 text-rose-400 tracking-wider">
                                          PENDIENTE
                                        </span>
                                      )}
                                      {t.estado === 'EN_PROCESO' && (
                                        <span className="inline-flex px-3 py-1 text-[10px] font-extrabold rounded-full border bg-amber-500/15 border-amber-500/35 text-amber-400 tracking-wider">
                                          EN PROCESO
                                        </span>
                                      )}
                                      {(t.estado === 'CULMINADO' || t.estado === 'HECHO') && (
                                        <span className="inline-flex px-3 py-1 text-[10px] font-extrabold rounded-full border bg-emerald-500/15 border-emerald-500/35 text-emerald-400 tracking-wider">
                                          CULMINADO
                                        </span>
                                      )}

                                      {delayed && (
                                        <span
                                          className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-md border text-rose-300 bg-rose-950/70 border-rose-500/30"
                                          title="Tarea pendiente por más de 7 días"
                                        >
                                          <AlertTriangle className="w-2.5 h-2.5 text-rose-400" />
                                          <span>Envejecido &gt;7d</span>
                                        </span>
                                      )}
                                    </div>
                                  </td>

                                  {/* 9. Acciones (Eye detail, Edit, Delete) */}
                                  <td
                                    className="px-3 py-3.5 text-right pr-5 align-middle select-none"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="inline-flex items-center justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => handleSelectDetailTask(isSelectedRow ? null : t.id)}
                                        className={`p-1.5 rounded-xl border transition-all cursor-pointer ${
                                          isSelectedRow
                                            ? 'bg-sky-500 text-slate-950 border-sky-400 shadow-md shadow-sky-500/20'
                                            : 'bg-[#131f38] border-slate-700/80 text-sky-400 hover:bg-sky-500/20 hover:border-sky-500/40'
                                        }`}
                                        title="Ver detalle de tarea"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                      </button>

                                      {!isViewer && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => { setEditingTask(t); setIsTaskModalOpen(true); }}
                                            className="p-1.5 rounded-xl border border-slate-700/80 bg-[#131f38] text-slate-300 hover:text-sky-300 hover:border-sky-500/40 transition-all cursor-pointer"
                                            title="Editar tarea"
                                          >
                                            <Edit2 className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteId(t.id)}
                                            className="p-1.5 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition-all cursor-pointer"
                                            title="Eliminar tarea"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              </>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={9} className="p-12 text-center text-slate-400 font-semibold">
                              <div className="flex flex-col items-center justify-center gap-2">
                                <AlertCircle className="w-8 h-8 text-slate-500" />
                                <p className="text-sm">No se encontraron tareas registradas con los filtros seleccionados.</p>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* TABLET / MOBILE RESPONSIVE CARDS VIEW */}
                  <div className="block lg:hidden divide-y divide-slate-800 bg-[#0b101e]">
                    {paginatedTareas.length > 0 ? (
                      paginatedTareas.map((t) => {
                        const itemIndex = computedItemNumbers[t.id] || t.itemNumber || 1;
                        const delayed = isTaskDelayed(t);
                        const isOverdue = t.estado !== 'CULMINADO' && t.estado !== 'HECHO' && t.fecha && getDaysDiff(todayStr, t.fecha) < 0;

                        return (
                          <div
                            key={`mobile-${t.id}`}
                            onClick={() => handleSelectDetailTask(t.id)}
                            className={`p-4 transition-colors duration-150 cursor-pointer hover:bg-[#142038] ${
                              isOverdue || delayed ? 'border-l-4 border-l-rose-500 bg-[#101628]' : 'bg-[#0b101e]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <div className="flex items-center gap-1.5">
                                <span className="px-2 py-0.5 border border-slate-700 bg-slate-800 rounded-lg text-[10px] font-extrabold text-slate-300">
                                  #{itemIndex}
                                </span>
                                <span className="text-[11px] font-bold text-slate-400">
                                  {formatSmallDate(getTaskDate(t))}
                                </span>
                              </div>
                              <div className="shrink-0">
                                {t.estado === 'PENDIENTE' && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400">
                                    PENDIENTE
                                  </span>
                                )}
                                {t.estado === 'EN_PROCESO' && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400">
                                    EN PROCESO
                                  </span>
                                )}
                                {(t.estado === 'CULMINADO' || t.estado === 'HECHO') && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                                    CULMINADO
                                  </span>
                                )}
                              </div>
                            </div>

                            <p className="text-xs font-bold uppercase text-slate-200">
                              {t.responsable} • <span className="font-extrabold text-sky-400">{t.equipo || 'Sin Equipo'}</span>
                              <span className="ml-2 px-1.5 py-0.5 text-[9px] rounded bg-slate-800 text-slate-300 border border-slate-700">
                                {t.sede || 'LIMA'}
                              </span>
                            </p>

                            <p className="text-xs mt-1.5 font-medium text-slate-300 line-clamp-2">
                              {t.descripcion}
                            </p>
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-8 text-center">
                        <AlertCircle className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                        <p className="text-xs font-semibold text-slate-400">
                          No se encontraron tareas registradas con los filtros seleccionados.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* --- MODERN PAGINATION CONTROLS BAR --- */}
                  <div className="px-5 py-3.5 border-t border-[#1b263b] bg-[#0d1426] flex flex-col sm:flex-row items-center justify-between gap-4 select-none rounded-b-2xl">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-400">Mostrar</span>
                      <select
                        value={pageSize}
                        onChange={(e) => setPageSize(Number(e.target.value))}
                        className="text-xs font-bold rounded-lg p-1 px-2 bg-[#0b101e] border border-slate-700 text-slate-200 focus:outline-none focus:border-sky-500"
                      >
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                      </select>
                      <span className="text-xs font-medium text-slate-400">registros</span>
                    </div>

                    {totalPages > 1 && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setCurrentPage(1)}
                          disabled={currentPage === 1}
                          className="p-1.5 rounded-lg border border-[#1e293b] bg-[#0b0f19] hover:bg-slate-800/60 text-slate-400 hover:text-slate-200 disabled:opacity-40 cursor-pointer"
                          title="Primera página"
                        >
                          <ChevronsLeft className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                          disabled={currentPage === 1}
                          className="p-1.5 rounded-lg border border-[#1e293b] bg-[#0b0f19] hover:bg-slate-800/60 text-slate-400 hover:text-slate-200 disabled:opacity-40 cursor-pointer"
                          title="Página anterior"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((idx) => {
                          const show = idx === 1 || idx === totalPages || Math.abs(idx - currentPage) <= 1;
                          if (!show) {
                            if (idx === 2 || idx === totalPages - 1) {
                              return <span key={`ellipsis-${idx}`} className="px-1.5 text-xs text-slate-600">...</span>;
                            }
                            return null;
                          }
                          return (
                            <button
                              key={idx}
                              onClick={() => setCurrentPage(idx)}
                              className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                                idx === currentPage
                                  ? 'bg-sky-500 text-slate-950 border-sky-400 shadow-md shadow-sky-500/20'
                                  : 'bg-[#0b0f19] hover:bg-slate-800/50 text-slate-300 border-[#1e293b]'
                              }`}
                            >
                              {idx}
                            </button>
                          );
                        })}

                        <button
                          onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                          disabled={currentPage === totalPages}
                          className="p-1.5 rounded-lg border border-[#1e293b] bg-[#0b0f19] hover:bg-slate-800/60 text-slate-400 hover:text-slate-200 disabled:opacity-40 cursor-pointer"
                          title="Página siguiente"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setCurrentPage(totalPages)}
                          disabled={currentPage === totalPages}
                          className="p-1.5 rounded-lg border border-[#1e293b] bg-[#0b0f19] hover:bg-slate-800/60 text-slate-400 hover:text-slate-200 disabled:opacity-40 cursor-pointer"
                          title="Última página"
                        >
                          <ChevronsRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </section>

                {/* --- RIGHT: SLIDE-OVER DETAIL PANEL ("Detalle de Tarea #N" - 2nd Image) --- */}
                {selectedDetailTask && (
                  <aside className="w-full lg:w-[360px] xl:w-[390px] shrink-0 bg-[#0c1427] border border-sky-500/30 rounded-2xl shadow-2xl shadow-black/70 overflow-hidden sticky top-4 animate-in slide-in-from-right-4 fade-in duration-200">
                    {/* Panel Header */}
                    <div className="px-5 py-4 bg-gradient-to-r from-[#0f1b35] to-[#132347] border-b border-slate-800 flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-extrabold text-white tracking-tight">
                          Detalle de Tarea #{computedItemNumbers[selectedDetailTask.id] || selectedDetailTask.itemNumber || 1}
                        </h3>
                        <p className="text-[11px] text-sky-400 font-semibold mt-0.5">
                          {selectedDetailTask.equipo || 'Equipo General'} • {selectedDetailTask.sede || 'LIMA'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectDetailTask(null)}
                        className="p-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                        title="Cerrar panel"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Panel Body */}
                    <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto dark-scroll">
                      {/* Estado & Quick Switcher */}
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                          Estado
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {selectedDetailTask.estado === 'PENDIENTE' && (
                            <span className="inline-flex px-3 py-1 text-xs font-extrabold rounded-full border bg-rose-500/15 border-rose-500/35 text-rose-400">
                              PENDIENTE
                            </span>
                          )}
                          {selectedDetailTask.estado === 'EN_PROCESO' && (
                            <span className="inline-flex px-3 py-1 text-xs font-extrabold rounded-full border bg-amber-500/15 border-amber-500/35 text-amber-400">
                              EN PROCESO
                            </span>
                          )}
                          {(selectedDetailTask.estado === 'CULMINADO' || selectedDetailTask.estado === 'HECHO') && (
                            <span className="inline-flex px-3 py-1 text-xs font-extrabold rounded-full border bg-emerald-500/15 border-emerald-500/35 text-emerald-400">
                              CULMINADO
                            </span>
                          )}

                          {isTaskDelayed(selectedDetailTask) && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg border text-rose-300 bg-rose-950/80 border-rose-500/30">
                              <AlertTriangle className="w-3 h-3 text-rose-400" />
                              <span>Envejecido &gt;7d</span>
                            </span>
                          )}
                        </div>

                        {/* Quick status switch buttons for non-viewers */}
                        {!isViewer && (
                          <div className="grid grid-cols-3 gap-1.5 mt-3 p-1 bg-[#090f1d] border border-slate-800 rounded-xl">
                            {[
                              { code: 'PENDIENTE', label: 'Pendiente' },
                              { code: 'EN_PROCESO', label: 'En Proceso' },
                              { code: 'CULMINADO', label: 'Culminado' },
                            ].map((st) => {
                              const active = (selectedDetailTask.estado === 'HECHO' ? 'CULMINADO' : selectedDetailTask.estado) === st.code;
                              return (
                                <button
                                  key={st.code}
                                  type="button"
                                  onClick={() => handleToggleStatus(selectedDetailTask.id, st.code)}
                                  className={`py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                    active
                                      ? 'bg-sky-500 text-slate-950 shadow-sm'
                                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                                  }`}
                                >
                                  {st.label}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Tipo, Frecuencia y Falla */}
                      <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#091020] border border-slate-800/90">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                            Tipo y Frecuencia
                          </span>
                          <p className="text-xs font-extrabold text-white mt-1">
                            {(selectedDetailTask.tipo || 'MANTENIMIENTO').toUpperCase()} •{' '}
                            <span className="text-sky-400">
                              {selectedDetailTask.frecuenciaHrs
                                ? `${selectedDetailTask.frecuenciaHrs} Hrs`
                                : selectedDetailTask.frecuenciaMeses
                                ? `${selectedDetailTask.frecuenciaMeses}M`
                                : 'Única'}
                            </span>
                          </p>
                        </div>

                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                            Responsable
                          </span>
                          <p className="text-xs font-bold text-slate-200 mt-1 truncate" title={selectedDetailTask.responsable}>
                            {selectedDetailTask.responsable}
                          </p>
                        </div>

                        {selectedDetailTask.falla && selectedDetailTask.falla !== '-' && (
                          <div className="col-span-2 pt-2 border-t border-slate-800/80">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400 block">
                              Falla Reportada
                            </span>
                            <p className="text-xs font-medium text-slate-200 mt-0.5">
                              {selectedDetailTask.falla}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Fechas y Próximo Mantenimiento */}
                      <div className="space-y-2">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                            Fecha Programada / Registro
                          </span>
                          <p className="text-xs font-semibold text-slate-200 mt-0.5">
                            {formatFriendlyDate(getTaskDate(selectedDetailTask))}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                              Fecha Culminado
                            </span>
                            {!isViewer ? (
                              <input
                                type="date"
                                value={selectedDetailTask.fechaCulminado || ''}
                                onChange={(e) => handleUpdateFechaCulminado(selectedDetailTask.id, e.target.value)}
                                className="mt-1 bg-[#111a2e] border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-200 focus:outline-none focus:border-sky-500 [color-scheme:dark]"
                              />
                            ) : (
                              <span className="text-xs font-semibold text-slate-300">
                                {selectedDetailTask.fechaCulminado ? formatSmallDate(selectedDetailTask.fechaCulminado) : '--/--/----'}
                              </span>
                            )}
                          </div>

                          <div className="text-right">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                              Próximo Mant.
                            </span>
                            {renderProximoBadge(selectedDetailTask)}
                          </div>
                        </div>
                      </div>

                      {/* Descripción Extendida */}
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                          Descripción extendida
                        </span>
                        <div className="p-3.5 rounded-xl bg-[#091020] border border-slate-800/90 text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                          {selectedDetailTask.descripcion || 'Sin descripción registrada.'}
                        </div>
                      </div>

                      {/* Repuestos / Materiales (Siempre en Detalle de Tarea) */}
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                          Repuestos / Materiales
                        </span>
                        <div className="p-3.5 rounded-xl bg-[#091020] border border-slate-800/90 flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <Wrench className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                            <span className="text-slate-200 font-medium break-words">
                              {selectedDetailTask.repuestos && selectedDetailTask.repuestos !== '-'
                                ? selectedDetailTask.repuestos
                                : 'Sin repuestos registrados'}
                            </span>
                          </div>
                          {selectedDetailTask.cantidad && selectedDetailTask.cantidad !== '-' && (
                            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-sky-300 font-bold text-xs shrink-0">
                              Cant: {selectedDetailTask.cantidad}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Adjuntos / Docs */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Adjuntos / Docs
                          </span>
                          <button
                            type="button"
                            onClick={() => openMultiUploadModal(selectedDetailTask.id)}
                            className="text-[11px] font-bold text-sky-400 hover:text-sky-300 cursor-pointer"
                          >
                            + Subir documento
                          </button>
                        </div>

                        {drawerLoadingFiles ? (
                          <div className="p-4 rounded-xl bg-[#091020] border border-slate-800 flex items-center justify-center gap-2 text-xs text-slate-400">
                            <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
                            <span>Cargando adjuntos...</span>
                          </div>
                        ) : drawerFiles.length > 0 ? (
                          <div className="space-y-2">
                            {drawerFiles.map((f: any) => {
                              const fileName = (f.path || '').split('/').pop();
                              return (
                                <div
                                  key={f.id}
                                  className="flex items-center justify-between p-3 rounded-xl bg-[#101b33] border border-slate-700/80 hover:border-sky-500/40 transition-all"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                                    <Paperclip className="w-4 h-4 text-sky-400 shrink-0" />
                                    <span className="text-xs font-semibold text-slate-200 truncate" title={f.originalName}>
                                      {f.originalName}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFilesModalOpen(true);
                                        setModalFiles(drawerFiles);
                                        openPreview(fileName, f.originalName);
                                      }}
                                      className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-[11px] font-bold cursor-pointer"
                                    >
                                      Ver
                                    </button>
                                    <a
                                      href={`/api/tareas/archivo?file=${encodeURIComponent(fileName)}`}
                                      download={f.originalName}
                                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                                      title="Descargar"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                    </a>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openMultiUploadModal(selectedDetailTask.id)}
                            className="w-full p-3.5 rounded-xl bg-[#091020] hover:bg-[#101b33] border border-dashed border-slate-700 hover:border-sky-500/40 flex items-center justify-center gap-2 text-xs font-semibold text-slate-400 hover:text-sky-300 transition-all cursor-pointer"
                          >
                            <Paperclip className="w-4 h-4 text-sky-400" />
                            <span>Sin certificados adjuntos (Clic para subir)</span>
                          </button>
                        )}

                        {/* Botón de Conformidad si aplica */}
                        {(selectedDetailTask.estado === 'CULMINADO' || selectedDetailTask.estado === 'HECHO') &&
                          (selectedDetailTask.tipo || '').toUpperCase() === 'PREVENTIVO' &&
                          Number(selectedDetailTask.frecuenciaMeses) === 12 &&
                          (isAutoclave(selectedDetailTask.equipo || '') || isSteriVac(selectedDetailTask.equipo || '')) && (
                            <a
                              href={`/api/tareas/export/excel?id=${selectedDetailTask.id}`}
                              download={`Informe_Conformidad_${selectedDetailTask.equipo?.replace(/\s+/g, '_') || 'tarea'}.xlsx`}
                              className="mt-2 w-full inline-flex items-center justify-center gap-2 p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 text-xs font-bold transition-all"
                            >
                              <span>📊 Descargar Informe de Conformidad</span>
                            </a>
                          )}
                      </div>

                      {/* Footer Actions inside Drawer */}
                      {!isViewer && (
                        <div className="pt-3 border-t border-slate-800 flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTask(selectedDetailTask);
                              setIsTaskModalOpen(true);
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-bold shadow-md shadow-sky-500/20 cursor-pointer transition-all"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Editar Tarea</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(selectedDetailTask.id)}
                            className="p-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 cursor-pointer transition-all"
                            title="Eliminar tarea"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </aside>
                )}

                {/* --- RIGHT: PLANT LIVE SUMMARY & QUICK EQUIPMENT INSPECTOR (Shown when enabled and no task is open) --- */}
                {showPulsePanel && !selectedDetailTask && (
                  <aside className="hidden xl:block w-[320px] shrink-0 bg-[#0c1427] border border-[#1b2842] rounded-2xl shadow-xl shadow-black/50 overflow-hidden sticky top-4 animate-in slide-in-from-right-4 fade-in duration-200">
                    {/* Header */}
                    <div className="px-4 py-3.5 bg-gradient-to-r from-[#0f1b35] to-[#132347] border-b border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-sky-400" />
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                          Pulso Operativo de Planta
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-[10px] font-bold text-sky-300">
                          En vivo
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowPulsePanel(false)}
                          className="p-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                          title="Cerrar Pulso Operativo"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="p-4 space-y-4">
                      {/* 1. Barra de Cumplimiento Global */}
                      <div className="p-3.5 rounded-xl bg-[#091020] border border-slate-800/90">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[11px] font-bold text-slate-300">Tasa de Cumplimiento</span>
                          <span className="text-sm font-extrabold text-sky-400">
                            {totalCount > 0 ? Math.round((culminadasCount / totalCount) * 100) : 0}%
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 rounded-full transition-all duration-500"
                            style={{ width: `${totalCount > 0 ? Math.round((culminadasCount / totalCount) * 100) : 0}%` }}
                          />
                        </div>
                        <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-slate-800/80 text-center">
                          <div>
                            <span className="text-[10px] text-slate-400 block">Pendientes</span>
                            <span className="text-xs font-extrabold text-rose-400">{pendientesCount}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block">Envejecidas</span>
                            <span className="text-xs font-extrabold text-amber-400">{envejecidasCount}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block">Con Certif.</span>
                            <span className="text-xs font-extrabold text-emerald-400">{conDocsProximosCount}</span>
                          </div>
                        </div>
                      </div>

                      {/* 2. Estado Rápido por Sede (1 clic para filtrar) */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Pendientes por Sede
                          </span>
                          {selectedSedeFilter && (
                            <button
                              type="button"
                              onClick={() => { setSelectedSedeFilter(null); handleSearchTrigger(); }}
                              className="text-[10px] font-bold text-sky-400 hover:underline cursor-pointer"
                            >
                              Ver todas
                            </button>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          {['Lima', 'Trujillo', 'Cochera'].map((sedeName) => {
                            const totalSede = tareas.filter(t => (t.sede || 'Lima').toLowerCase() === sedeName.toLowerCase()).length;
                            const pendSede = tareas.filter(t => (t.sede || 'Lima').toLowerCase() === sedeName.toLowerCase() && t.estado !== 'CULMINADO' && t.estado !== 'HECHO').length;
                            const isSelected = (selectedSedeFilter || '').toLowerCase() === sedeName.toLowerCase();
                            return (
                              <button
                                key={sedeName}
                                type="button"
                                onClick={() => {
                                  setSelectedSedeFilter(isSelected ? null : sedeName);
                                  handleSearchTrigger();
                                }}
                                className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                  isSelected
                                    ? 'bg-sky-500/15 border-sky-500/50 text-white'
                                    : 'bg-[#091020] hover:bg-[#101c35] border-slate-800/90 text-slate-300'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <MapPin className={`w-3.5 h-3.5 ${isSelected ? 'text-sky-400' : 'text-slate-400'}`} />
                                  <span className="text-xs font-bold uppercase">{sedeName}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  {pendSede > 0 ? (
                                    <span className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 text-[10px] font-extrabold">
                                      {pendSede} pend.
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold">
                                      Al día
                                    </span>
                                  )}
                                  <span className="text-[10px] text-slate-500 font-semibold">({totalSede})</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 3. Equipos con Atención Prioritaria (1 clic para filtrar o abrir) */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Equipos con Tareas Activas
                          </span>
                          {selectedEquipoFilter && (
                            <button
                              type="button"
                              onClick={() => { setSelectedEquipoFilter(null); handleSearchTrigger(); }}
                              className="text-[10px] font-bold text-sky-400 hover:underline cursor-pointer"
                            >
                              Limpiar
                            </button>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          {(() => {
                            const counts: Record<string, { pend: number; sampleId: string }> = {};
                            tareas.forEach((t) => {
                              if (t.estado === 'CULMINADO' || t.estado === 'HECHO') return;
                              const eqs = (t.equipo || 'Equipo General').split('|').map(s => s.trim()).filter(Boolean);
                              eqs.forEach((eq) => {
                                if (!counts[eq]) counts[eq] = { pend: 0, sampleId: t.id };
                                counts[eq].pend += 1;
                              });
                            });
                            const topEquipos = Object.entries(counts)
                              .sort((a, b) => b[1].pend - a[1].pend)
                              .slice(0, 5);

                            if (topEquipos.length === 0) {
                              return (
                                <div className="p-3 rounded-xl bg-[#091020] border border-slate-800 text-xs text-emerald-400 text-center font-semibold">
                                  ✓ Todos los equipos están al día
                                </div>
                              );
                            }

                            return topEquipos.map(([eqName, info]) => {
                              const isEqSelected = selectedEquipoFilter === eqName;
                              return (
                                <div
                                  key={eqName}
                                  className={`flex items-center justify-between p-2 rounded-xl border transition-all ${
                                    isEqSelected
                                      ? 'bg-sky-500/15 border-sky-500/50'
                                      : 'bg-[#091020] hover:bg-[#101c35] border-slate-800/90'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedEquipoFilter(isEqSelected ? null : eqName);
                                      handleSearchTrigger();
                                    }}
                                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                                    title={`Filtrar por ${eqName}`}
                                  >
                                    <Wrench className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                    <span className="text-xs font-bold text-slate-200 truncate">{eqName}</span>
                                  </button>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className="px-2 py-0.5 rounded-md bg-slate-800 text-sky-300 text-[10px] font-extrabold">
                                      {info.pend}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleSelectDetailTask(info.sampleId)}
                                      className="p-1 rounded-lg bg-[#13203b] hover:bg-sky-500/20 text-sky-400 cursor-pointer"
                                      title="Inspeccionar tarea pendiente"
                                    >
                                      <Eye className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </div>

                      <p className="text-[10px] text-slate-400 text-center pt-1">
                        💡 Haz clic en cualquier fila o en <span className="text-sky-400 font-bold">👁️</span> para ver el detalle completo de una tarea.
                      </p>
                    </div>
                  </aside>
                )}

              </div>
            </div>
          )}
      </main>
      </div>

      {/* --- MODALS & DIALOGS --- */}

      {/* Task Modal (Create & Edit) */}
      <TaskModal
        isOpen={isTaskModalOpen}
        title={editingTask ? 'Editar Tarea' : derivedTaskPrefill ? 'Derivar Incidencia a Tarea Correctiva' : 'Crear Nueva Tarea'}
        onClose={() => {
          setIsTaskModalOpen(false);
          setEditingTask(null);
          setDerivedTaskPrefill(null);
        }}
      >
        <TaskForm
          responsables={responsables}
          existingEquipos={Array.from(
            new Set(
              tareas
                .flatMap((t) => {
                  const eq = t.equipo;
                  if (!eq) return [];
                  if (eq.includes(' | ')) {
                    return eq.split(' | ').map(s => s.trim());
                  }
                  return [eq.trim()];
                })
                .filter((e): e is string => typeof e === 'string' && e.trim() !== '')
            )
          )}
          initialValues={
            editingTask
              ? {
                  responsable: editingTask.responsable,
                  descripcion: editingTask.descripcion,
                  estado: editingTask.estado,
                  itemNumber: editingTask.itemNumber ?? '',
                  fecha: editingTask.fecha ?? '',
                  equipo: editingTask.equipo ?? '',
                  sede: editingTask.sede ?? '',
                  falla: editingTask.falla ?? '',
                  tipo: editingTask.tipo ?? '',
                  repuestos: editingTask.repuestos ?? '',
                  cantidad: editingTask.cantidad ?? '',
                  frecuenciaMeses: editingTask.frecuenciaMeses,
                  esRecurrente: editingTask.esRecurrente ?? true,
                  horaInicio: editingTask.horaInicio,
                  frecuenciaHrs: editingTask.frecuenciaHrs,
                  proximoMantenimientoHrs: editingTask.proximoMantenimientoHrs
                }
              : derivedTaskPrefill
              ? derivedTaskPrefill
              : selectedEquipoFilter
              ? {
                  responsable: '',
                  descripcion: '',
                  estado: 'PENDIENTE',
                  itemNumber: '',
                  fecha: '',
                  equipo: selectedEquipoFilter,
                  sede: '',
                  falla: '',
                  tipo: '',
                  repuestos: '',
                  cantidad: '',
                  frecuenciaMeses: null,
                  esRecurrente: true
                }
              : undefined
          }
          onSubmit={handleCreateOrUpdateTask}
          onCancel={() => {
            setIsTaskModalOpen(false);
            setEditingTask(null);
          }}
          isSubmitting={isSubmitting}
        />
      </TaskModal>

      {/* Rename Responsible Modal */}
      <TaskModal
        isOpen={isRenameModalOpen}
        title="Renombrar Responsable"
        onClose={() => {
          setIsRenameModalOpen(false);
          setRenamingResp(null);
        }}
      >
        <form onSubmit={handleRenameResponsible} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Nombre</label>
            <input
              type="text"
              value={newRenamedName}
              onChange={(e) => setNewRenamedName(e.target.value)}
              className="w-full bg-slate-950 border border-white/10 hover:border-white/20 rounded-xl py-2.5 px-3 text-slate-200 text-sm focus:outline-none focus:border-brand-500 uppercase font-medium"
              placeholder="Nombre del responsable"
              required
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setIsRenameModalOpen(false);
                setRenamingResp(null);
              }}
              className="py-2 px-4 rounded-xl hover:bg-white/5 border border-white/10 text-xs font-semibold text-slate-400 hover:text-white transition-all"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="py-2 px-4 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold transition-all"
            >
              Guardar Cambios
            </button>
          </div>
        </form>
      </TaskModal>

      {/* Multi-File Upload Modal */}
      <TaskModal
        isOpen={isMultiUploadOpen}
        title="Subir Documentos (Máx. 4)"
        onClose={() => setIsMultiUploadOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-[11px] text-slate-500">Puedes asignar un nombre personalizado a cada archivo antes de subirlo.</p>
          
          <div className="space-y-3">
            {multiUploadSlots.map((slot, idx) => {
              const matchedExistingFile = multiUploadHistoryFiles.find(f => 
                (f.originalName || '').toLowerCase().trim() === (slot.name || '').toLowerCase().trim()
              );
              return (
                <div key={idx} className={`p-3 rounded-2xl border ${isPremiumDarkMode ? 'bg-slate-900/50 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">Nombre del Archivo</label>
                      <input
                        type="text"
                        value={slot.name}
                        onChange={(e) => {
                          const newSlots = [...multiUploadSlots];
                          newSlots[idx].name = e.target.value;
                          setMultiUploadSlots(newSlots);
                        }}
                        className={`w-full text-xs rounded-lg px-3 py-2 border outline-none ${
                          isPremiumDarkMode ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
                        }`}
                        placeholder="Ej. Certificado de Calibración"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="file"
                        id={`multi-file-${idx}`}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          if (file && file.size > 100 * 1024 * 1024) {
                            alert('El archivo excede el límite máximo permitido de 100MB.');
                            e.target.value = '';
                            return;
                          }
                          const newSlots = [...multiUploadSlots];
                          newSlots[idx].file = file;
                          if (file && !newSlots[idx].name) newSlots[idx].name = file.name;
                          setMultiUploadSlots(newSlots);
                        }}
                      />
                      <label
                        htmlFor={`multi-file-${idx}`}
                        className={`flex-1 text-center py-2 rounded-lg border text-[10px] font-bold cursor-pointer transition-all ${
                          slot.file 
                            ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-500' 
                            : 'bg-slate-200/50 border-slate-300 text-slate-600'
                        }`}
                      >
                        {slot.file ? '✅ Archivo Seleccionado' : '📁 Seleccionar Archivo'}
                      </label>
                      {slot.file && (
                        <button
                          onClick={() => {
                            const newSlots = [...multiUploadSlots];
                            newSlots[idx].file = null;
                            setMultiUploadSlots(newSlots);
                          }}
                          className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                  {slot.file && (
                    <div className="mt-1 text-[9px] text-slate-400 truncate">
                      Archivo: {slot.file.name}
                    </div>
                  )}
                  {matchedExistingFile && (
                    <div className={`mt-2.5 flex items-center justify-between border-t border-dashed pt-2 text-[11px] ${
                      isPremiumDarkMode ? 'border-slate-800' : 'border-slate-200'
                    }`}>
                      <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                        <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span>✓ Guardado en el servidor</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const existingFileName = (matchedExistingFile.path || '').split('/').pop();
                          openPreview(existingFileName, matchedExistingFile.originalName);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-colors ${
                          isPremiumDarkMode ? 'bg-brand-500/20 hover:bg-brand-500/30 text-brand-400' : 'bg-brand-50 hover:bg-brand-100 text-brand-600'
                        }`}
                      >
                        👁️ Ver Archivo
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              onClick={() => setIsMultiUploadOpen(false)}
              className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              Cancelar
            </button>
            <button
              onClick={handleMultiUpload}
              disabled={isSubmitting || !multiUploadSlots.some(s => s.file)}
              className="px-6 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold disabled:opacity-50 transition-all shadow-lg shadow-brand-600/20"
            >
              {isSubmitting ? 'Subiendo...' : 'Subir Archivos'}
            </button>
          </div>
        </div>
      </TaskModal>

      {/* Files History Modal */}
      <TaskModal
        isOpen={filesModalOpen}
        title="Historial de Archivos"
        onClose={() => {
          setFilesModalOpen(false);
          setModalFiles([]);
          closePreview();
        }}
      >
        <div className="space-y-4">
          {modalLoadingFiles ? (
            <div className="flex items-center justify-center p-8">
              <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
            </div>
          ) : (
            <>
              {isPreviewOpen && previewUrl ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between bg-[#121c33] border border-slate-800 rounded-2xl p-3 px-4">
                    <div className="font-bold text-white text-sm truncate mr-3" title={previewName || ''}>
                      {previewName}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button 
                        type="button"
                        onClick={closePreview} 
                        className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition-all cursor-pointer"
                      >
                        Cerrar Vista
                      </button>
                      <a 
                        href={previewUrl} 
                        download={previewName || undefined} 
                        className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer"
                      >
                        Descargar
                      </a>
                    </div>
                  </div>
                  <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-950 shadow-inner">
                    {previewExt === 'pdf' ? (
                      <iframe src={previewUrl} className="w-full h-[65vh] border-0" />
                    ) : (
                      <img src={previewUrl || undefined} alt={previewName || 'Archivo'} className="w-full h-[65vh] object-contain bg-slate-950" />
                    )}
                  </div>
                </div>
              ) : modalFiles.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-sm bg-[#121c33]/40 border border-slate-800 rounded-2xl">
                  No hay archivos registrados en el historial para esta tarea.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {modalFiles.map((f: any) => {
                    const fileName = (f.path || '').split('/').pop();
                    return (
                      <div key={f.id} className="flex items-center justify-between bg-[#121c33] border border-slate-800/90 rounded-2xl p-3.5 hover:border-slate-700 transition-all">
                        <div className="min-w-0 pr-3">
                          <div className="font-bold text-sm text-white select-text truncate" title={f.originalName}>
                            {f.originalName}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {new Date(f.createdAt).toLocaleString('es-PE')}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => openPreview(fileName, f.originalName)}
                            className="px-3.5 py-1.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-xs font-bold cursor-pointer transition-all"
                          >
                            Ver
                          </button>
                          <a
                            href={`/api/tareas/archivo?file=${encodeURIComponent(fileName)}`}
                            download={f.originalName}
                            className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition-all"
                          >
                            Descargar
                          </a>
                          {user?.role !== 'VIEWER' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteHistoryFile(f.id)}
                              className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 hover:text-rose-300 transition-all cursor-pointer"
                              title="Eliminar archivo del historial"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </TaskModal>

      {/* PREMIUM CUSTOM CONFIRMATION MODALS (SWEETALERT2-STYLE) */}

      {/* Task Delete Confirmation Overlay Modal */}
      {confirmDeleteId !== null && (
        <div className="fixed inset-0 z-55 flex items-center justify-center p-4">
          <div 
            onClick={() => setConfirmDeleteId(null)}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity" 
          />
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md p-6.5 shadow-2xl relative z-10 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center text-center">
              <div className="bg-rose-50 text-rose-500 rounded-full p-4 mb-4 shrink-0">
                <AlertTriangle className="w-7 h-7 animate-pulse" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">¿Confirmar Eliminación?</h3>
              <p className="text-slate-500 text-xs sm:text-sm leading-relaxed mt-2">
                ¿Está seguro de que desea eliminar permanentemente esta tarea? Esta acción es definitiva y no podrá revertirse bajo ninguna circunstancia.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-6">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="py-2.5 px-4 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-500 hover:text-slate-800 transition-all cursor-pointer"
              >
                No, Cancelar
              </button>
              <button
                type="button"
                onClick={handleDeleteTask}
                className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold transition-all cursor-pointer shadow-md shadow-rose-600/15"
              >
                Sí, Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Responsible Delete Confirmation Overlay Modal */}
      {confirmDeleteRespId !== null && (
        <div className="fixed inset-0 z-55 flex items-center justify-center p-4">
          <div 
            onClick={() => setConfirmDeleteRespId(null)}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity" 
          />
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md p-6.5 shadow-2xl relative z-10 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center text-center">
              <div className="bg-rose-50 text-rose-500 rounded-full p-4 mb-4 shrink-0">
                <AlertTriangle className="w-7 h-7 animate-pulse" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">¿Eliminar Responsable?</h3>
              <p className="text-slate-500 text-xs sm:text-sm leading-relaxed mt-2">
                ¿Está seguro de que desea eliminar este responsable? Las tareas asignadas a esta persona se conservarán intactas, pero dejarán de figurar asociadas a este registro.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-6">
              <button
                type="button"
                onClick={() => setConfirmDeleteRespId(null)}
                className="py-2.5 px-4 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-500 hover:text-slate-800 transition-all cursor-pointer"
              >
                No, Cancelar
              </button>
              <button
                type="button"
                onClick={handleDeleteResponsible}
                className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold transition-all cursor-pointer shadow-md shadow-rose-600/15"
              >
                Sí, Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
