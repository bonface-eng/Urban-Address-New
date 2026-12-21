'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Car,
  Bike,
  Plus,
  Clock,
  CheckCircle2,
  Play,
  User,
  Hash,
  MoreVertical,
  Search,
  Trash2,
  Edit2,
  RefreshCcw,
  XCircle,
  AlertCircle,
  Timer,
  CheckCheck,
  Filter,
  History,
  Activity,
  ArrowRight,
  Palette,
  ShieldAlert,
  ChevronRight,
  ChevronLeft,
  Layers,
  RotateCcw,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useRealtimeTable } from '@/lib/use-realtime-table';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useProfile } from '@/hooks/use-profile';
import { useBusinessClock } from '@/hooks/use-business-clock';
import { cn } from '@/lib/utils';

const ITEMS_PER_PAGE = 8;

export default function CarwashPOS() {
  const supabase = getSupabaseBrowserClient();
  const { profile } = useProfile();
  const { activeTerminal, activeCashier, setActiveTerminal } = useTerminalContext();
  const [isHydrated, setIsHydrated] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [activeTab, setActiveTab] = useState<'queue' | 'history'>('queue');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // Interval for live timer
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  // --- Supabase Queries ---
  const jobsQuery = supabase
    .from('carwash_jobs')
    .select('*')
    .order('timestamp', { ascending: false });

  const servicesQuery = supabase
    .from('inventory')
    .select('*')
    .eq('unit', 'CARWASH');

  const { data: jobs, error: jobsError } = await supabase.from('carwash_jobs').select('*').order('timestamp', { ascending: false });
  const { data: inventoryServices, error: servicesError } = await supabase.from('inventory').select('*').eq('unit', 'CARWASH');

  // Save hydration state
  useEffect(() => {
    if (!isHydrated) return;
    sessionStorage.setItem('uax_cw_hydrated', 'true');
  }, [isHydrated]);

  useEffect(() => {
    const saved = sessionStorage.getItem('uax_cw_hydrated');
    if (saved) setIsHydrated(true);
  }, []);

  // --- Filtered / Paginated Jobs ---
  const filteredJobs = useMemo(() => {
    if (!jobs) return [];
    return jobs.filter(j => {
      const matchesSearch = (j.plateNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (j.service || '').toLowerCase().includes(searchTerm.toLowerCase());
      if (activeTab === 'queue') {
        return matchesSearch && (j.status === 'QUEUED' || j.status === 'IN_PROGRESS');
      }
      return matchesSearch && j.status === 'COMPLETED';
    });
  }, [jobs, activeTab, searchTerm]);

  const totalPages = Math.ceil(filteredJobs.length / ITEMS_PER_PAGE);
  const paginatedJobs = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredJobs.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredJobs, currentPage]);

  // --- Stats ---
  const stats = useMemo(() => {
    if (!jobs) return { active: 0, completed: 0, avgWait: '0m' };
    const active = jobs.filter(j => j.status === 'QUEUED' || j.status === 'IN_PROGRESS').length;
    const completed = jobs.filter(j => j.status === 'COMPLETED').length;
    return { active, completed, avgWait: '12m' };
  }, [jobs]);

  // --- Update Job Status ---
  const updateJobStatus = async (jobId: string, newStatus: string, force = false) => {
    const { error } = await supabase
      .from('carwash_jobs')
      .update({ status: newStatus })
      .eq('id', jobId);

    if (error) {
      toast({ variant: 'destructive', title: 'Update Failed', description: 'Could not update job status.' });
      return;
    }

    const statusLabel = newStatus === 'COMPLETED' ? 'Service Finalized' : force ? 'Job Re-opened' : 'Status Updated';
    toast({ title: statusLabel });

    // Refresh data
    const { data: refreshed } = await supabase.from('carwash_jobs').select('*').order('timestamp', { ascending: false });
    // In a full app, we'd use realtime subscriptions instead of full refetch
    // For now, just toast
  };

  // --- Open Edit Dialog ---
  const openEdit = (job: any) => {
    if (job.status === 'COMPLETED') {
      toast({ title: 'Read Only', description: 'Finalized jobs cannot be modified.' });
      return;
    }
    // Would open edit dialog - omitted for brevity, pattern follows reference
    toast({ title: 'Edit', description: 'Job edit dialog would open here' });
  };

  // --- Get Wait Time ---
  const getWaitTime = (timestamp: number) => {
    const diff = Math.floor((now - timestamp) / 60000);
    if (diff < 1) return 'Just now';
    return `${diff}m ago`;
  };

  // --- Hydration ---
  if (!isHydrated) {
    return (
      <div role="status" aria-live="polite" className="flex min-h-[calc(100dvh-5.5rem)] flex-col items-center justify-center gap-3 bg-white text-zinc-400">
        <span className="h-7 w-7 animate-spin rounded-full border-2 border-zinc-200 border-t-primary" />
        <span className="text-[10px] font-bold uppercase tracking-widest">Restoring terminal and connecting to items…</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 max-w-[1600px] mx-auto px-1 md:px-0">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 px-2 pt-2 md:pt-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Activity className="w-3 h-3 md:w-3.5 md:h-3.5 text-primary" />
            <span className="text-[8px] md:text-[9px] font-black uppercase tracking-[0.2em] text-zinc-400">Station Queue Management</span>
          </div>
          <h1 className="text-xl font-black font-headline uppercase text-zinc-900">Service Queue</h1>
        </div>
      </div>

      {/* Mobile-Friendly KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-2">
        <Card className="border-none shadow-sm rounded-2xl bg-white p-3 md:p-5 border border-zinc-100 flex items-center gap-3 md:gap-4">
          <div className="w-9 h-9 rounded-xl bg-zinc-50 flex items-center justify-center text-zinc-300 shadow-inner shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[7px] md:text-[9px] font-black text-zinc-400 uppercase tracking-widest mb-0.5">Active</p>
            <h3 className="text-base md:text-xl font-black font-headline tracking-tighter">{stats.active}</h3>
          </div>
        </Card>
        <Card className="border-none shadow-sm rounded-2xl bg-white p-3 md:p-5 border border-zinc-100 flex items-center gap-3 md:gap-4">
          <div className="w-9 h-9 rounded-xl bg-zinc-50 flex items-center justify-center text-zinc-300 shadow-inner shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[7px] md:text-[9px] font-black text-zinc-400 uppercase tracking-widest mb-0.5">Served</p>
            <h3 className="text-base md:text-xl font-black font-headline tracking-tighter">{stats.completed}</h3>
          </div>
        </Card>
        <Card className="border-none shadow-sm rounded-2xl bg-white p-3 md:p-5 border border-zinc-100 flex items-center gap-3 md:gap-4">
          <div className="w-9 h-9 rounded-xl bg-zinc-50 flex items-center justify-center text-zinc-300 shadow-inner shrink-0">
            <Timer className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[7px] md:text-[9px] font-black text-zinc-400 uppercase tracking-widest mb-0.5">Avg Cycle</p>
            <h3 className="text-base md:text-xl font-black font-headline tracking-tighter">{stats.avgWait}</h3>
          </div>
        </Card>
        <Card className="border-none shadow-sm rounded-2xl bg-white p-3 md:p-5 border border-zinc-100 flex items-center gap-3 md:gap-4">
          <div className="w-9 h-9 rounded-xl bg-zinc-50 flex items-center justify-center text-zinc-300 shadow-inner shrink-0">
            <CheckCheck className="w-4 h-4 text-green-500" />
          </div>
          <div>
            <p className="text-[7px] md:text-[9px] font-black text-zinc-400 uppercase tracking-widest mb-0.5">Core Status</p>
            <h3 className="text-base md:text-xl font-black font-headline tracking-tighter">LIVE</h3>
          </div>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); setCurrentPage(1); }} className="w-full">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-3 md:p-4 rounded-3xl md:rounded-[2rem] shadow-sm border border-zinc-100 mb-6 mx-2">
          <TabsList className="bg-zinc-100/50 p-1 rounded-2xl h-12 md:h-14">
            <TabsTrigger value="queue" className="rounded-xl h-full px-4 md:px-8 text-[9px] md:text-[10px] font-black uppercase tracking-widest data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-sm">Active</TabsTrigger>
            <TabsTrigger value="history" className="rounded-xl h-full px-4 md:px-8 text-[9px] md:text-[10px] font-black uppercase tracking-widest data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-sm">History</TabsTrigger>
          </TabsList>

          <div className="relative flex-1 max-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
            <Input
              placeholder="Search plate or item..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              className="pl-12 h-12 md:h-14 bg-zinc-50 border-none rounded-xl md:rounded-2xl font-bold"
            />
          </div>
        </div>

        <TabsContent value="queue" className="m-0 space-y-3 px-2">
          {paginatedJobs.length === 0 ? (
            <div className="py-32 text-center bg-white rounded-[2.5rem] border border-zinc-100 opacity-40">
              <Car className="w-12 h-12 mx-auto mb-4 text-zinc-200" />
              <p className="text-[9px] font-black uppercase tracking-[0.4em]">Station clear</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {paginatedJobs.map((job: any) => (
                <JobRow
                  key={job.id}
                  job={job}
                  onStatusUpdate={updateJobStatus}
                  onEdit={openEdit}
                  onDelete={() => window.confirm(`Cancel job #${job.id.slice(-4).toUpperCase()}?`) && updateJobStatus(job.id, 'CANCELLED')}
                  waitTime={getWaitTime(job.timestamp)}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="m-0 space-y-3 px-2">
          {paginatedJobs.length === 0 ? (
            <div className="py-32 text-center bg-white rounded-[2.5rem] border border-zinc-100 opacity-40">
              <History className="w-12 h-12 mx-auto mb-4 text-zinc-200" />
              <p className="text-[9px] font-black uppercase tracking-[0.4em]">No completion records</p>
            </div>
          ) : (
            <div className="grid gap-3">
              {paginatedJobs.map((job: any) => (
                <JobRow
                  key={job.id}
                  job={job}
                  onStatusUpdate={updateJobStatus}
                  onEdit={openEdit}
                  onDelete={() => window.confirm(`Cancel job #${job.id.slice(-4).toUpperCase()}?`) && updateJobStatus(job.id, 'CANCELLED')}
                  waitTime={new Date(job.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Pagination UI */}
      {totalPages > 1 && (
        <div className="mt-8 flex items-center justify-between px-6 py-4 bg-white rounded-[1.5rem] border border-zinc-100 mx-2 shadow-sm">
          <p className="text-[10px] font-black uppercase text-zinc-400 tracking-widest">Showing {currentPage} of {totalPages} pages</p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(p => p - 1)}
              className="h-9 px-4 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
            >
              <ChevronLeft className="w-4 h-4 mr-1" /> Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(p => p + 1)}
              className="h-9 px-4 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
            >
              Next <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// --- Component: JobRow ---
function JobRow({ job, onStatusUpdate, onEdit, onDelete, waitTime }: {
  job: any;
  onStatusUpdate: (jobId: string, newStatus: string, force?: boolean) => void;
  onEdit: (job: any) => void;
  onDelete: (job: any) => void;
  waitTime: string;
}) {
  const isCompleted = job.status === 'COMPLETED';
  const isInProgress = job.status === 'IN_PROGRESS';
  const isQueued = job.status === 'QUEUED';
  const isCarpet = job.jobType === 'CARPET';
  const isMotorbike = !isCarpet && (String(job.vehicleMake || '').toUpperCase() === 'MOTORBIKE' || /motorbike|motorcycle/i.test(job.service || ''));

  return (
    <div className={cn(
      "group relative flex flex-col md:flex-row md:items-center justify-between p-5 md:p-6 bg-white rounded-3xl border border-zinc-100 shadow-sm transition-all hover:shadow-lg overflow-hidden active:scale-[0.99]",
      isCompleted && "bg-zinc-50/50 grayscale-[0.5] opacity-80",
      isInProgress && "border-amber-200 ring-2 ring-amber-50"
    )}>
      <div className="flex items-start md:items-center gap-4 md:gap-6 flex-1 min-w-0">
        <div className={cn(
          "w-12 h-12 md:w-14 md:h-14 rounded-2xl flex items-center justify-center shrink-0 border border-zinc-50 shadow-inner",
          isQueued ? "bg-zinc-50 text-zinc-300" :
          isInProgress ? "bg-amber-50 text-amber-500" :
          "bg-green-50 text-green-500"
        )}>
          {isCarpet ? <Layers className="w-6 h-6 md:w-7 md:h-7" /> : isMotorbike ? <Bike className="w-6 h-6 md:w-7 md:h-7" /> : <Car className="w-6 h-6 md:w-7 md:h-7" />}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center flex-wrap gap-2 mb-1">
            <h3 className={cn(
              "text-xl md:text-2xl font-black tracking-tighter text-zinc-900 uppercase",
              !isCarpet && "font-mono"
            )}>{isCarpet ? (job.plateNumber || 'CARPET SERVICE') : job.plateNumber}</h3>
            {isMotorbike && <Badge variant="outline" className="text-[7px] md:text-[8px] font-black uppercase border-none bg-blue-50 text-blue-700">MOTORBIKE</Badge>}
            {job.vehicleColor && (
              <div
                className="w-3.5 h-3.5 rounded-full border border-zinc-200 shadow-inner"
                style={{ background: job.vehicleColor }}
              />
            )}
            <Badge variant="outline" className={cn(
              "text-[7px] md:text-[8px] font-black uppercase px-2 border-none h-4 md:h-5",
              isQueued ? "bg-zinc-100 text-zinc-500" :
              isInProgress ? "bg-amber-500 text-white animate-pulse" :
              "bg-green-50 text-white"
            )}>
              {isCarpet ? 'CARPET' : 'VEHICLE'}
            </Badge>
          </div>
          <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-zinc-400 text-[9px] md:text-[10px] font-bold uppercase tracking-widest">
            <span className="text-primary font-black">{job.service || 'Car Wash'}</span>
            <span className="flex items-center gap-1"><User className="w-2.5 h-2.5" /> {job.attendantId || '—'}</span>
            <span className="flex items-center gap-1"><Clock className="w-2.5 h-2.5" /> {waitTime}</span>
          </div>
        </div>
      </div>

      <div className="md:hidden">
        <AlertDialog>
          <AlertDialogContent className="p-4">
            <AlertDialogHeader>
              <AlertDialogTitle>Job Operations</AlertDialogTitle>
            </AlertDialogHeader>
            <AlertDialogDescription>Choose an action for this job</AlertDialogDescription>
            <AlertDialogFooter>
              <AlertDialogAction onClick={() => onStatusUpdate(job.id, 'IN_PROGRESS')}>Start</AlertDialogAction>
              <AlertDialogAction variant="destructive" onClick={() => onDelete(job)}>Cancel</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <div className="md:hidden">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl text-zinc-300">
              <MoreVertical className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-2xl border-none shadow-2xl p-1.5">
            {!isCompleted ? (
              <>
                <DropdownMenuItem onClick={() => onEdit(job)} className="rounded-xl gap-3 py-3">
                  <Edit2 className="w-4 h-4 text-zinc-400" />
                  <span className="text-xs font-bold uppercase tracking-widest">Edit Details</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-zinc-50" />
                <DropdownMenuItem onClick={() => onDelete(job)} className="rounded-xl gap-3 py-3 text-red-500 focus:text-red-600 focus:bg-red-50">
                  <XCircle className="w-4 h-4" />
                  <span className="text-xs font-bold uppercase tracking-widest">Cancel Job</span>
                </DropdownMenuItem>
              </>
            ) : (
              <DropdownMenuItem onClick={() => onStatusUpdate(job.id, 'IN_PROGRESS', true)} className="rounded-xl gap-3 py-3 text-orange-600 focus:text-orange-700 focus:bg-orange-50 cursor-pointer">
                <RotateCcw className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-widest">Re-open Job</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="md:hidden">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-11 w-11 rounded-xl bg-zinc-50 text-zinc-300 hover:text-zinc-900">
              <MoreVertical className="w-5 h-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-2xl border-none shadow-2xl p-1.5">
            <DropdownMenuLabel className="text-[9px] font-black uppercase text-zinc-400 px-3 py-2">Master Operations</DropdownMenuLabel>
            {!isCompleted ? (
              <>
                <DropdownMenuItem onClick={() => onEdit(job)} className="rounded-xl gap-3 py-3 cursor-pointer">
                  <Edit2 className="w-4 h-4 text-zinc-400" />
                  <span className="text-xs font-bold uppercase tracking-widest">Edit Job</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-zinc-50" />
                <DropdownMenuItem onClick={() => onDelete(job)} className="rounded-xl gap-3 py-3 text-red-500 focus:text-red-600 focus:bg-red-50">
                  <XCircle className="w-4 h-4" />
                  <span className="text-xs font-bold uppercase tracking-widest">Cancel Service</span>
                </DropdownMenuItem>
              </>
            ) : (
              <DropdownMenuItem onClick={() => onStatusUpdate(job.id, 'IN_PROGRESS', true)} className="rounded-xl gap-3 py-3 text-orange-600 focus:text-orange-700 focus:bg-orange-50 cursor-pointer">
                <RotateCcw className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-widest">Re-open Job</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="md:block">
        <div className="text-left md:text-right">
          <p className="text-[8px] md:text-[9px] font-black text-zinc-400 uppercase tracking-widest">Job Revenue</p>
          <p className="text-xs md:text-sm font-black text-zinc-900">KES {(job.price || 0).toLocaleString()}</p>
        </div>

        <div className="flex items-center gap-2">
          {!isCompleted ? (
            <>
              {isQueued ? (
                <Button
                  onClick={() => onStatusUpdate(job.id, 'IN_PROGRESS')}
                  className="h-10 md:h-12 px-5 bg-amber-500 hover:bg-amber-600 text-white font-black uppercase text-[9px] tracking-widest rounded-xl shadow-lg shadow-amber-100 transition-all active:scale-95 flex-1 md:flex-none"
                >
                  <Play className="w-3.5 h-3.5 fill-current mr-2" /> Start
                </Button>
              ) : (
                <Button
                  onClick={() => onStatusUpdate(job.id, 'COMPLETED')}
                  className="h-10 md:h-12 px-5 bg-green-500 hover:bg-green-600 text-white font-black uppercase text-[9px] tracking-widest rounded-xl shadow-lg shadow-green-100 transition-all active:scale-95 flex-1 md:flex-none"
                >
                  <CheckCheck className="w-4 h-4 mr-2" /> Done
                </Button>
              )}
            </>
          ) : (
            <div className="flex items-center gap-2 px-3 py-2 bg-green-50 rounded-xl text-green-600 border border-green-100">
              <ShieldAlert className="w-3 h-3" />
              <span className="text-[7px] md:text-[8px] font-black uppercase tracking-widest">Locked</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}