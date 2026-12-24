import React, { useEffect, useMemo, useState } from 'react';
import {
  Crown,
  Download,
  Gift,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import {
  buildWhatsappLink,
  fetchAdminDashboard,
  updateUserPlanAsAdmin,
  type AdminDashboardData,
  type AdminPeriod,
  type AdminUserRow,
} from '../services/adminService';
import { formatWhatsappInput } from '../services/userProfile';

interface AdminDashboardModalProps {
  onClose: () => void;
}

const PERIOD_OPTIONS: Array<{ id: AdminPeriod; label: string }> = [
  { id: '7d', label: 'Semana' },
  { id: '30d', label: 'Mês' },
  { id: '90d', label: '3 Meses' },
  { id: '180d', label: '6 Meses' },
  { id: '365d', label: '1 Ano' },
  { id: 'all', label: 'Todos' },
];

const MESSAGE_TEMPLATES: Array<{ id: string; label: string; text: string }> = [
  {
    id: 'voucher',
    label: 'Voucher / Cupom',
    text: 'Olá {nome}! Aqui é da equipe do Decifra Da Vinci. Separamos um voucher especial para você desbloquear análises ilimitadas no app. Posso ativar para você agora?',
  },
  {
    id: 'welcome',
    label: 'Boas-vindas',
    text: 'Olá {nome}! Que alegria ter você no Decifra Da Vinci. O que você achou das primeiras análises? Qualquer dúvida, estou por aqui!',
  },
  {
    id: 'reengage',
    label: 'Reengajamento',
    text: 'Olá {nome}! Faz um tempinho que você não decifra uma obra nova no Decifra Da Vinci. Adicionamos novos pensadores e melhorias — passa lá para conferir!',
  },
];

function formatDateBr(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({ onClose }) => {
  const [period, setPeriod] = useState<AdminPeriod>('30d');
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'premium' | 'free' | 'with_phone' | 'no_phone'>('all');
  const [selectedTemplateId, setSelectedTemplateId] = useState('voucher');
  const [customMessage, setCustomMessage] = useState(MESSAGE_TEMPLATES[0].text);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  const loadData = async (targetPeriod: AdminPeriod) => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchAdminDashboard(targetPeriod);
      setData(result);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível carregar o Painel do Gestor.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(period);
  }, [period]);

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const term = searchTerm.trim().toLowerCase();
    return data.users.filter((u) => {
      if (filterMode === 'premium' && u.plan !== 'premium') return false;
      if (filterMode === 'free' && u.plan !== 'free') return false;
      if (filterMode === 'with_phone' && u.whatsapp.length < 10) return false;
      if (filterMode === 'no_phone' && u.whatsapp.length >= 10) return false;

      if (!term) return true;
      return (
        u.displayName.toLowerCase().includes(term) ||
        u.email.toLowerCase().includes(term) ||
        u.whatsapp.includes(term.replace(/\D/g, '') || term) ||
        u.lastSearchQuery.toLowerCase().includes(term)
      );
    });
  }, [data, searchTerm, filterMode]);

  const handleToggleVoucher = async (user: AdminUserRow) => {
    const nextPlan: 'free' | 'premium' = user.plan === 'premium' ? 'free' : 'premium';
    const confirmMsg =
      nextPlan === 'premium'
        ? `Liberar plano Premium (voucher/cortesia) para ${user.displayName}?`
        : `Remover plano Premium de ${user.displayName} e retornar para Free?`;
    if (!window.confirm(confirmMsg)) return;

    setUpdatingUid(user.uid);
    try {
      await updateUserPlanAsAdmin(
        user.uid,
        nextPlan,
        nextPlan === 'premium' ? 'Voucher liberado pelo gestor via Painel Admin' : undefined
      );
      await loadData(period);
    } catch (err: any) {
      alert(err?.message || 'Erro ao atualizar plano do usuário.');
    } finally {
      setUpdatingUid(null);
    }
  };

  const handleExportCsv = () => {
    if (!filteredUsers.length) return;
    const headers = [
      'Nome',
      'Email',
      'WhatsApp',
      'OptIn_WhatsApp',
      'Plano',
      'Pesquisas_Periodo',
      'Pesquisas_Total',
      'Ultima_Busca',
      'Cadastro',
      'Ultimo_Acesso',
    ];
    const rows = filteredUsers.map((u) => [
      u.displayName,
      u.email,
      u.whatsapp,
      u.whatsappOptIn ? 'Sim' : 'Nao',
      u.plan,
      String(u.searchesInPeriod),
      String(u.totalSearches),
      u.lastSearchQuery,
      formatDateBr(u.createdAt),
      formatDateBr(u.lastActiveAt),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `decifra-usuarios-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-[2200] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[94vh] rounded-2xl bg-[#181511] border border-[#C1A477]/40 text-[#E5D6BA] flex flex-col shadow-2xl overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#29221B] border-b border-[#C1A477]/25">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck size={22} className="text-[#C1A477] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl serif font-bold text-[#E5D6BA] truncate">
                Painel do Gestor — Decifra
              </h2>
              <p className="text-[11px] text-[#AA9980] truncate">
                Usuários, pesquisas, vouchers e contato direto via WhatsApp
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadData(period)}
              disabled={loading}
              className="p-2 rounded-xl border border-[#C1A477]/30 hover:border-[#C1A477] text-[#E5D6BA] disabled:opacity-50"
              title="Atualizar dados"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!filteredUsers.length}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C1A477]/35 hover:border-[#C1A477] text-xs font-medium text-[#E5D6BA] disabled:opacity-40"
            >
              <Download size={14} />
              <span>Exportar CSV</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-[#642D2D] hover:bg-[#7A3737] text-[#E5D6BA]"
              aria-label="Fechar painel do gestor"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Corpo rolável */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Seletor de Período */}
          <div className="flex flex-wrap items-center gap-1.5">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  period === opt.id
                    ? 'bg-[#C1A477] text-[#181511]'
                    : 'bg-[#29221B] text-[#AA9980] border border-[#C1A477]/20 hover:text-[#E5D6BA]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="rounded-xl bg-[#642D2D] border border-[#C1A477]/40 p-3 text-sm text-[#E5D6BA]">
              {error}
            </div>
          )}

          {loading && !data ? (
            <div className="py-16 text-center text-sm text-[#AA9980]">
              Carregando métricas e base de usuários...
            </div>
          ) : data ? (
            <>
              {/* KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                <KpiCard label="Total Usuários" value={data.summary.totalUsers} sub={`+${data.summary.newUsersInPeriod} no período`} />
                <KpiCard label="Ativos (Período)" value={data.summary.activeUsersInPeriod} sub="acessaram ou buscaram" />
                <KpiCard label="Pesquisas (Período)" value={data.summary.searchesInPeriod} sub={`Total geral: ${data.summary.totalSearchesAllTime}`} />
                <KpiCard label="Premium" value={data.summary.premiumUsers} sub={`Free: ${data.summary.freeUsers}`} highlight />
                <KpiCard label="Com WhatsApp" value={data.summary.usersWithWhatsapp} sub={`de ${data.summary.totalUsers} usuários`} />
                <KpiCard label="Perfil Completo" value={data.summary.completeProfiles} sub="Foto + Nome + Whats" />
              </div>

              {/* Categorias + Top Obras */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#29221B] border border-[#C1A477]/25 p-4 space-y-2.5">
                  <p className="text-xs uppercase tracking-wider text-[#C1A477] font-semibold">
                    Pesquisas por Categoria (Período)
                  </p>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {[
                      { label: 'Filmes', val: data.categoryCounts.filme },
                      { label: 'Séries', val: data.categoryCounts.serie },
                      { label: 'Livros', val: data.categoryCounts.livro },
                      { label: 'Músicas', val: data.categoryCounts.musica },
                    ].map((c) => (
                      <div key={c.label} className="rounded-xl bg-[#181511] p-2.5 border border-[#C1A477]/15">
                        <p className="text-lg font-bold text-[#E5D6BA]">{c.val}</p>
                        <p className="text-[11px] text-[#AA9980]">{c.label}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#29221B] border border-[#C1A477]/25 p-4 space-y-2">
                  <p className="text-xs uppercase tracking-wider text-[#C1A477] font-semibold">
                    Obras Mais Pesquisadas (Período)
                  </p>
                  {data.topQueries.length === 0 ? (
                    <p className="text-xs text-[#AA9980]">Nenhuma pesquisa registrada neste período ainda.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {data.topQueries.slice(0, 8).map((q) => (
                        <span
                          key={`${q.query}-${q.type}`}
                          className="text-xs px-2.5 py-1 rounded-full bg-[#181511] border border-[#C1A477]/25 text-[#E5D6BA]"
                        >
                          {q.query} <strong className="text-[#C1A477]">({q.count})</strong>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Template de Mensagem WhatsApp */}
              <div className="rounded-2xl bg-[#29221B] border border-[#C1A477]/25 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs uppercase tracking-wider text-[#C1A477] font-semibold flex items-center gap-1.5">
                    <MessageCircle size={14} /> Mensagem Padrão para WhatsApp (use {'{nome}'})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {MESSAGE_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setSelectedTemplateId(tpl.id);
                          setCustomMessage(tpl.text);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium ${
                          selectedTemplateId === tpl.id
                            ? 'bg-[#C1A477] text-[#181511]'
                            : 'bg-[#181511] text-[#AA9980] border border-[#C1A477]/20'
                        }`}
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  className="w-full rounded-xl bg-[#181511] border border-[#C1A477]/25 px-3 py-2 text-xs text-[#E5D6BA] outline-none focus:border-[#C1A477]"
                />
              </div>

              {/* Busca e Filtros de Usuários */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#AA9980]" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Buscar por nome, e-mail, WhatsApp ou última obra..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#29221B] border border-[#C1A477]/30 text-sm text-[#E5D6BA] placeholder:text-[#AA9980]/60 outline-none focus:border-[#C1A477]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'all', label: `Todos (${data.users.length})` },
                      { id: 'premium', label: 'Premium' },
                      { id: 'free', label: 'Free' },
                      { id: 'with_phone', label: 'Com WhatsApp' },
                      { id: 'no_phone', label: 'Sem WhatsApp' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFilterMode(f.id as any)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-medium ${
                          filterMode === f.id
                            ? 'bg-[#642D2D] text-[#E5D6BA] border border-[#C1A477]/50'
                            : 'bg-[#29221B] text-[#AA9980] border border-[#C1A477]/20'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Lista de Usuários (Cards responsivos) */}
                <div className="space-y-2">
                  <p className="text-xs text-[#AA9980] flex items-center gap-1.5">
                    <Users size={13} /> Exibindo {filteredUsers.length} usuário(s)
                  </p>

                  {filteredUsers.length === 0 ? (
                    <div className="rounded-xl bg-[#29221B] p-6 text-center text-xs text-[#AA9980]">
                      Nenhum usuário encontrado com os filtros atuais.
                    </div>
                  ) : (
                    filteredUsers.map((u) => {
                      const firstName = u.firstName || u.displayName.split(' ')[0] || 'amigo(a)';
                      const msgText = customMessage.replace(/\{nome\}/gi, firstName);
                      const hasPhone = u.whatsapp.length >= 10;

                      return (
                        <div
                          key={u.uid}
                          className="rounded-2xl bg-[#29221B] border border-[#C1A477]/25 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-12 h-12 rounded-full border border-[#C1A477]/50 bg-[#181511] overflow-hidden shrink-0 flex items-center justify-center">
                              {u.photoURL ? (
                                <img src={u.photoURL} alt={u.displayName} className="w-full h-full object-cover" />
                              ) : (
                                <UserIcon size={20} className="text-[#AA9980]" />
                              )}
                            </div>
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-sm text-[#E5D6BA] truncate">
                                  {u.displayName}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    u.plan === 'premium'
                                      ? 'bg-[#C1A477] text-[#181511]'
                                      : 'bg-[#181511] text-[#AA9980] border border-[#C1A477]/20'
                                  }`}
                                >
                                  {u.plan === 'premium' ? 'PREMIUM' : 'FREE'}
                                </span>
                                {u.paymentProvider === 'admin_voucher' && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-900/60 text-emerald-200 border border-emerald-500/30">
                                    VOUCHER
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#AA9980] truncate">{u.email || 'Sem e-mail'}</p>
                              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#C1A477]/90">
                                <span>
                                  WhatsApp: {hasPhone ? formatWhatsappInput(u.whatsapp) : 'Não informado'}
                                </span>
                                <span>
                                  Pesquisas: {u.searchesInPeriod} (período) · {u.totalSearches} (total)
                                </span>
                                <span>Cadastro: {formatDateBr(u.createdAt)}</span>
                                <span>Último acesso: {formatDateBr(u.lastActiveAt)}</span>
                              </div>
                              {u.lastSearchQuery && (
                                <p className="text-[11px] text-[#AA9980] truncate">
                                  Última obra: <span className="text-[#E5D6BA]">{u.lastSearchQuery}</span>
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Ações */}
                          <div className="flex items-center gap-2 shrink-0">
                            {hasPhone ? (
                              <a
                                href={buildWhatsappLink(u.whatsapp, msgText)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold transition-colors"
                              >
                                <MessageCircle size={14} />
                                <span>WhatsApp</span>
                              </a>
                            ) : (
                              <span className="text-[11px] text-[#AA9980]/60 px-2">Sem Whats</span>
                            )}

                            <button
                              type="button"
                              disabled={updatingUid === u.uid}
                              onClick={() => handleToggleVoucher(u)}
                              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-50 ${
                                u.plan === 'premium'
                                  ? 'bg-[#181511] border-[#C1A477]/30 text-[#AA9980] hover:text-[#E5D6BA]'
                                  : 'bg-[#642D2D] border-[#C1A477]/50 text-[#E5D6BA] hover:bg-[#7A3737]'
                              }`}
                            >
                              {u.plan === 'premium' ? <Crown size={14} /> : <Gift size={14} />}
                              <span>
                                {updatingUid === u.uid
                                  ? 'Salvando...'
                                  : u.plan === 'premium'
                                  ? 'Remover'
                                  : 'Dar Voucher'}
                              </span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};

const KpiCard: React.FC<{ label: string; value: number; sub: string; highlight?: boolean }> = ({
  label,
  value,
  sub,
  highlight,
}) => (
  <div
    className={`rounded-2xl p-3 border ${
      highlight
        ? 'bg-[#642D2D]/40 border-[#C1A477]/60'
        : 'bg-[#29221B] border-[#C1A477]/20'
    }`}
  >
    <p className="text-[11px] text-[#AA9980] truncate">{label}</p>
    <p className="text-2xl font-bold text-[#E5D6BA] leading-tight mt-0.5">{value}</p>
    <p className="text-[10px] text-[#C1A477] truncate mt-0.5">{sub}</p>
  </div>
);
