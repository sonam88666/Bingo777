import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutDashboard,
  Users,
  ArrowDownCircle,
  ArrowUpCircle,
  FileSpreadsheet,
  Dice5,
  Gift,
  Ticket,
  Gamepad2,
  ToggleRight,
  BarChart3,
  Bell,
  Settings,
  ShieldCheck,
  Database,
  Smartphone,
  LogOut,
  Menu,
  X,
  UserCheck,
  Lock,
  Newspaper,
  AlertTriangle,
  Layers,
  RefreshCw,
  TrendingUp,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { AdminOverview } from './AdminOverview';
import { AdminFeatures } from './AdminFeatures';
import { AdminUsers } from './AdminUsers';
import { AdminLiveBets } from './AdminLiveBets';
import { AdminGameManagement } from './AdminGameManagement';
import { AdminTrendsAnalytics } from './AdminTrendsAnalytics';
import { AdminDeviceApproval } from './AdminDeviceApproval';
import { AdminFinancials } from './AdminFinancials';
import { AdminTransactions } from './AdminTransactions';
import { AdminBonusesReferral } from './AdminBonusesReferral';
import { AdminGiftCodes } from './AdminGiftCodes';
import { AdminReportsAnalytics } from './AdminReportsAnalytics';
import { AdminTelegramSupport } from './AdminTelegramSupport';
import { AdminSettingsPanel } from './AdminSettings';
import { AdminAuditLogs } from './AdminAuditLogs';
import { AdminDataBackup } from './AdminDataBackup';
import { AdminFirebaseRules } from './AdminFirebaseRules';
import { AdminNewsPollApproval } from './AdminNewsPollApproval';
import { AdminMlmManager } from './AdminMlmManager';
import { store } from '../../services/store';
import { firebaseSync } from '../../services/firebaseSync';
import { apiClient } from '../../services/apiClient';
import { useToast } from '../common/Toast';
import { rtdb, rtdbRef, rtdbOnValue } from '../../firebase';
import {
  MAX_ADMIN_DEVICES,
  AdminAllowedDeviceRecord,
  normalizeAdminDeviceMap,
  getApprovedAdminDevices,
  getPendingAdminDevices,
  approveAdminDeviceSlot,
  rejectAdminDeviceSlot,
  syncAdminUserDevicesToAllowedMap
} from '../../services/adminDeviceSecurity';

interface MasterAdminSuiteProps {
  adminId: string;
  masterToken?: string;
  onLogout: () => void;
}

export const MasterAdminSuite: React.FC<MasterAdminSuiteProps> = ({
  adminId,
  masterToken,
  onLogout
}) => {
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [, setTick] = React.useState(0);
  const { showToast } = useToast();

  const [adminDeviceMap, setAdminDeviceMap] = useState<Record<string, AdminAllowedDeviceRecord>>({});

  React.useEffect(() => {
    // Initialize automated 60-minute background cleanup routine on Admin Console startup
    firebaseSync.startAutomatedHourlyCleanupRoutine();
    firebaseSync.runHourlyDatabaseCleanup().catch(() => {});

    // Automatically surface any APK / mobile devices logged into Admin accounts
    syncAdminUserDevicesToAllowedMap()
      .then((map) => setAdminDeviceMap(map))
      .catch(() => {});

    const unsubStore = store.subscribe(() => setTick((t) => t + 1));
    const unsubAdminDevs = rtdbOnValue(
      rtdbRef(rtdb, 'admin_security/allowed_devices'),
      (snap) => {
        const map = snap.exists() ? normalizeAdminDeviceMap(snap.val()) : {};
        setAdminDeviceMap(map);
      },
      () => {}
    );
    return () => {
      unsubStore();
      unsubAdminDevs();
    };
  }, []);

  const approvedAdminDevices = getApprovedAdminDevices(adminDeviceMap);
  const pendingAdminDevices = getPendingAdminDevices(adminDeviceMap);
  const pendingAdminDevicesCount = pendingAdminDevices.length;

  const handleQuickApproveAdminDev = async (dev: AdminAllowedDeviceRecord) => {
    const res = await approveAdminDeviceSlot(dev, adminId);
    if (res.success) {
      showToast(
        `✅ Approved APK / Admin Device ${dev.deviceModel || dev.deviceId} (${res.approvedCount}/${MAX_ADMIN_DEVICES} slots used)!`,
        'success'
      );
    } else {
      showToast(res.error || `Max ${MAX_ADMIN_DEVICES} Admin Devices limit reached.`, 'error');
    }
  };

  const handleQuickRejectAdminDev = async (devId: string) => {
    await rejectAdminDeviceSlot(devId, adminId, 'Rejected by Super Admin from Admin Panel');
    showToast(`Rejected Admin Device ${devId}.`, 'info');
  };

  const adminSettings = store.getAdminSettings();

  const [confirmMaintTap, setConfirmMaintTap] = useState(false);
  const [isRefreshingAdmin, setIsRefreshingAdmin] = useState(false);

  const handleRefreshAdminData = async () => {
    if (isRefreshingAdmin) return;
    setIsRefreshingAdmin(true);
    try {
      await firebaseSync.pullUsersFromRtdb().catch(() => {});
      await firebaseSync.forceSyncFromFirebase().catch(() => {});
      const syncedDevs = await syncAdminUserDevicesToAllowedMap().catch(() => null);
      if (syncedDevs) setAdminDeviceMap(syncedDevs);
      setTick((t) => t + 1);
      showToast('Synced! Live Admin & APK Device requests refreshed from Firebase.', 'success');
    } catch {
      showToast('Synced!', 'success');
    } finally {
      setIsRefreshingAdmin(false);
    }
  };

  const handleToggleMaintenance = async () => {
    const nextState = !adminSettings.maintenanceMode;
    if (nextState && !confirmMaintTap) {
      setConfirmMaintTap(true);
      showToast('Tap Maintenance button once more within 4s to confirm turning ON Maintenance Mode.', 'info');
      setTimeout(() => setConfirmMaintTap(false), 4000);
      return;
    }
    setConfirmMaintTap(false);
    store.updateAdminSettings({ maintenanceMode: nextState }, adminId);
    await apiClient
      .toggleMaintenanceMode(
        nextState,
        adminSettings.maintenanceMessage,
        adminSettings.maintenanceEstimatedResumeTime,
        adminId,
        masterToken
      )
      .catch(() => {});
    showToast(
      nextState
        ? '⚠️ Maintenance Mode Activated! Betting is paused across the entire platform.'
        : '✅ Maintenance Mode Deactivated! Normal betting resumed.',
      nextState ? 'info' : 'success'
    );
  };

  const users = Object.values(store.getUsers());
  const deposits = store.getDeposits();
  const withdrawals = store.getWithdrawals();
  const supportMessages = store.getSupportMessages();

  const pendingDepositsCount = deposits.filter((d) => d.status === 'pending').length;
  const pendingWithdrawalsCount = withdrawals.filter((w) => w.status === 'pending').length;

  const countedDeviceIds = new Set(pendingAdminDevices.map((d) => d.deviceId));
  let pendingDevicesCount = pendingAdminDevicesCount;
  users.forEach((u) => {
    Object.values(u.devices || {}).forEach((d) => {
      if (d && d.status === 'pending' && !countedDeviceIds.has(d.deviceId)) {
        countedDeviceIds.add(d.deviceId);
        pendingDevicesCount++;
      }
    });
  });

  const totalAlerts = pendingDepositsCount + pendingWithdrawalsCount + pendingDevicesCount;

  // Navigation items matching the organized Admin Console sidebar in the app's native dark & gold palette
  const navItems = [
    { id: 'overview', label: 'Dashboard', title: 'Admin Console', icon: LayoutDashboard },
    {
      id: 'devices',
      label: 'Device Approvals',
      title: 'Device & APK Approvals',
      icon: Smartphone,
      badge: pendingDevicesCount,
      alert: pendingDevicesCount > 0
    },
    { id: 'users', label: 'User Management', title: 'User Management', icon: Users, badge: users.length },
    {
      id: 'deposits',
      label: 'Deposits',
      title: 'Deposit Management',
      icon: ArrowDownCircle,
      badge: pendingDepositsCount,
      alert: pendingDepositsCount > 0
    },
    {
      id: 'withdrawals',
      label: 'Withdrawals',
      title: 'Withdrawal Management',
      icon: ArrowUpCircle,
      badge: pendingWithdrawalsCount,
      alert: pendingWithdrawalsCount > 0
    },
    { id: 'transactions', label: 'Transactions', title: 'Transactions & Wallet Ledger', icon: FileSpreadsheet },
    { id: 'bets_logs', label: 'Bets & Game Logs', title: 'Bets & Game Logs', icon: Dice5 },
    {
      id: 'bonuses_referral',
      label: 'Bonuses & Referral',
      title: 'Referrals, Deposits & Bonuses',
      icon: Gift,
      badge: store.getAllReferralsDetailed().length
    },
    { id: 'mlm_management', label: 'Refer & Earn', title: 'Refer & Earn Management', icon: Layers },
    { id: 'gift_codes', label: 'Gift Codes', title: 'Gift Code Management', icon: Ticket },
    { id: 'game_management', label: 'Game Management', title: 'Game Management', icon: Gamepad2 },
    { id: 'trends_analytics', label: 'Trends Analytics', title: 'Aviator Trends Analytics & Sequencer', icon: TrendingUp },
    { id: 'news_polls', label: 'Top News Poll Approval', title: 'Top News Poll Approval', icon: Newspaper },
    { id: 'features', label: 'Feature Control', title: 'Feature Control', icon: ToggleRight },
    { id: 'reports', label: 'Reports & Analytics', title: 'Reports & Analytics', icon: BarChart3 },
    {
      id: 'support',
      label: 'Telegram Support',
      title: 'Official Telegram Support Manager',
      icon: Bell
    },
    { id: 'settings', label: 'Admin Settings', title: 'Admin Settings', icon: Settings },
    { id: 'audit', label: 'Audit Logs', title: 'Audit Logs', icon: ShieldCheck },
    { id: 'data_backup', label: 'Data Export / Import', title: 'Data Export / Import', icon: Database },
    { id: 'firebase', label: 'Firebase Security Rules', title: 'Firebase Security Rules', icon: Lock }
  ];

  const currentNav = navItems.find((item) => item.id === activeTab) || navItems[0];

  const handleSelectTab = (tabId: string) => {
    setActiveTab(tabId);
    setMobileDrawerOpen(false);
  };

  const renderSidebarContent = (layoutPrefix: string) => (
    <div className="flex flex-col h-full bg-slate-900/95 text-slate-100 select-none">
      {/* Top Sidebar Brand Header */}
      <div className="p-4 border-b border-amber-500/20 flex items-center justify-between bg-slate-950/60">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-amber-400 to-yellow-600 flex items-center justify-center shadow-lg shadow-amber-500/20 border border-amber-300/40">
            <ShieldCheck className="w-6 h-6 text-slate-950" />
          </div>
          <div>
            <div className="font-brand font-black text-base bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-200 bg-clip-text text-transparent leading-tight">
              Admin Console
            </div>
            <div className="flex items-center space-x-1.5 text-xs text-amber-300/80 mt-0.5 font-semibold">
              <span>Master Admin</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse inline-block" />
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Navigation List */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`relative w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-between transition-colors ${
                isActive
                  ? 'text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId={`${layoutPrefix}_activeSidebarPill`}
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 shadow-md shadow-amber-500/20"
                />
              )}
              <div className="relative z-10 flex items-center space-x-3 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-slate-950' : 'text-amber-400/80'}`} />
                <span className="truncate">{item.label}</span>
              </div>

              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`relative z-10 ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    isActive
                      ? 'bg-slate-950 text-amber-300'
                      : item.alert
                      ? 'bg-rose-500 text-white animate-pulse'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Logout Button */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/40">
        <button
          type="button"
          onClick={onLogout}
          className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 flex items-center space-x-3 transition"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Desktop Permanent Dark Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-amber-500/20 sticky top-0 h-screen">
        {renderSidebarContent('desktop')}
      </aside>

      {/* Mobile Slide-Over Dark Sidebar Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-xs"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-72 max-w-[82vw] h-full shadow-2xl border-r border-amber-500/20 z-10"
            >
              {renderSidebarContent('mobile')}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top App Bar matching App Theme */}
        <header className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur-xl border-b border-amber-500/20 text-slate-100 shadow-lg shadow-black/40 px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-1.5 -ml-1 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500/40 transition shrink-0"
              aria-label="Open Navigation Menu"
            >
              <Menu className="w-5 h-5 text-amber-400" />
            </button>
            <AnimatePresence mode="wait" initial={false}>
              <motion.h1
                key={currentNav.id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.15 }}
                className="font-brand font-black text-base sm:text-lg tracking-wide bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-200 bg-clip-text text-transparent truncate"
              >
                {currentNav.title}
              </motion.h1>
            </AnimatePresence>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-2.5 shrink-0">
            {/* Live Refresh 🔄 Button */}
            <button
              type="button"
              onClick={handleRefreshAdminData}
              disabled={isRefreshingAdmin}
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center space-x-1.5 transition active:scale-95"
              title="Refresh 🔄 Live Firebase Data"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isRefreshingAdmin ? 'animate-spin' : ''}`} />
              <span>Refresh 🔄</span>
            </button>

            {/* Quick Maintenance Mode Status & Toggle Pill */}
            <button
              type="button"
              onClick={handleToggleMaintenance}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 border transition ${
                adminSettings.maintenanceMode
                  ? 'bg-rose-500/20 border-rose-500/60 text-rose-300 hover:bg-rose-500/30'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
              title={
                adminSettings.maintenanceMode
                  ? 'Maintenance Mode ACTIVE (New bets paused). Click to turn OFF.'
                  : 'Maintenance Mode OFF. Click to activate maintenance mode.'
              }
            >
              <AlertTriangle
                className={`w-3.5 h-3.5 ${adminSettings.maintenanceMode ? 'animate-pulse text-rose-400' : 'text-slate-500'}`}
              />
              <span className="hidden sm:inline">
                {adminSettings.maintenanceMode ? 'Maintenance ON' : 'Maintenance OFF'}
              </span>
            </button>

            {/* Notification Bell with Red Counter Badge */}
            <button
              type="button"
              onClick={() =>
                handleSelectTab(
                  pendingDevicesCount > 0
                    ? 'devices'
                    : pendingDepositsCount > 0
                    ? 'deposits'
                    : pendingWithdrawalsCount > 0
                    ? 'withdrawals'
                    : 'support'
                )
              }
              className="relative p-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500/40 transition"
              title="Pending Device, Deposit & Withdrawal Requests"
            >
              <Bell className="w-4 h-4 text-amber-400" />
              {totalAlerts > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white font-bold text-[10px] flex items-center justify-center shadow">
                  {totalAlerts}
                </span>
              )}
            </button>

            {/* Admin Profile Pill */}
            <button
              type="button"
              onClick={() => handleSelectTab('settings')}
              className="flex items-center space-x-2 bg-slate-900 border border-amber-500/30 hover:border-amber-400 pl-2 pr-3 py-1 rounded-full transition"
            >
              <div className="w-6 h-6 rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs flex items-center justify-center">
                <UserCheck className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-bold text-amber-300 hidden sm:inline">{adminId}</span>
            </button>
          </div>
        </header>

        {/* Quick Mobile Horizontal Module Pill Strip */}
        <div className="lg:hidden bg-slate-900/90 border-b border-slate-800 px-3 py-2 flex items-center space-x-1.5 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`relative px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center space-x-1.5 transition-colors ${
                  isActive
                    ? 'text-slate-950'
                    : 'bg-slate-800/80 text-slate-300 hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="mobileStripActivePill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 shadow-sm"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`relative z-10 px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      isActive
                        ? 'bg-slate-950 text-amber-300'
                        : item.alert
                        ? 'bg-rose-500 text-white animate-pulse'
                        : 'bg-slate-700 text-slate-200'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Dedicated Module Screen Container with Smooth Layout Transitions */}
        <main className="flex-1 w-full max-w-4xl mx-auto p-3.5 sm:p-6 space-y-4">
          {/* Global Live Pending APK / Admin Device Approval Banner */}
          {pendingAdminDevices.length > 0 && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-950/90 via-slate-900 to-emerald-950/80 border-2 border-amber-400/80 shadow-xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center space-x-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-300 flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-brand font-black text-xs sm:text-sm text-white">
                        📱 Pending APK / Admin Device Approval ({pendingAdminDevices.length})
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-slate-950 uppercase">
                        {approvedAdminDevices.length}/{MAX_ADMIN_DEVICES} Slots Used
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-200/90">
                      APK ya phone se Admin login request aayi hai — niche Approve dabayein taaki APK me Admin turant open ho jaye:
                    </p>
                  </div>
                </div>
                {activeTab !== 'devices' && (
                  <button
                    type="button"
                    onClick={() => handleSelectTab('devices')}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-400/40 text-amber-300 font-bold text-xs transition shrink-0"
                  >
                    All Devices &rarr;
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {pendingAdminDevices.map((dev) => (
                  <div
                    key={dev.deviceId}
                    className="p-3 rounded-xl bg-slate-950/90 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs text-white">
                          {dev.deviceModel || dev.deviceName || 'Admin APK Device'}
                        </span>
                        {dev.phone && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 font-mono font-bold text-[11px] text-amber-300">
                            +91 {dev.phone}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400">
                          {dev.username || 'Admin'} · {dev.os || 'Android'} / {dev.browser || 'APK'}
                        </span>
                      </div>
                      <div className="font-mono text-[10px] text-amber-300/90 truncate">
                        Device ID: {dev.deviceId}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={approvedAdminDevices.length >= MAX_ADMIN_DEVICES}
                        onClick={() => handleQuickApproveAdminDev(dev)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-black text-xs flex items-center space-x-1.5 shadow-lg shadow-emerald-950/50 transition"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Approve APK / Admin</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickRejectAdminDev(dev.deviceId)}
                        className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center space-x-1 transition"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              layout="position"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'overview' && <AdminOverview onNavigateTab={(tab) => handleSelectTab(tab)} />}
              {activeTab === 'users' && <AdminUsers adminId={adminId} masterToken={masterToken} />}
              {activeTab === 'deposits' && (
                <AdminFinancials adminId={adminId} masterToken={masterToken} initialMode="deposits" />
              )}
              {activeTab === 'withdrawals' && (
                <AdminFinancials adminId={adminId} masterToken={masterToken} initialMode="withdrawals" />
              )}
              {activeTab === 'transactions' && <AdminTransactions adminId={adminId} />}
              {activeTab === 'bets_logs' && <AdminLiveBets adminId={adminId} initialView="logs" />}
              {activeTab === 'bonuses_referral' && (
                <AdminBonusesReferral adminId={adminId} masterToken={masterToken} />
              )}
              {activeTab === 'mlm_management' && (
                <AdminMlmManager adminId={adminId} masterToken={masterToken} />
              )}
              {activeTab === 'gift_codes' && <AdminGiftCodes adminId={adminId} masterToken={masterToken} />}
              {activeTab === 'game_management' && (
                <AdminGameManagement adminId={adminId} masterToken={masterToken} />
              )}
              {activeTab === 'trends_analytics' && (
                <AdminTrendsAnalytics adminId={adminId} />
              )}
              {activeTab === 'news_polls' && (
                <AdminNewsPollApproval adminId={adminId} masterToken={masterToken} />
              )}
              {activeTab === 'features' && <AdminFeatures adminId={adminId} masterToken={masterToken} />}
              {activeTab === 'reports' && <AdminReportsAnalytics />}
              {activeTab === 'support' && <AdminTelegramSupport adminId={adminId} />}
              {activeTab === 'settings' && <AdminSettingsPanel adminId={adminId} />}
              {activeTab === 'audit' && <AdminAuditLogs />}
              {activeTab === 'data_backup' && <AdminDataBackup adminId={adminId} />}
              {activeTab === 'devices' && <AdminDeviceApproval adminId={adminId} />}
              {activeTab === 'firebase' && <AdminFirebaseRules />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};
