import { createContext, useContext, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQueries } from '@tanstack/react-query';
import { Link, Route, Switch, useLocation, useParams, Router as WouterRouter } from 'wouter';
import ProjectWorkspacePage from '@/pages/ProjectWorkspacePage';
import {
  Activity, ArrowRight, Box, ChevronLeft, Code2,
  FolderGit2, GitBranch, Globe2, LayoutDashboard, LogOut, Menu, MoreHorizontal, Plus, Search,
  Settings2, ShieldCheck, Sparkles, Terminal, Trash2, UserPlus, Users, X, Zap
} from 'lucide-react';
import {
  getGetCurrentUserQueryKey, getGetDashboardSummaryQueryKey, getGetProjectQueryKey,
  getGetWorkspaceQueryKey, getListProjectsQueryKey, getListWorkspaceMembersQueryKey,
  getListProjectsQueryOptions, getListWorkspacesQueryKey,  useAddWorkspaceMember, useCreateProject,
  useCreateWorkspace, useDeleteProject, useDeleteWorkspace, useGetCurrentUser,
  useGetDashboardSummary, useGetProject, useGetWorkspace, useListProjects,
  useListWorkspaceMembers, useListWorkspaces, useLogin, useRegister, useRemoveWorkspaceMember,
  useUpdateProject, useUpdateWorkspace, useUpdateWorkspaceMember,
  type Member, type Project, type User, type Workspace
} from '@workspace/api-client-react';
import { ErrorBoundary } from '@/components/error-boundary';
import NotFound from '@/pages/not-found';

const queryClient = new QueryClient();
const TOKEN_KEY = 'codesync_access_token';


function initials(value: string) {
  return value.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}
function formatDate(value?: string) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
}
function errorMessage(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error) return String((error as { message: string }).message);
  return 'Something went wrong. Try again.';
}

type AuthContextValue = { user?: User; loading: boolean; signOut: () => void };
const AuthContext = createContext<AuthContextValue>({ loading: true, signOut: () => undefined });
function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const current = useGetCurrentUser({
    query: { enabled: Boolean(token), queryKey: getGetCurrentUserQueryKey(), retry: false }
  });
  useEffect(() => {
    const syncToken = () => setToken(localStorage.getItem(TOKEN_KEY));
    window.addEventListener('codesync-auth', syncToken);
    return () => window.removeEventListener('codesync-auth', syncToken);
  }, []);
  useEffect(() => {
    const status = current.error && typeof current.error === 'object' && 'status' in current.error ? Number((current.error as { status: number }).status) : 0;
    if (status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      setToken(null);
    }
  }, [current.error]);
  const signOut = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    void queryClient.clear();
  };
  return <AuthContext.Provider value={{ user: current.data?.data, loading: Boolean(token) && current.isLoading, signOut }}>{children}</AuthContext.Provider>;
}
function useAuth() { return useContext(AuthContext); }

function Avatar({ user, size = 'md' }: { user?: Partial<User>; size?: 'sm' | 'md' | 'lg' }) {
  const initialsText = initials(user?.name || user?.username || 'CS');
  return user?.avatarUrl ? <img data-testid="img-avatar" src={user.avatarUrl} alt={user.name || 'Avatar'} className={`rounded-xl object-cover ${size === 'lg' ? 'h-14 w-14' : size === 'sm' ? 'h-7 w-7' : 'h-9 w-9'}`} /> :
    <div data-testid="img-avatar" className={`grid place-items-center rounded-xl bg-gradient-to-br from-blue-400 to-violet-400 font-bold text-slate-950 ${size === 'lg' ? 'h-14 w-14 text-lg' : size === 'sm' ? 'h-7 w-7 text-[10px]' : 'h-9 w-9 text-xs'}`}>{initialsText}</div>;
}

function Spinner({ className = '' }: { className?: string }) {
  return <div className={`h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`} />;
}
function PageLoader() {
  return <div className="space-y-5 animate-pulse"><div className="h-9 w-64 rounded-lg bg-white/10" /><div className="h-32 rounded-2xl bg-white/[.06]" /><div className="h-64 rounded-2xl bg-white/[.06]" /></div>;
}
function ErrorState({ message = 'Unable to load this view.', onRetry }: { message?: string; onRetry?: () => void }) {
  return <div className="glass rounded-2xl p-8 text-center"><div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl bg-red-400/10 text-red-300"><Activity size={19} /></div><p data-testid="status-error" className="text-sm text-slate-300">{message}</p>{onRetry && <button data-testid="button-retry" onClick={onRetry} className="mt-5 rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-200 hover:bg-white/5">Retry request</button>}</div>;
}
function EmptyState({ icon: Icon, title, copy, action }: { icon: typeof Box; title: string; copy: string; action?: ReactNode }) {
  return <div className="glass rounded-2xl px-6 py-14 text-center"><div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-blue-400/10 text-blue-300"><Icon size={20} /></div><h3 className="font-semibold text-slate-100">{title}</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">{copy}</p>{action && <div className="mt-5">{action}</div>}</div>;
}

function Button({ children, variant = 'primary', className = '', disabled, onClick, type = 'button', testId }: { children: ReactNode; variant?: 'primary' | 'ghost' | 'danger'; className?: string; disabled?: boolean; onClick?: () => void; type?: 'button' | 'submit'; testId?: string }) {
  const styles = variant === 'primary' ? 'bg-blue-400 text-slate-950 shadow-[0_8px_28px_rgba(90,160,255,.22)] hover:bg-blue-300' : variant === 'danger' ? 'border border-red-400/25 bg-red-400/10 text-red-200 hover:bg-red-400/20' : 'border border-white/10 bg-white/[.03] text-slate-200 hover:bg-white/[.08]';
  return <button data-testid={testId} type={type} disabled={disabled} onClick={onClick} className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}>{children}</button>;
}
function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const autoComplete = props.autoComplete ?? (props.type === 'password' ? 'current-password' : props.type === 'email' ? 'email' : undefined);
  return <label className="block space-y-2"><span className="text-[11px] font-bold uppercase tracking-[.16em] text-slate-500">{label}</span><input {...props} autoComplete={autoComplete} className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/60 px-3.5 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-blue-400/70 focus:ring-2 focus:ring-blue-400/10" /></label>;
}
function TextareaField({ label, ...props }: { label: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <label className="block space-y-2"><span className="text-[11px] font-bold uppercase tracking-[.16em] text-slate-500">{label}</span><textarea {...props} className="min-h-24 w-full resize-y rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-blue-400/70 focus:ring-2 focus:ring-blue-400/10" /></label>;
}
function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className="glass animate-in w-full max-w-lg rounded-2xl p-6"><div className="mb-6 flex items-center justify-between"><h2 className="text-lg font-bold text-slate-100">{title}</h2><button data-testid="button-close-dialog" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-white/5 hover:text-slate-200"><X size={17} /></button></div>{children}</div></div>;
}

function Brand() {
  return <Link href="/dashboard" data-testid="link-brand" className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-blue-300 to-violet-400 text-slate-950"><Code2 size={18} strokeWidth={2.5} /></span><span className="font-bold tracking-tight text-slate-100">Code<span className="text-blue-300">Sync</span><sup className="ml-1 font-mono text-[9px] text-violet-300">V2</sup></span></Link>;
}
function Shell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const nav = [{ href: '/dashboard', label: 'Overview', icon: LayoutDashboard }, { href: '/workspaces', label: 'Workspaces', icon: Box }, { href: '/projects', label: 'Projects', icon: FolderGit2 }];
  return <div className="min-h-[100dvh] bg-transparent text-slate-100">
    <aside className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-white/[.08] bg-[hsl(226_33%_9%/.94)] p-5 backdrop-blur-xl transition-transform md:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="flex h-full flex-col"><Brand /><div className="mt-12"><p className="mb-3 px-3 font-mono text-[10px] uppercase tracking-[.2em] text-slate-600">Workspace</p><nav className="space-y-1">{nav.map(({ href, label, icon: Icon }) => <Link key={href} href={href} data-testid={`link-nav-${label.toLowerCase()}`} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${location === href ? 'bg-blue-400/10 font-semibold text-blue-200' : 'text-slate-500 hover:bg-white/[.04] hover:text-slate-200'}`}><Icon size={17} />{label}{location === href && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-300" />}</Link>)}</nav></div><div className="mt-auto"><div className="mb-4 rounded-xl border border-blue-400/10 bg-blue-400/[.05] p-3"><div className="flex items-center gap-2 text-xs font-semibold text-blue-200"><Sparkles size={14} /> Collaboration core</div><p className="mt-2 text-[11px] leading-5 text-slate-500">Real-time editing arrives in the next phase.</p></div><div className="flex items-center gap-3 border-t border-white/[.07] pt-4"><Avatar user={user} size="sm" /><div className="min-w-0 flex-1"><p data-testid="text-sidebar-user" className="truncate text-xs font-semibold text-slate-200">{user?.name}</p><p className="truncate text-[11px] text-slate-600">@{user?.username}</p></div><button data-testid="button-signout" onClick={signOut} title="Sign out" className="text-slate-600 hover:text-red-300"><LogOut size={15} /></button></div></div></div>
    </aside>
    {open && <button data-testid="button-close-menu" onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-slate-950/60 md:hidden" />}
    <div className="md:pl-64"><header className="sticky top-0 z-20 flex h-[70px] items-center justify-between border-b border-white/[.07] bg-[hsl(224_32%_7%/.78)] px-4 backdrop-blur-xl sm:px-8"><button data-testid="button-open-menu" onClick={() => setOpen(true)} className="mr-3 text-slate-400 md:hidden"><Menu size={21} /></button><div className="md:hidden"><Brand /></div><div className="ml-auto flex items-center gap-3"><span className="hidden rounded-full border border-white/10 px-3 py-1.5 font-mono text-[10px] text-slate-500 sm:inline-flex"><span className="mr-2 text-blue-300">●</span> API CONNECTED</span><Avatar user={user} size="sm" /></div></header><main className="mx-auto max-w-[1400px] p-4 sm:p-8">{children}</main></div>
  </div>;
}

function AuthLayout({ children, mode }: { children: ReactNode; mode: 'login' | 'register' }) {
  return <div className="mesh-bg flex min-h-[100dvh] items-center justify-center overflow-hidden p-4"><div className="pointer-events-none absolute left-[-12%] top-[-20%] h-[500px] w-[500px] rounded-full bg-blue-500/10 blur-[120px]" /><div className="pointer-events-none absolute bottom-[-20%] right-[-8%] h-[500px] w-[500px] rounded-full bg-violet-500/10 blur-[120px]" /><div className="relative grid w-full max-w-5xl overflow-hidden rounded-3xl border border-white/10 bg-slate-900/60 shadow-2xl backdrop-blur-xl lg:grid-cols-[.85fr_1.15fr]"><div className="hidden flex-col justify-between bg-gradient-to-br from-blue-500/[.14] via-transparent to-violet-500/[.13] p-10 lg:flex"><Brand /><div><div className="mb-5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.2em] text-blue-300"><span className="h-px w-8 bg-blue-300" /> Engineering workspace</div><h1 className="max-w-sm text-4xl font-extrabold leading-[1.08] tracking-[-.04em] text-slate-100">Ship together.<br /><span className="text-gradient">Stay in flow.</span></h1><p className="mt-5 max-w-sm text-sm leading-7 text-slate-400">A high-trust home for the teams building what is next. Your workspaces, projects, and people — in one precise place.</p></div><div className="flex items-center gap-2 text-xs text-slate-600"><ShieldCheck size={14} className="text-blue-300" /> Secure by design</div></div><div className="p-6 sm:p-12">{children}<p className="mt-8 text-center text-sm text-slate-500">{mode === 'login' ? "New to CodeSync? " : 'Already have an account? '}<Link data-testid={`link-${mode === 'login' ? 'register' : 'login'}`} href={mode === 'login' ? '/register' : '/login'} className="font-semibold text-blue-300 hover:text-blue-200">{mode === 'login' ? 'Create an account' : 'Sign in'}</Link></p></div></div></div>;
}
function LoginPage() {
  const [, setLocation] = useLocation();
  const mutation = useLogin();
  const [message, setMessage] = useState('');
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setMessage(''); const data = new FormData(event.currentTarget); mutation.mutate({ data: { email: String(data.get('email')), password: String(data.get('password')) } }, { onSuccess: (response) => { localStorage.setItem(TOKEN_KEY, response.data.token); window.dispatchEvent(new Event('codesync-auth')); void queryClient.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() }); setLocation('/dashboard'); }, onError: (error) => setMessage(errorMessage(error)) }); };
  return <AuthLayout mode="login"><div className="mb-9"><div className="mb-5 lg:hidden"><Brand /></div><p className="font-mono text-[10px] uppercase tracking-[.2em] text-blue-300">Welcome back</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-100">Sign in to your workspace</h2><p className="mt-2 text-sm text-slate-500">Pick up exactly where you left off.</p></div><form onSubmit={submit} className="space-y-5"><Field label="Work email" name="email" type="email" placeholder="you@company.com" required /><Field label="Password" name="password" type="password" placeholder="Your password" required />{message && <p data-testid="status-login-error" className="rounded-lg border border-red-400/20 bg-red-400/10 px-3 py-2 text-sm text-red-200">{message}</p>}<Button testId="button-submit-login" type="submit" disabled={mutation.isPending} className="mt-2 w-full">{mutation.isPending ? <Spinner /> : <ArrowRight size={16} />} Sign in</Button></form></AuthLayout>;
}
function RegisterPage() {
  const [, setLocation] = useLocation();
  const mutation = useRegister();
  const [message, setMessage] = useState('');
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setMessage(''); const data = new FormData(event.currentTarget); mutation.mutate({ data: { name: String(data.get('name')), username: String(data.get('username')), email: String(data.get('email')), password: String(data.get('password')) } }, { onSuccess: (response) => { localStorage.setItem(TOKEN_KEY, response.data.token); window.dispatchEvent(new Event('codesync-auth')); void queryClient.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() }); setLocation('/dashboard'); }, onError: (error) => setMessage(errorMessage(error)) }); };
  return <AuthLayout mode="register"><div className="mb-7"><div className="mb-5 lg:hidden"><Brand /></div><p className="font-mono text-[10px] uppercase tracking-[.2em] text-violet-300">Start building</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-100">Create your account</h2><p className="mt-2 text-sm text-slate-500">Your team’s next workspace starts here.</p></div><form onSubmit={submit} className="space-y-4"><Field label="Full name" name="name" placeholder="Ada Lovelace" minLength={2} required /><Field label="Username" name="username" placeholder="ada_l" pattern="[a-zA-Z0-9_]+" minLength={3} required /><Field label="Work email" name="email" type="email" placeholder="you@company.com" required /><Field label="Password" name="password" type="password" placeholder="At least 8 characters" minLength={8} required />{message && <p data-testid="status-register-error" className="rounded-lg border border-red-400/20 bg-red-400/10 px-3 py-2 text-sm text-red-200">{message}</p>}<Button testId="button-submit-register" type="submit" disabled={mutation.isPending} className="mt-2 w-full">{mutation.isPending ? <Spinner /> : <Sparkles size={16} />} Create account</Button></form></AuthLayout>;
}

function PageHeader({ eyebrow, title, copy, action }: { eyebrow: string; title: string; copy?: string; action?: ReactNode }) {
  return <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="font-mono text-[10px] font-medium uppercase tracking-[.22em] text-blue-300">{eyebrow}</p><h1 className="mt-2 text-3xl font-extrabold tracking-[-.04em] text-slate-100 sm:text-4xl">{title}</h1>{copy && <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{copy}</p>}</div>{action}</div>;
}
function StatCard({ label, value, icon: Icon, tone }: { label: string; value: number | string; icon: typeof Box; tone: 'blue' | 'violet' | 'cyan' }) {
  const colors = { blue: 'text-blue-300 bg-blue-400/10', violet: 'text-violet-300 bg-violet-400/10', cyan: 'text-cyan-300 bg-cyan-400/10' };
  return <div className="glass rounded-2xl p-5 transition-transform duration-300 hover:-translate-y-1"><div className="flex items-start justify-between"><div><p className="text-xs font-medium text-slate-500">{label}</p><p data-testid={`text-stat-${label.toLowerCase()}`} className="mt-3 text-3xl font-extrabold tracking-tight text-slate-100">{value}</p></div><span className={`grid h-9 w-9 place-items-center rounded-xl ${colors[tone]}`}><Icon size={17} /></span></div><div className="mt-4 h-1 rounded-full bg-white/[.06]"><div className={`h-full w-2/3 rounded-full ${tone === 'blue' ? 'bg-blue-300' : tone === 'violet' ? 'bg-violet-300' : 'bg-cyan-300'}`} /></div></div>;
}
function WorkspaceCard({ workspace }: { workspace: Workspace }) {
  return <Link href={`/workspaces/${workspace.id}`} data-testid={`card-workspace-${workspace.id}`} className="glass group block rounded-2xl p-5 transition-all duration-300 hover:-translate-y-1 hover:border-blue-300/30"><div className="flex items-start justify-between"><span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-blue-400/20 to-violet-400/20 text-blue-200"><Box size={18} /></span><ArrowRight size={16} className="text-slate-600 transition group-hover:translate-x-1 group-hover:text-blue-300" /></div><h3 className="mt-5 font-bold text-slate-100">{workspace.name}</h3><p className="mt-1 line-clamp-2 min-h-10 text-sm leading-5 text-slate-500">{workspace.description || 'A focused space for shipping good work.'}</p><div className="mt-5 flex gap-4 font-mono text-[10px] uppercase tracking-wider text-slate-600"><span><Users size={12} className="mr-1 inline" />{workspace.memberCount} members</span><span><FolderGit2 size={12} className="mr-1 inline" />{workspace.projectCount} projects</span></div></Link>;
}
function ProjectRow({ project }: { project: Project }) {
  return <Link href={`/project/${project.id}`} data-testid={`row-project-${project.id}`} className="group flex items-center gap-4 border-b border-white/[.06] px-5 py-4 transition hover:bg-white/[.03]"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-violet-400/10 text-violet-300"><GitBranch size={16} /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-200 group-hover:text-blue-200">{project.name}</p><p className="mt-1 truncate text-xs text-slate-600">{project.workspaceName} <span className="mx-1 text-slate-700">/</span> {project.description || 'No project brief yet'}</p></div><span className="hidden text-xs text-slate-600 sm:block">{formatDate(project.updatedAt)}</span><ArrowRight size={15} className="text-slate-700 group-hover:text-blue-300" /></Link>;
}

function DashboardPage() {
  const { user } = useAuth(); const summary = useGetDashboardSummary();
  if (summary.isLoading) return <PageLoader />;
  if (summary.isError) return <><PageHeader eyebrow="Overview" title="Your command center" /><ErrorState message={errorMessage(summary.error)} onRetry={() => void summary.refetch()} /></>;
  const data = summary.data?.data;
  if (!data) return null;
  return <div className="animate-in"><PageHeader eyebrow="Overview / {current}" title={`Good to see you, ${user?.name?.split(' ')[0] || user?.username}.`} copy="A clear view of the spaces and projects moving your team forward." action={<span className="font-mono text-[10px] text-slate-600">{new Date().toLocaleDateString('en', { weekday: 'long', month: 'short', day: 'numeric' })}</span>} /><div className="grid gap-4 sm:grid-cols-3"><StatCard label="Workspaces" value={data.workspaceCount} icon={Box} tone="blue" /><StatCard label="Projects" value={data.projectCount} icon={FolderGit2} tone="violet" /><StatCard label="Members" value={data.memberCount} icon={Users} tone="cyan" /></div><div className="mt-7 grid gap-6 xl:grid-cols-[1.1fr_.9fr]"><section><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-slate-200">Recent workspaces</h2><Link data-testid="link-all-workspaces" href="/workspaces" className="text-xs font-semibold text-blue-300 hover:text-blue-200">View all <ArrowRight size={13} className="ml-1 inline" /></Link></div>{data.recentWorkspaces?.length ? <div className="grid gap-4 sm:grid-cols-2">{data.recentWorkspaces.map((workspace) => <WorkspaceCard workspace={workspace} key={workspace.id} />)}</div> : <EmptyState icon={Box} title="No workspaces yet" copy="Create the first shared space for your team." action={<Link href="/workspaces" data-testid="link-create-first-workspace"><Button><Plus size={15} /> Create workspace</Button></Link>} />}</section><section><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-slate-200">Recent projects</h2><Link data-testid="link-all-projects" href="/projects" className="text-xs font-semibold text-blue-300 hover:text-blue-200">View all <ArrowRight size={13} className="ml-1 inline" /></Link></div><div className="glass overflow-hidden rounded-2xl">{data.recentProjects?.length ? data.recentProjects.map((project) => <ProjectRow project={project} key={project.id} />) : <EmptyState icon={FolderGit2} title="No projects yet" copy="Projects will appear here once your team starts shipping." />}</div></section></div></div>;
}

function WorkspaceDialog({ workspace, onClose }: { workspace?: Workspace; onClose: () => void }) {
  const create = useCreateWorkspace(); const update = useUpdateWorkspace(); const [, setLocation] = useLocation();
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = new FormData(event.currentTarget); const payload = { name: String(data.get('name')), description: String(data.get('description') || '') }; if (workspace) update.mutate({ workspaceId: workspace.id, data: payload }, { onSuccess: () => { void queryClient.invalidateQueries({ queryKey: getGetWorkspaceQueryKey(workspace.id) }); void queryClient.invalidateQueries({ queryKey: getListWorkspacesQueryKey() }); onClose(); } }); else create.mutate({ data: payload }, { onSuccess: (response) => { void queryClient.invalidateQueries({ queryKey: getListWorkspacesQueryKey() }); onClose(); setLocation(`/workspaces/${response.data.id}`); } }); };
  return <Dialog title={workspace ? 'Edit workspace' : 'Create a workspace'} onClose={onClose}><form onSubmit={submit} className="space-y-5"><Field label="Workspace name" name="name" defaultValue={workspace?.name} placeholder="e.g. Platform engineering" minLength={2} required /><TextareaField label="Description" name="description" defaultValue={workspace?.description || ''} placeholder="What is this space for?" maxLength={500} /><Button type="submit" disabled={create.isPending || update.isPending} className="w-full">{(create.isPending || update.isPending) && <Spinner />}{workspace ? 'Save changes' : 'Create workspace'}</Button></form></Dialog>;
}
function WorkspacesPage() {
  const query = useListWorkspaces(); const [dialog, setDialog] = useState<'create' | Workspace | null>(null);
  return <div className="animate-in"><PageHeader eyebrow="Workspace directory" title="Workspaces" copy="Shared context for focused teams, projects, and decisions." action={<Button testId="button-create-workspace" onClick={() => setDialog('create')}><Plus size={16} /> New workspace</Button>} />{query.isLoading ? <PageLoader /> : query.isError ? <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} /> : query.data?.data.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{query.data.data.map((workspace) => <WorkspaceCard workspace={workspace} key={workspace.id} />)}</div> : <EmptyState icon={Box} title="Your directory is empty" copy="Start with a workspace that gives your next project a home." action={<Button onClick={() => setDialog('create')}><Plus size={15} /> Create workspace</Button>} />}{dialog && <WorkspaceDialog workspace={dialog === 'create' ? undefined : dialog} onClose={() => setDialog(null)} />}</div>;
}

function MemberRow({ member, workspaceId, canManage }: { member: Member; workspaceId: string; canManage: boolean }) {
  const update = useUpdateWorkspaceMember(); const remove = useRemoveWorkspaceMember();
  const doRemove = () => { if (window.confirm(`Remove ${member.user.name} from this workspace?`)) remove.mutate({ workspaceId, userId: member.userId }, { onSuccess: () => void queryClient.invalidateQueries({ queryKey: getListWorkspaceMembersQueryKey(workspaceId) }) }); };
  return <div data-testid={`row-member-${member.userId}`} className="flex items-center gap-3 border-b border-white/[.06] px-5 py-4 last:border-b-0"><Avatar user={member.user} size="sm" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-200">{member.user.name}</p><p className="truncate text-xs text-slate-600">@{member.user.username} · joined {formatDate(member.joinedAt)}</p></div><span className={`hidden rounded-full px-2.5 py-1 font-mono text-[9px] font-medium tracking-wider sm:inline ${member.role === 'OWNER' ? 'bg-blue-400/10 text-blue-300' : member.role === 'ADMIN' ? 'bg-violet-400/10 text-violet-300' : 'bg-white/[.06] text-slate-500'}`}>{member.role}</span>{canManage && member.role !== 'OWNER' && <div className="flex items-center gap-1"><select data-testid={`select-role-${member.userId}`} value={member.role} disabled={update.isPending} onChange={(event) => update.mutate({ workspaceId, userId: member.userId, data: { role: event.target.value as 'ADMIN' | 'MEMBER' } }, { onSuccess: () => void queryClient.invalidateQueries({ queryKey: getListWorkspaceMembersQueryKey(workspaceId) }) })} className="h-8 rounded-lg border border-white/10 bg-slate-950 px-2 text-xs text-slate-400 outline-none"><option value="MEMBER">Member</option><option value="ADMIN">Admin</option></select><button data-testid={`button-remove-member-${member.userId}`} onClick={doRemove} className="rounded-lg p-2 text-slate-600 hover:bg-red-400/10 hover:text-red-300"><Trash2 size={14} /></button></div>}</div>;
}
function MemberDialog({ workspaceId, onClose }: { workspaceId: string; onClose: () => void }) {
  const add = useAddWorkspaceMember(); const [message, setMessage] = useState('');
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setMessage(''); const data = new FormData(event.currentTarget); add.mutate({ workspaceId, data: { email: String(data.get('email')) } }, { onSuccess: () => { void queryClient.invalidateQueries({ queryKey: getListWorkspaceMembersQueryKey(workspaceId) }); onClose(); }, onError: (error) => setMessage(errorMessage(error)) }); };
  return <Dialog title="Add a workspace member" onClose={onClose}><form onSubmit={submit} className="space-y-5"><p className="text-sm leading-6 text-slate-500">Invite an existing CodeSync user by email. They’ll have access as a member.</p><Field label="Member email" name="email" type="email" placeholder="teammate@company.com" required />{message && <p data-testid="status-member-error" className="rounded-lg border border-red-400/20 bg-red-400/10 px-3 py-2 text-sm text-red-200">{message}</p>}<Button type="submit" disabled={add.isPending} className="w-full">{add.isPending && <Spinner />} Add member</Button></form></Dialog>;
}
function ProjectDialog({ workspaceId, onClose }: { workspaceId?: string; onClose: () => void }) {
  const workspaces = useListWorkspaces(); const create = useCreateProject();
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = new FormData(event.currentTarget); const id = workspaceId || String(data.get('workspaceId')); create.mutate({ workspaceId: id, data: { name: String(data.get('name')), description: String(data.get('description') || '') } }, { onSuccess: () => { void queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey(id) }); void queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() }); onClose(); } }); };
  return <Dialog title="Create a project" onClose={onClose}><form onSubmit={submit} className="space-y-5"><Field label="Project name" name="name" placeholder="e.g. Edge runtime" minLength={2} required />{!workspaceId && <label className="block space-y-2"><span className="text-[11px] font-bold uppercase tracking-[.16em] text-slate-500">Workspace</span><select data-testid="select-project-workspace" name="workspaceId" required className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 text-sm text-slate-100 outline-none">{workspaces.data?.data.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}</select></label>}<TextareaField label="Description" name="description" placeholder="A short technical brief for the team." maxLength={1000} /><Button type="submit" disabled={create.isPending || workspaces.isLoading} className="w-full">{create.isPending && <Spinner />} Create project</Button></form></Dialog>;
}

function WorkspaceDetailPage() {
  const { id = '' } = useParams<{ id: string }>(); const workspace = useGetWorkspace(id); const members = useListWorkspaceMembers(id); const projects = useListProjects(id);
  const { user } = useAuth(); const update = useUpdateWorkspace(); const remove = useDeleteWorkspace(); const [, setLocation] = useLocation(); const [dialog, setDialog] = useState<'edit' | 'member' | 'project' | null>(null);
  if (workspace.isLoading) return <PageLoader />; if (workspace.isError || !workspace.data?.data) return <ErrorState message={errorMessage(workspace.error)} onRetry={() => void workspace.refetch()} />;
  const current = workspace.data.data; const isOwner = current.ownerId === user?.id; const canManage = isOwner || members.data?.data.some((member) => member.userId === user?.id && member.role === 'ADMIN') || false;
  const deleteWorkspace = () => { if (window.confirm(`Delete ${current.name}? This cannot be undone.`)) remove.mutate({ workspaceId: id }, { onSuccess: () => { void queryClient.invalidateQueries({ queryKey: getListWorkspacesQueryKey() }); setLocation('/workspaces'); } }); };
  return <div className="animate-in"><Link href="/workspaces" data-testid="link-back-workspaces" className="mb-6 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-300"><ChevronLeft size={14} /> All workspaces</Link><div className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end"><div><div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-blue-400/20 to-violet-400/20 text-blue-200"><Box size={22} /></span><div><p className="font-mono text-[10px] uppercase tracking-[.2em] text-blue-300">Workspace</p><h1 data-testid="text-workspace-name" className="mt-1 text-3xl font-extrabold tracking-tight text-slate-100">{current.name}</h1></div></div><p className="mt-4 max-w-xl text-sm leading-6 text-slate-500">{current.description || 'No workspace description yet.'}</p></div>{canManage && <div className="flex gap-2"><Button variant="ghost" testId="button-edit-workspace" onClick={() => setDialog('edit')}><Settings2 size={15} /> Edit</Button>{isOwner && <Button variant="danger" testId="button-delete-workspace" onClick={deleteWorkspace}><Trash2 size={15} /> Delete</Button>}</div>}</div><div className="grid gap-6 xl:grid-cols-[1.15fr_.85fr]"><section><div className="mb-3 flex items-center justify-between"><div><h2 className="font-semibold text-slate-200">Projects</h2><p className="mt-1 text-xs text-slate-600">{current.projectCount} projects in this workspace</p></div>{canManage && <Button testId="button-create-project-workspace" onClick={() => setDialog('project')}><Plus size={15} /> New project</Button>}</div><div className="glass overflow-hidden rounded-2xl">{projects.isLoading ? <div className="space-y-3 p-5"><div className="h-10 animate-pulse rounded bg-white/[.06]" /><div className="h-10 animate-pulse rounded bg-white/[.06]" /></div> : projects.data?.data.length ? projects.data.data.map((project) => <ProjectRow project={project} key={project.id} />) : <EmptyState icon={FolderGit2} title="No projects here" copy="Create a project to give this workspace a concrete next step." />}</div></section><section><div className="mb-3 flex items-center justify-between"><div><h2 className="font-semibold text-slate-200">Members</h2><p className="mt-1 text-xs text-slate-600">{current.memberCount} people with access</p></div>{canManage && <Button variant="ghost" testId="button-add-member" onClick={() => setDialog('member')}><UserPlus size={15} /> Add member</Button>}</div><div className="glass overflow-hidden rounded-2xl">{members.isLoading ? <div className="h-36 animate-pulse bg-white/[.04]" /> : members.data?.data.length ? members.data.data.map((member) => <MemberRow key={member.id} member={member} workspaceId={id} canManage={canManage} />) : <EmptyState icon={Users} title="No members yet" copy="Invite trusted teammates to collaborate." />}</div></section></div>{dialog === 'edit' && <WorkspaceDialog workspace={current} onClose={() => setDialog(null)} />}{dialog === 'member' && <MemberDialog workspaceId={id} onClose={() => setDialog(null)} />}{dialog === 'project' && <ProjectDialog workspaceId={id} onClose={() => setDialog(null)} />}</div>;
}

function ProjectsPage() {
  const workspaces = useListWorkspaces(); const [search, setSearch] = useState(''); const [dialog, setDialog] = useState(false);
  const projectQueries = useQueries({ queries: (workspaces.data?.data || []).map((workspace) => getListProjectsQueryOptions(workspace.id)) });
  const projects = useMemo(() => projectQueries.flatMap((query) => query.data?.data || []).filter((project, index, array) => array.findIndex((item) => item.id === project.id) === index).filter((project) => `${project.name} ${project.description || ''} ${project.workspaceName}`.toLowerCase().includes(search.toLowerCase())), [projectQueries, search]);
  return <div className="animate-in"><PageHeader eyebrow="Project index" title="Projects" copy="Every codebase across your workspaces, searchable in one view." action={<Button testId="button-create-project" onClick={() => setDialog(true)}><Plus size={16} /> New project</Button>} /><div className="mb-5 flex max-w-md items-center gap-3 rounded-xl border border-white/10 bg-slate-950/40 px-3.5 py-2.5"><Search size={16} className="text-slate-600" /><input data-testid="input-project-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search projects..." className="w-full bg-transparent text-sm text-slate-200 outline-none placeholder:text-slate-600" /></div>{workspaces.isLoading ? <PageLoader /> : projects.length ? <div className="glass overflow-hidden rounded-2xl">{projects.map((project) => <ProjectRow project={project} key={project.id} />)}</div> : <EmptyState icon={FolderGit2} title={search ? 'No matching projects' : 'No projects across your workspaces'} copy={search ? 'Try another project, workspace, or description.' : 'Create your first project and make the idea concrete.'} action={!search && <Button onClick={() => setDialog(true)}><Plus size={15} /> Create project</Button>} />}{dialog && <ProjectDialog onClose={() => setDialog(false)} />}</div>;
}

function CodeEditorMock({ project }: { project: Project }) {
  const lines = ['import { createServer } from "node:http";', '', 'const port = process.env.PORT ?? 4400;', '', 'const server = createServer((request, response) => {', '  response.setHeader("content-type", "application/json");', '  response.end(JSON.stringify({', `    project: "${project.name}",`, '    status: "ready",', '  }));', '});', '', 'server.listen(port, () => {', '  console.log(`CodeSync listening on ${port}`);', '});'];
  return <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0a0d14] shadow-2xl"><div className="flex items-center justify-between border-b border-white/[.07] bg-white/[.025] px-4 py-3"><div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-red-300/70" /><span className="h-2.5 w-2.5 rounded-full bg-amber-300/70" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-300/70" /><span className="ml-3 font-mono text-[10px] text-slate-500">server.ts</span></div><span className="font-mono text-[10px] text-slate-600">READ ONLY PREVIEW</span></div><div className="flex min-h-[390px] font-mono text-xs leading-6"><div className="w-12 shrink-0 select-none border-r border-white/[.05] px-3 py-4 text-right text-slate-700">{lines.map((_, index) => <div key={index}>{String(index + 1).padStart(2, '0')}</div>)}</div><pre className="overflow-auto px-5 py-4 text-slate-400"><code>{lines.map((line, index) => <div key={index} className={index === 7 || index === 8 ? 'text-blue-200' : ''}>{line || ' '}</div>)}</code></pre></div><div className="flex items-center justify-between border-t border-white/[.07] bg-white/[.025] px-4 py-2 font-mono text-[10px] text-slate-600"><span className="flex items-center gap-2 text-emerald-300/70"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> Foundation ready</span><span>UTF-8 · TypeScript</span></div></div>;
}
function ProjectPage() {
  const { id = '' } = useParams<{ id: string }>(); const query = useGetProject(id); const { user } = useAuth(); const [editing, setEditing] = useState(false); const update = useUpdateProject(); const remove = useDeleteProject(); const [, setLocation] = useLocation();
  if (query.isLoading) return <PageLoader />; if (query.isError || !query.data?.data) return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />; const project = query.data.data;
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = new FormData(event.currentTarget); update.mutate({ projectId: id, data: { name: String(data.get('name')), description: String(data.get('description') || '') } }, { onSuccess: (response) => { queryClient.setQueryData(getGetProjectQueryKey(id), response); setEditing(false); } }); };
  const deleteProject = () => { if (window.confirm(`Delete ${project.name}?`)) remove.mutate({ projectId: id }, { onSuccess: () => { void queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() }); setLocation('/projects'); } }); };
  return <div className="animate-in"><Link href={`/workspaces/${project.workspaceId}`} data-testid="link-back-project-workspace" className="mb-6 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-300"><ChevronLeft size={14} /> {project.workspaceName}</Link><div className="mb-7 flex flex-col justify-between gap-5 lg:flex-row lg:items-end"><div><div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-400/10 text-violet-300"><GitBranch size={22} /></span><div><p className="font-mono text-[10px] uppercase tracking-[.2em] text-violet-300">Project surface</p><h1 data-testid="text-project-name" className="mt-1 text-3xl font-extrabold tracking-tight text-slate-100">{project.name}</h1></div></div><p className="mt-4 max-w-2xl text-sm leading-6 text-slate-500">{project.description || 'A collaborative codebase ready for its first commit.'}</p></div><div className="flex gap-2"><Button variant="ghost" testId="button-edit-project" onClick={() => setEditing(true)}><Settings2 size={15} /> Edit details</Button><Button variant="danger" testId="button-delete-project" onClick={deleteProject}><Trash2 size={15} /> Delete</Button></div></div><div className="mb-5 flex flex-wrap items-center gap-3"><span className="flex items-center gap-2 rounded-full border border-emerald-300/15 bg-emerald-300/[.06] px-3 py-1.5 font-mono text-[10px] text-emerald-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> FOUNDATION ONLINE</span><span className="rounded-full border border-white/10 px-3 py-1.5 font-mono text-[10px] text-slate-500">MAIN</span><span className="ml-auto flex items-center gap-2 text-xs text-slate-600"><Avatar user={user} size="sm" /> You have access</span></div><div className="grid gap-6 xl:grid-cols-[1fr_290px]"><div><CodeEditorMock project={project} /><div className="mt-4 flex items-center gap-3 rounded-xl border border-blue-400/10 bg-blue-400/[.05] px-4 py-3 text-xs text-slate-500"><Zap size={15} className="text-blue-300" /><span>This is a polished project foundation. Real-time editing, presence, and live cursors are intentionally reserved for the next phase.</span></div></div><aside className="space-y-4"><div className="glass rounded-2xl p-5"><p className="font-mono text-[10px] uppercase tracking-[.18em] text-slate-600">Project metadata</p><dl className="mt-5 space-y-4 text-sm"><div><dt className="text-xs text-slate-600">Workspace</dt><dd className="mt-1 font-semibold text-slate-200">{project.workspaceName}</dd></div><div><dt className="text-xs text-slate-600">Created by</dt><dd className="mt-1 font-semibold text-slate-200">{project.creatorName}</dd></div><div><dt className="text-xs text-slate-600">Last updated</dt><dd className="mt-1 font-semibold text-slate-200">{formatDate(project.updatedAt)}</dd></div></dl></div><div className="glass rounded-2xl p-5"><p className="font-mono text-[10px] uppercase tracking-[.18em] text-slate-600">Coming next</p><div className="mt-4 space-y-3 text-xs text-slate-500"><p className="flex gap-2"><Terminal size={14} className="shrink-0 text-violet-300" /> Real-time editor sessions</p><p className="flex gap-2"><Users size={14} className="shrink-0 text-violet-300" /> Live collaborator presence</p><p className="flex gap-2"><Globe2 size={14} className="shrink-0 text-violet-300" /> Preview environments</p></div></div></aside></div>{editing && <Dialog title="Edit project details" onClose={() => setEditing(false)}><form onSubmit={submit} className="space-y-5"><Field label="Project name" name="name" defaultValue={project.name} minLength={2} required /><TextareaField label="Description" name="description" defaultValue={project.description || ''} maxLength={1000} /><Button type="submit" disabled={update.isPending} className="w-full">{update.isPending && <Spinner />} Save changes</Button></form></Dialog>}</div>;
}

function Protected({
  children,
  fullScreen = false,
}: {
  children: ReactNode;
  fullScreen?: boolean;
}) {
  const { user, loading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!loading && !user) {
      setLocation('/login');
    }
  }, [loading, user, setLocation]);

  if (loading || !user) {
    return (
      <div className="grid min-h-[100dvh] place-items-center bg-[hsl(var(--background))]">
        <Spinner className="h-6 w-6 text-blue-300" />
      </div>
    );
  }

  if (fullScreen) {
    return <>{children}</>;
  }

  return <Shell>{children}</Shell>;
}
function Router() {
  const { user, loading } = useAuth();
  return <ErrorBoundary resetKey={location.pathname}><Switch><Route path="/login">{user ? <RedirectToDashboard /> : <LoginPage />}</Route><Route path="/register">{user ? <RedirectToDashboard /> : <RegisterPage />}</Route><Route path="/dashboard"><Protected><DashboardPage /></Protected></Route><Route path="/workspaces"><Protected><WorkspacesPage /></Protected></Route><Route path="/workspaces/:id"><Protected><WorkspaceDetailPage /></Protected></Route><Route path="/projects"><Protected><ProjectsPage /></Protected></Route><Route path="/project/:id">
  <Protected>
    <ProjectWorkspacePage />
  </Protected>
</Route><Route path="/"><RedirectToDashboard /></Route><Route component={NotFound} /></Switch></ErrorBoundary>;
}
function RedirectToDashboard() { const [, setLocation] = useLocation(); const { user, loading } = useAuth(); useEffect(() => { if (!loading) setLocation(user ? '/dashboard' : '/login'); }, [loading, user, setLocation]); return <div className="grid min-h-[100dvh] place-items-center"><Spinner className="text-blue-300" /></div>; }
function App() {
  return <QueryClientProvider client={queryClient}><AuthProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter></AuthProvider></QueryClientProvider>;
}
export default App;