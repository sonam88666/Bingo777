import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  User,
  Search,
  Plus,
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  Coins,
  FileSpreadsheet,
  ShieldCheck,
  Gift,
  Clock,
  Settings,
  ChevronRight,
  Ban,
  Edit3,
  ArrowLeft,
  Trash2,
  RotateCcw,
  RefreshCw,
  Key,
  Copy,
  Download,
  Upload,
  Unlock,
  AlertTriangle,
  Calendar,
  ArrowUpDown,
  Crown,
  Filter,
  Smartphone,
  Lock,
  X,
  Users,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { motion } from 'motion/react';
import { UserRecord, DeviceRecord, LiveBet } from '../../types';
import { store } from '../../services/store';
import { apiClient } from '../../services/apiClient';
import { firebaseSync } from '../../services/firebaseSync';
import { rtdb, rtdbRef, rtdbGet, rtdbUpdate, rtdbOnValue } from '../../firebase';
import { useToast } from '../common/Toast';
import { copyToClipboard } from '../../utils/clipboard';

interface AdminUsersProps {
  adminId: string;
  masterToken?: string;
}

type RoleStatusFilter = 'all' | 'admins' | 'regular' | 'online' | 'banned';
type FraudWalletFilter = 'all' | 'vip_deposited' | 'free_bonus' | 'low_balance' | 'duplicate_device' | 'referrers';
type SortOption =
  | 'wallet_desc'
  | 'wallet_asc'
  | 'newest'
  | 'oldest'
  | 'recent_active'
  | 'highest_deposit';
type DateFilterMode = 'createdAt' | 'lastLogin';
type DatePreset = 'all' | 'today' | 'yesterday' | 'last7' | 'last30' | 'custom';

const formatDateTime = (ts?: number): string => {
  if (!ts || ts <= 0) return 'N/A';
  const d = new Date(ts);
  if (isNaN(d.getTime())) return 'N/A';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  const hh = String(hours).padStart(2, '0');
  return `${dd}/${mm}/${yyyy}, ${hh}:${minutes} ${ampm}`;
};

export const AdminUsers: React.FC<AdminUsersProps> = ({ adminId, masterToken }) => {
  const { showToast } = useToast();
  const [tick, setTick] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Real-time store + Firebase RTDB subscription
  useEffect(() => {
    store.bindPendingReferrals();
    const unsubStore = store.subscribe(() => setTick((t) => t + 1));
    const unsubRtdb = rtdbOnValue(
      rtdbRef(rtdb, 'users'),
      (snap) => {
        if (snap.exists()) {
          const val = snap.val();
          if (val && typeof val === 'object') {
            Object.entries(val).forEach(([key, raw]: [string, any]) => {
              const uid = raw?.uid || key;
              if (uid && !String(uid).startsWith('usr_demo_')) {
                store.updateUserFromFirestore({ ...raw, uid });
              }
            });
            setTick((t) => t + 1);
          }
        }
      },
      () => {}
    );
    return () => {
      unsubStore();
      unsubRtdb();
    };
  }, []);

  const referrerSummaryMap = useMemo(() => {
    const map = new Map<string, { total: number; deposited: number; notDeposited: number; volume: number }>();
    for (const s of store.getAdminReferrerSummaries()) {
      map.set(s.referrerUid, {
        total: s.totalReferrals,
        deposited: s.depositedCount,
        notDeposited: s.notDepositedCount,
        volume: s.totalDepositContribution
      });
    }
    return map;
  }, [tick]);

  const referredByMap = useMemo(() => {
    const map = new Map<string, { referrerUsername: string; referrerUid: string; hasDeposited: boolean; totalDepositedAmount: number }>();
    for (const entry of store.getAllReferralsDetailed()) {
      map.set(entry.referredUid, {
        referrerUsername: entry.referrerUsername,
        referrerUid: entry.referrerUid,
        hasDeposited: entry.hasDeposited,
        totalDepositedAmount: entry.totalDepositedAmount
      });
    }
    return map;
  }, [tick]);

  // A. Search Bar
  const [searchTerm, setSearchTerm] = useState('');

  // B. Role & Status Filter Tabs
  const [roleStatusFilter, setRoleStatusFilter] = useState<RoleStatusFilter>('all');

  // C. Wallet, VIP & Fraud Filters
  const [fraudWalletFilter, setFraudWalletFilter] = useState<FraudWalletFilter>('all');

  // D. Balance & Activity Sorting Dropdown
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  // E. Complete Date Range Filter
  const [dateFilterMode, setDateFilterMode] = useState<DateFilterMode>('createdAt');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [customFromDate, setCustomFromDate] = useState<string>('');
  const [customToDate, setCustomToDate] = useState<string>('');

  const [isSyncingFirebase, setIsSyncingFirebase] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Dedicated User Details Sub-Screen State
  const [selectedUserUid, setSelectedUserUid] = useState<string | null>(null);
  const [activeDrillDown, setActiveDrillDown] = useState<
    'none' | 'transactions' | 'bets' | 'bonus' | 'login' | 'settings'
  >('none');
  const [accountRefDepositFilter, setAccountRefDepositFilter] = useState<'all' | 'deposited' | 'not_deposited'>('all');
  const [accountRefSearch, setAccountRefSearch] = useState('');
  const bonusSectionRef = useRef<HTMLDivElement | null>(null);

  // Balance Add / Deduct / Set Modal (works from both row quick-action and detail view)
  const [walletEditTargetUser, setWalletEditTargetUser] = useState<UserRecord | null>(null);
  const [balanceModalMode, setBalanceModalMode] = useState<'credit' | 'debit' | 'set' | null>(null);
  const [adjustAmount, setAdjustAmount] = useState<number>(500);
  const [adjustReason, setAdjustReason] = useState<string>('');

  // Add Manual User Modal
  const [showAddUserModal, setShowAddUserModal] = useState<boolean>(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('123456');
  const [newBalance, setNewBalance] = useState<number>(0);
  const [newVip, setNewVip] = useState<number>(1);

  // Edit User Modal
  const [showEditModal, setShowEditModal] = useState<boolean>(false);
  const [editUsername, setEditUsername] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editReferralCode, setEditReferralCode] = useState('');
  const [editVip, setEditVip] = useState<number>(1);
  const [editStatus, setEditStatus] = useState<UserRecord['status']>('active');
  const [editReason, setEditReason] = useState('');

  // Quick Inline Password Reset State
  const [quickNewPassword, setQuickNewPassword] = useState('');

  // Ban / Unban Confirmation Modal
  const [showBanModal, setShowBanModal] = useState<boolean>(false);
  const [banReason, setBanReason] = useState('');

  // Hard Delete Confirmation Modal State
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<UserRecord | null>(null);
  const [isHardDeleting, setIsHardDeleting] = useState<boolean>(false);
  const [localDeletedUids, setLocalDeletedUids] = useState<Set<string>>(new Set());

  // View Devices Modal State
  const [devicesModalUserUid, setDevicesModalUserUid] = useState<string | null>(null);

  // User Bet Edit & Delete Modal State
  const [editingUserBet, setEditingUserBet] = useState<LiveBet | null>(null);
  const [editBetType, setEditBetType] = useState<LiveBet['betType']>('color');
  const [editBetValue, setEditBetValue] = useState<string>('');
  const [editBetAmount, setEditBetAmount] = useState<number>(0);
  const [editBetMultiplier, setEditBetMultiplier] = useState<number>(2);
  const [editBetPotential, setEditBetPotential] = useState<number>(0);
  const [editBetStatus, setEditBetStatus] = useState<LiveBet['status']>('pending');
  const [editBetActualPayout, setEditBetActualPayout] = useState<number>(0);
  const [editBetAdjustWallet, setEditBetAdjustWallet] = useState<boolean>(true);
  const [editBetReason, setEditBetReason] = useState<string>('');

  const [deletingUserBet, setDeletingUserBet] = useState<LiveBet | null>(null);
  const [deleteBetReverseWallet, setDeleteBetReverseWallet] = useState<boolean>(true);
  const [deleteBetReason, setDeleteBetReason] = useState<string>('');

  const openEditUserBetModal = (bet: LiveBet) => {
    setEditingUserBet(bet);
    setEditBetType(bet.betType);
    setEditBetValue(bet.betValue);
    setEditBetAmount(bet.amount);
    setEditBetMultiplier(bet.multiplier);
    setEditBetPotential(bet.potentialPayout || Math.round(bet.amount * bet.multiplier * 100) / 100);
    setEditBetStatus(bet.status);
    setEditBetActualPayout(bet.actualPayout || 0);
    setEditBetAdjustWallet(true);
    setEditBetReason('');
  };

  const handleSaveUserBetEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUserBet) return;
    const res = store.adminUpdateLiveBet(
      editingUserBet.betId,
      {
        betType: editBetType,
        betValue: editBetValue,
        amount: editBetAmount,
        multiplier: editBetMultiplier,
        potentialPayout: editBetPotential,
        status: editBetStatus,
        actualPayout: editBetActualPayout
      },
      adminId,
      { adjustWallet: editBetAdjustWallet, reason: editBetReason }
    );
    if (!res.success) {
      showToast(res.error || 'Failed to update bet', 'error');
      return;
    }
    const delta = res.walletDelta || 0;
    const deltaText = delta !== 0 ? ` (Wallet ${delta > 0 ? '+' : '-'}₹${Math.abs(delta).toFixed(2)})` : '';
    showToast(`Bet updated${deltaText}`, 'success');
    setEditingUserBet(null);
  };

  const handleConfirmDeleteUserBet = () => {
    if (!deletingUserBet) return;
    const res = store.adminDeleteLiveBet(deletingUserBet.betId, adminId, {
      adjustWallet: deleteBetReverseWallet,
      reason: deleteBetReason
    });
    if (!res.success) {
      showToast(res.error || 'Failed to delete bet', 'error');
      return;
    }
    const delta = res.walletDelta || 0;
    const deltaText = delta !== 0 ? ` (Wallet ${delta > 0 ? '+' : '-'}₹${Math.abs(delta).toFixed(2)})` : '';
    showToast(`Bet deleted${deltaText}`, 'success');
    setDeletingUserBet(null);
  };

  const userBetEditWalletDelta = (() => {
    if (!editingUserBet || !editBetAdjustWallet) return 0;
    const oldWon =
      editingUserBet.status === 'won' || (editingUserBet.actualPayout || 0) > 0
        ? Number(editingUserBet.actualPayout || 0)
        : 0;
    const newActual = editBetStatus === 'lost' ? 0 : Number(editBetActualPayout) || 0;
    const newWon = editBetStatus === 'won' || newActual > 0 ? newActual : 0;
    const oldNet = oldWon - (Number(editingUserBet.amount) || 0);
    const newNet = newWon - (Number(editBetAmount) || 0);
    return Math.round((newNet - oldNet) * 100) / 100;
  })();

  const userBetDeleteWalletDelta = (() => {
    if (!deletingUserBet || !deleteBetReverseWallet) return 0;
    const wonCredits =
      deletingUserBet.status === 'won' || (deletingUserBet.actualPayout || 0) > 0
        ? Number(deletingUserBet.actualPayout || 0)
        : 0;
    return Math.round(((Number(deletingUserBet.amount) || 0) - wonCredits) * 100) / 100;
  })();

  const handleForceFirebaseSync = async () => {
    setIsSyncingFirebase(true);
    try {
      const res = await firebaseSync.forceSyncFromFirebase();
      if (res.success) {
        showToast(`Synced! Total Users: ${Object.keys(store.getUsers()).length}`, 'success');
      } else {
        showToast(res.message || 'Firebase Sync error', 'error');
      }
    } catch {
      showToast('Firebase Sync failed', 'error');
    } finally {
      setIsSyncingFirebase(false);
    }
  };

  const copyText = async (value: string, label: string) => {
    const ok = await copyToClipboard(value);
    showToast(ok ? `Copied ${label}: ${value}` : `${label}: ${value}`, ok ? 'success' : 'info');
  };

  const usersMap = store.getUsers();
  const users = Object.values(usersMap).filter((u) => !localDeletedUids.has(u.uid));
  const deletedBackups = Object.values(store.getDeletedUsersBackup());
  const tokenToUse =
    masterToken || sessionStorage.getItem('bingo777_master_admin_token') || 'BINGO_MASTER_2026_KEY';
  const depositsList = store.getDeposits();
  const withdrawalsList = store.getWithdrawals();

  // Compute user helper metrics (wallet, totalDeposit, totalWithdraw, device IDs, admin & banned status)
  const getUserWallet = (u: UserRecord): number => {
    const bal = typeof u.balance === 'number' && Number.isFinite(u.balance) ? u.balance : undefined;
    const wal = typeof u.wallet === 'number' && Number.isFinite(u.wallet) ? u.wallet : undefined;
    return Number(bal ?? wal ?? 0);
  };

  const getUserTotalDeposit = (u: UserRecord): number => {
    const storedDep = Number(u.totalDeposit ?? u.totalDeposited ?? 0);
    const approvedSum = depositsList
      .filter((d) => d.uid === u.uid && d.status === 'approved')
      .reduce((s, d) => s + Number(d.amount || 0), 0);
    return Math.max(storedDep, approvedSum);
  };

  const getUserTotalWithdraw = (u: UserRecord): number => {
    const storedWit = Number(u.totalWithdraw ?? u.totalWithdrawn ?? 0);
    const approvedSum = withdrawalsList
      .filter((w) => w.uid === u.uid && w.status === 'approved')
      .reduce((s, w) => s + Number(w.amount || 0), 0);
    return Math.max(storedWit, approvedSum);
  };

  const isUserAdmin = (u: UserRecord): boolean => {
    const cleanP = (u.phone || '').replace(/\D/g, '');
    return Boolean(
      store.isMasterAdminPhone(cleanP) ||
        u.isAdmin === true ||
        u.role === 'admin' ||
        u.role === 'master_admin'
    );
  };

  const isUserBanned = (u: UserRecord): boolean =>
    Boolean(
      u.isBanned === true ||
        u.status === 'banned' ||
        u.status === 'blocked' ||
        u.status === 'suspended' ||
        u.status === 'deactivated'
    );

  const isUserOnlineNow = (u: UserRecord): boolean => {
    const fiveMinsAgo = Date.now() - 5 * 60 * 1000;
    const lastTs = Math.max(Number(u.lastLogin || 0), Number(u.lastActive || 0));
    return Boolean(u.isOnline === true || (lastTs > 0 && lastTs >= fiveMinsAgo));
  };

  const getPrimaryDeviceId = (u: UserRecord): string => {
    if (u.lastUsedDeviceId) return u.lastUsedDeviceId;
    if (u.boundDeviceId) return u.boundDeviceId;
    if (u.registrationDeviceId) return u.registrationDeviceId;
    const firstDev = Object.values(u.devices || {})[0];
    return firstDev?.deviceId || '';
  };

  const getUserDeviceLabel = (u: UserRecord): string => {
    return store.getUserDeviceDisplayName(u);
  };

  // Build Duplicate Device Fraud map: deviceId -> Set of UIDs sharing that lastUsedDeviceId or registrationDeviceId
  const duplicateDeviceUidSet = useMemo(() => {
    const deviceToUids = new Map<string, Set<string>>();
    users.forEach((u) => {
      const ids = new Set<string>();
      if (u.lastUsedDeviceId) ids.add(u.lastUsedDeviceId);
      if (u.registrationDeviceId) ids.add(u.registrationDeviceId);
      if (u.boundDeviceId) ids.add(u.boundDeviceId);
      Object.values(u.devices || {}).forEach((d) => {
        if (d?.deviceId) ids.add(d.deviceId);
      });
      ids.forEach((devId) => {
        if (!devId) return;
        if (!deviceToUids.has(devId)) {
          deviceToUids.set(devId, new Set());
        }
        deviceToUids.get(devId)!.add(u.uid);
      });
    });

    const dupUids = new Set<string>();
    deviceToUids.forEach((uidSet) => {
      if (uidSet.size > 1) {
        uidSet.forEach((id) => dupUids.add(id));
      }
    });
    return dupUids;
  }, [users]);

  const getSharedDeviceCount = (u: UserRecord): number => {
    const devId = getPrimaryDeviceId(u);
    if (!devId) return 1;
    let count = 0;
    users.forEach((other) => {
      const otherIds = [
        other.lastUsedDeviceId,
        other.registrationDeviceId,
        other.boundDeviceId,
        ...Object.values(other.devices || {}).map((d) => d?.deviceId)
      ].filter(Boolean);
      if (otherIds.includes(devId)) count++;
    });
    return Math.max(1, count);
  };

  // Live Filter Counts
  const counts = useMemo(() => {
    return {
      all: users.length,
      admins: users.filter(isUserAdmin).length,
      regular: users.filter((u) => !isUserAdmin(u)).length,
      online: users.filter(isUserOnlineNow).length,
      banned: users.filter(isUserBanned).length,
      vip_deposited: users.filter((u) => getUserTotalDeposit(u) > 0).length,
      free_bonus: users.filter((u) => getUserTotalDeposit(u) === 0).length,
      low_balance: users.filter((u) => getUserWallet(u) < 10).length,
      duplicate_device: users.filter((u) => duplicateDeviceUidSet.has(u.uid)).length,
      referrers: users.filter((u) => (referrerSummaryMap.get(u.uid)?.total || 0) > 0).length
    };
  }, [users, duplicateDeviceUidSet, referrerSummaryMap]);

  // Apply All Filters & Sorting
  const filteredAndSortedUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    // Calculate Date Range bounds
    let startMs: number | null = null;
    let endMs: number | null = null;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    if (datePreset === 'today') {
      startMs = startOfToday;
      endMs = Date.now() + 86400000;
    } else if (datePreset === 'yesterday') {
      startMs = startOfToday - 86400000;
      endMs = startOfToday - 1;
    } else if (datePreset === 'last7') {
      startMs = Date.now() - 7 * 86400000;
      endMs = Date.now() + 86400000;
    } else if (datePreset === 'last30') {
      startMs = Date.now() - 30 * 86400000;
      endMs = Date.now() + 86400000;
    } else if (datePreset === 'custom') {
      if (customFromDate) {
        startMs = new Date(`${customFromDate}T00:00:00`).getTime();
      }
      if (customToDate) {
        endMs = new Date(`${customToDate}T23:59:59.999`).getTime();
      }
    }

    const filtered = users.filter((u) => {
      // A. Search Bar (Username, Name, Phone Number, UID, Login Device Brand/Name, or Device ID)
      if (q) {
        const primaryDev = getPrimaryDeviceId(u).toLowerCase();
        const deviceBrandName = getUserDeviceLabel(u).toLowerCase();
        const allDevIds = Object.values(u.devices || {})
          .map((d) => `${d?.deviceId || ''} ${d?.deviceName || ''} ${d?.deviceModel || ''}`.toLowerCase())
          .join(' ');
        const matchSearch =
          u.uid.toLowerCase().includes(q) ||
          `#${u.uid.toLowerCase()}`.includes(q) ||
          (u.name || '').toLowerCase().includes(q) ||
          (u.username || '').toLowerCase().includes(q) ||
          (u.phone || '').toLowerCase().includes(q) ||
          `+91${u.phone || ''}`.toLowerCase().includes(q) ||
          deviceBrandName.includes(q) ||
          primaryDev.includes(q) ||
          (u.boundDeviceId || '').toLowerCase().includes(q) ||
          (u.lastUsedDeviceId || '').toLowerCase().includes(q) ||
          (u.registrationDeviceId || '').toLowerCase().includes(q) ||
          allDevIds.includes(q);
        if (!matchSearch) return false;
      }

      // B. Role & Status Filter Tabs
      if (roleStatusFilter === 'admins' && !isUserAdmin(u)) return false;
      if (roleStatusFilter === 'regular' && isUserAdmin(u)) return false;
      if (roleStatusFilter === 'online' && !isUserOnlineNow(u)) return false;
      if (roleStatusFilter === 'banned' && !isUserBanned(u)) return false;

      // C. Wallet, VIP & Fraud Filters
      if (fraudWalletFilter === 'vip_deposited' && getUserTotalDeposit(u) <= 0) return false;
      if (fraudWalletFilter === 'free_bonus' && getUserTotalDeposit(u) > 0) return false;
      if (fraudWalletFilter === 'low_balance' && getUserWallet(u) >= 10) return false;
      if (fraudWalletFilter === 'duplicate_device' && !duplicateDeviceUidSet.has(u.uid)) return false;
      if (fraudWalletFilter === 'referrers' && (referrerSummaryMap.get(u.uid)?.total || 0) <= 0) return false;

      // E. Date Range Filter
      if (startMs !== null || endMs !== null) {
        const targetTs =
          dateFilterMode === 'createdAt'
            ? Number(u.createdAt || 0)
            : Number(u.lastLogin || u.lastActive || u.createdAt || 0);
        if (startMs !== null && targetTs < startMs) return false;
        if (endMs !== null && targetTs > endMs) return false;
      }

      return true;
    });

    // D. Balance & Activity Sorting
    return filtered.sort((a, b) => {
      if (sortBy === 'wallet_desc') return getUserWallet(b) - getUserWallet(a);
      if (sortBy === 'wallet_asc') return getUserWallet(a) - getUserWallet(b);
      if (sortBy === 'newest') return Number(b.createdAt || 0) - Number(a.createdAt || 0);
      if (sortBy === 'oldest') return Number(a.createdAt || 0) - Number(b.createdAt || 0);
      if (sortBy === 'recent_active') {
        const aActive = Math.max(Number(a.lastLogin || 0), Number(a.lastActive || 0));
        const bActive = Math.max(Number(b.lastLogin || 0), Number(b.lastActive || 0));
        return bActive - aActive;
      }
      if (sortBy === 'highest_deposit') {
        return getUserTotalDeposit(b) - getUserTotalDeposit(a);
      }
      return 0;
    });
  }, [
    users,
    searchTerm,
    roleStatusFilter,
    fraudWalletFilter,
    sortBy,
    dateFilterMode,
    datePreset,
    customFromDate,
    customToDate,
    duplicateDeviceUidSet
  ]);

  const handleResetAllFilters = () => {
    setSearchTerm('');
    setRoleStatusFilter('all');
    setFraudWalletFilter('all');
    setSortBy('newest');
    setDateFilterMode('createdAt');
    setDatePreset('all');
    setCustomFromDate('');
    setCustomToDate('');
    showToast('All filters reset to default.', 'info');
  };

  // ============================================================================
  // QUICK ROW ACTIONS (Make/Remove Admin, Edit Wallet, Reset Device Lock, Ban/Unban)
  // ============================================================================
  const handleQuickToggleAdmin = async (u: UserRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextAdminState = !isUserAdmin(u);
    const res = store.setUserAdminRole(
      u.uid,
      nextAdminState,
      adminId,
      nextAdminState
        ? 'Promoted to Admin via Quick Row Action (boundDeviceId reset for first login binding)'
        : 'Removed Admin role via Quick Row Action'
    );

    if (res.success) {
      await rtdbUpdate(rtdbRef(rtdb, `users/${u.uid}`), {
        isAdmin: nextAdminState,
        role: nextAdminState ? 'admin' : 'user',
        boundDeviceId: null,
        updatedAt: Date.now()
      }).catch(() => {});

      showToast(
        nextAdminState
          ? `👑 ${u.name || u.username} promoted to Admin! Their device will auto-bind on first Admin login.`
          : `Removed Admin role from ${u.name || u.username}.`,
        nextAdminState ? 'success' : 'info'
      );
    } else {
      showToast(res.error || 'Could not update Admin role', 'error');
    }
  };

  const handleQuickResetDeviceLock = async (u: UserRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    store.resetUserDeviceLock(u.uid, adminId);
    await rtdbUpdate(rtdbRef(rtdb, `users/${u.uid}`), {
      boundDeviceId: null,
      devices: {},
      updatedAt: Date.now()
    }).catch(() => {});
    showToast(
      `🔓 Device Lock reset for ${u.name || u.username}! Next login will bind their new phone.`,
      'success'
    );
  };

  const handleQuickToggleBan = async (u: UserRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    if (store.isMasterAdminPhone(u.phone) || u.role === 'master_admin') {
      showToast('Primary Super Admins (7088961883 & 9012634797) cannot be banned.', 'error');
      return;
    }
    const currentlyBanned = isUserBanned(u);
    const nextBanned = !currentlyBanned;
    const nextStatus = nextBanned ? 'banned' : 'active';
    const reason = nextBanned ? 'Banned via Quick Row Action' : 'Unbanned via Quick Row Action';

    store.toggleUserStatus(u.uid, nextStatus, reason, adminId);
    await rtdbUpdate(rtdbRef(rtdb, `users/${u.uid}`), {
      isBanned: nextBanned,
      status: nextStatus,
      updatedAt: Date.now()
    }).catch(() => {});
    await apiClient.updateUserStatus(u.uid, nextStatus, reason, adminId, tokenToUse).catch(() => {});

    showToast(
      nextBanned
        ? `🚫 ${u.name || u.username} has been banned.`
        : `✅ ${u.name || u.username} has been unbanned.`,
      nextBanned ? 'info' : 'success'
    );
  };

  // ============================================================================
  // 7. USER DATA EXPORT & IMPORT (CSV & JSON)
  // ============================================================================
  const buildExportRecords = (list: UserRecord[]) => {
    return list.map((u) => ({
      uid: u.uid,
      phone: u.phone || '',
      name: u.name || u.username || `Player_${u.uid.slice(-4)}`,
      wallet: getUserWallet(u),
      totalDeposit: getUserTotalDeposit(u),
      totalWithdraw: getUserTotalWithdraw(u),
      role: isUserAdmin(u) ? (u.role === 'master_admin' ? 'master_admin' : 'admin') : 'user',
      isAdmin: isUserAdmin(u),
      isBanned: isUserBanned(u),
      deviceName: getUserDeviceLabel(u),
      boundDeviceId: u.boundDeviceId ?? null,
      lastUsedDeviceId: getPrimaryDeviceId(u) || null,
      createdAt: u.createdAt || Date.now(),
      lastLogin: u.lastLogin || u.lastActive || u.createdAt || Date.now()
    }));
  };

  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportJSON = (list: UserRecord[], scopeLabel: 'filtered' | 'all') => {
    const rows = buildExportRecords(list);
    const filename = `bingo777_users_${scopeLabel}_${new Date().toISOString().slice(0, 10)}.json`;
    triggerDownload(JSON.stringify(rows, null, 2), filename, 'application/json');
    showToast(`Exported ${rows.length} users to ${filename}`, 'success');
  };

  const handleExportCSV = (list: UserRecord[], scopeLabel: 'filtered' | 'all') => {
    const rows = buildExportRecords(list);
    const headers = [
      'uid',
      'phone',
      'name',
      'wallet',
      'totalDeposit',
      'totalWithdraw',
      'role',
      'isAdmin',
      'isBanned',
      'deviceName',
      'boundDeviceId',
      'lastUsedDeviceId',
      'createdAt',
      'lastLogin'
    ];
    const escapeCsv = (val: any): string => {
      if (val === null || val === undefined) return '';
      const str = String(val);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const csvLines = [
      headers.join(','),
      ...rows.map((r) => headers.map((h) => escapeCsv((r as any)[h])).join(','))
    ];
    const filename = `bingo777_users_${scopeLabel}_${new Date().toISOString().slice(0, 10)}.csv`;
    triggerDownload(csvLines.join('\n'), filename, 'text/csv;charset=utf-8;');
    showToast(`Exported ${rows.length} users to ${filename}`, 'success');
  };

  const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          current += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          current += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          result.push(current);
          current = '';
        } else {
          current += ch;
        }
      }
    }
    result.push(current);
    return result;
  };

  const handleImportUsersFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);

    try {
      const text = await file.text();
      let importedItems: Array<Record<string, any>> = [];

      if (file.name.toLowerCase().endsWith('.json') || text.trim().startsWith('[') || text.trim().startsWith('{')) {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          importedItems = parsed;
        } else if (parsed && typeof parsed === 'object') {
          if (Array.isArray(parsed.users)) {
            importedItems = parsed.users;
          } else {
            importedItems = Object.entries(parsed).map(([k, v]: [string, any]) =>
              typeof v === 'object' && v ? { uid: k, ...v } : { uid: k }
            );
          }
        }
      } else {
        // Parse CSV
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        if (lines.length >= 2) {
          const headers = parseCsvLine(lines[0]).map((h) => h.trim());
          for (let i = 1; i < lines.length; i++) {
            const cols = parseCsvLine(lines[i]);
            const obj: Record<string, any> = {};
            headers.forEach((h, idx) => {
              obj[h] = cols[idx] !== undefined ? cols[idx].trim() : '';
            });
            importedItems.push(obj);
          }
        }
      }

      if (importedItems.length === 0) {
        showToast('No valid user records found in uploaded file.', 'error');
        return;
      }

      // Fetch current users snapshot from RTDB so existing Admin roles (isAdmin: true) are strictly preserved
      let existingRtdbUsers: Record<string, any> = {};
      try {
        const snap = await rtdbGet(rtdbRef(rtdb, 'users'));
        if (snap.exists() && snap.val() && typeof snap.val() === 'object') {
          existingRtdbUsers = snap.val();
        }
      } catch {}

      let mergedCount = 0;
      for (const item of importedItems) {
        const uid = String(item.uid || '').trim();
        const phone = String(item.phone || '').replace(/\D/g, '').slice(-10);
        if (!uid && !phone) continue;

        const resolvedUid = uid || `usr_${phone}`;
        const existingLocal = store.getUser(resolvedUid);
        const existingCloud = existingRtdbUsers[resolvedUid] || {};

        const isMasterImportPhone = store.isMasterAdminPhone(phone || existingCloud.phone || existingLocal?.phone);

        // Strictly preserve existing Admin roles so no Admin is ever demoted during import
        const wasAlreadyAdmin = Boolean(
          isMasterImportPhone ||
            existingCloud.isAdmin === true ||
            existingCloud.role === 'admin' ||
            existingCloud.role === 'master_admin' ||
            existingLocal?.isAdmin === true ||
            existingLocal?.role === 'admin' ||
            existingLocal?.role === 'master_admin'
        );

        const importedIsAdmin =
          wasAlreadyAdmin ||
          item.isAdmin === true ||
          item.isAdmin === 'true' ||
          item.role === 'admin' ||
          item.role === 'master_admin';

        const importedRole = isMasterImportPhone
          ? 'master_admin'
          : wasAlreadyAdmin
          ? existingCloud.role === 'master_admin' || existingLocal?.role === 'master_admin'
            ? 'master_admin'
            : 'admin'
          : importedIsAdmin
          ? 'admin'
          : 'user';

        const walletVal = Number(
          item.wallet !== undefined && item.wallet !== ''
            ? item.wallet
            : item.balance !== undefined && item.balance !== ''
            ? item.balance
            : existingCloud.wallet ?? existingCloud.balance ?? existingLocal?.balance ?? 0
        );

        const totalDepVal = Number(
          item.totalDeposit !== undefined && item.totalDeposit !== ''
            ? item.totalDeposit
            : existingCloud.totalDeposit ?? existingLocal?.totalDeposit ?? 0
        );

        const totalWitVal = Number(
          item.totalWithdraw !== undefined && item.totalWithdraw !== ''
            ? item.totalWithdraw
            : existingCloud.totalWithdraw ?? existingLocal?.totalWithdraw ?? 0
        );

        const isBannedVal =
          item.isBanned === true ||
          item.isBanned === 'true' ||
          item.status === 'banned' ||
          item.status === 'blocked';

        const nameVal =
          item.name ||
          item.username ||
          existingCloud.name ||
          existingCloud.username ||
          existingLocal?.username ||
          `Player_${resolvedUid.slice(-4)}`;

        const payload: Record<string, any> = {
          uid: resolvedUid,
          phone: phone || existingCloud.phone || existingLocal?.phone || '',
          name: nameVal,
          username: nameVal,
          wallet: Math.max(0, walletVal),
          balance: Math.max(0, walletVal),
          totalDeposit: Math.max(0, totalDepVal),
          totalDeposited: Math.max(0, totalDepVal),
          totalWithdraw: Math.max(0, totalWitVal),
          totalWithdrawn: Math.max(0, totalWitVal),
          role: importedRole,
          isAdmin: importedIsAdmin,
          isBanned: isBannedVal,
          status: isBannedVal ? 'banned' : 'active',
          boundDeviceId:
            existingCloud.boundDeviceId ??
            (item.boundDeviceId && item.boundDeviceId !== 'null' ? item.boundDeviceId : null),
          lastUsedDeviceId:
            item.lastUsedDeviceId && item.lastUsedDeviceId !== 'null'
              ? item.lastUsedDeviceId
              : existingCloud.lastUsedDeviceId || '',
          createdAt: Number(item.createdAt) || existingCloud.createdAt || existingLocal?.createdAt || Date.now(),
          lastLogin: Number(item.lastLogin) || existingCloud.lastLogin || existingLocal?.lastLogin || Date.now(),
          updatedAt: Date.now()
        };

        await rtdbUpdate(rtdbRef(rtdb, `users/${resolvedUid}`), payload).catch(() => {});
        store.updateUserFromFirestore({ ...payload, uid: resolvedUid });
        mergedCount++;
      }

      showToast(
        `✅ Safely imported & merged ${mergedCount} user records into Firebase (all Admin roles preserved)!`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Failed to parse import file. Ensure valid JSON or CSV.', 'error');
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const selectedUser = selectedUserUid ? usersMap[selectedUserUid] || null : null;
  const adminUsersList = store.getAdminUsers();
  const maxAdminSlots = 5;

  const handleCreateManualUser = (e: React.FormEvent) => {
    e.preventDefault();
    const res = store.createManualUser(
      {
        username: newUsername,
        phone: newPhone,
        password: newPassword.trim() || '123456',
        vipLevel: newVip,
        initialBalance: newBalance,
        reason: 'Created via + Add Manual User in Admin Console'
      },
      adminId
    );
    if (res.success && res.user) {
      showToast(
        `Created user ${res.user.username} (${res.user.uid}) | Password: ${res.user.passwordHash}`,
        'success'
      );
      setShowAddUserModal(false);
      setNewUsername('');
      setNewPhone('');
      setNewPassword('123456');
      setNewBalance(0);
      setNewVip(1);
    } else {
      showToast(res.error || 'Failed to create user', 'error');
    }
  };

  const handleExecuteBalanceAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawTarget = walletEditTargetUser || selectedUser;
    const target = rawTarget ? usersMap[rawTarget.uid] || store.getUser(rawTarget.uid) || rawTarget : null;
    if (!target || !balanceModalMode) return;
    const cleanInputAmount = Number(adjustAmount);
    if (!Number.isFinite(cleanInputAmount) || cleanInputAmount < 0 || (balanceModalMode !== 'set' && cleanInputAmount <= 0)) {
      showToast('Please enter a valid amount', 'error');
      return;
    }
    const reasonText = adjustReason.trim() || 'Admin wallet update';

    const currentBal = getUserWallet(target);
    if (balanceModalMode === 'debit' && cleanInputAmount > currentBal) {
      showToast(`Cannot deduct ₹${cleanInputAmount} (Available: ₹${currentBal.toFixed(2)})`, 'error');
      return;
    }

    const nextWallet =
      balanceModalMode === 'set'
        ? Math.max(0, Math.round(cleanInputAmount * 100) / 100)
        : balanceModalMode === 'credit'
        ? Math.max(0, Math.round((currentBal + cleanInputAmount) * 100) / 100)
        : Math.max(0, Math.round((currentBal - cleanInputAmount) * 100) / 100);

    const res = store.setUserExactBalance(target.uid, nextWallet, reasonText, adminId);
    if (res.success) {
      const nowTs = Date.now();
      await rtdbUpdate(rtdbRef(rtdb, `users/${target.uid}`), {
        wallet: nextWallet,
        balance: nextWallet,
        updatedAt: nowTs
      }).catch(() => {});
      const updatedUser = store.getUser(target.uid);
      if (updatedUser) {
        await firebaseSync.pushUserToFirestore(updatedUser).catch(() => {});
      }
      if (res.delta !== 0) {
        await apiClient.adjustBalance(target.uid, res.delta, reasonText, adminId, tokenToUse).catch(() => {});
      }
      showToast(
        `✅ Updated wallet for ${target.name || target.username} to ₹${nextWallet.toLocaleString('en-IN', {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2
        })}`,
        'success'
      );
      setBalanceModalMode(null);
      setWalletEditTargetUser(null);
      setAdjustReason('');
    } else {
      showToast(res.error || 'Failed to update wallet balance', 'error');
    }
  };

  const openEditUserModal = (u: UserRecord) => {
    setEditUsername(u.name || u.username);
    setEditPhone(u.phone);
    setEditPassword(u.passwordHash || '');
    setEditReferralCode(u.referralCode || '');
    setEditVip(u.vipLevel);
    setEditStatus(u.status);
    setEditReason('Updated profile & credentials via Edit User');
    setShowEditModal(true);
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    const res = store.updateUserProfile(
      selectedUser.uid,
      {
        username: editUsername,
        phone: editPhone,
        password: editPassword.trim() || undefined,
        referralCode: editReferralCode.trim() || undefined,
        vipLevel: editVip,
        status: editStatus,
        reason: editReason || 'Admin profile edit'
      },
      adminId
    );
    if (res.success) {
      await rtdbUpdate(rtdbRef(rtdb, `users/${selectedUser.uid}`), {
        name: editUsername,
        username: editUsername,
        phone: editPhone,
        vipLevel: editVip,
        status: editStatus,
        isBanned: editStatus === 'banned' || editStatus === 'blocked',
        updatedAt: Date.now()
      }).catch(() => {});
      if (res.user) {
        await firebaseSync.pushUserToFirestore(res.user).catch(() => {});
      }
      await apiClient
        .updateUserStatus(selectedUser.uid, editStatus, editReason || 'Admin edit', adminId, tokenToUse)
        .catch(() => {});
      showToast(`Updated profile & password for ${selectedUser.uid}`, 'success');
      setShowEditModal(false);
    } else {
      showToast(res.error || 'Failed to update user', 'error');
    }
  };

  const handleConfirmBanToggle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    if (store.isMasterAdminPhone(selectedUser.phone) || selectedUser.role === 'master_admin') {
      showToast('Primary Super Admins (7088961883 & 9012634797) cannot be banned.', 'error');
      return;
    }
    const nextStatus = selectedUser.status === 'active' ? 'banned' : 'active';
    const nextBanned = nextStatus === 'banned';
    const reason =
      banReason.trim() ||
      (nextStatus === 'banned' ? 'Account banned by Master Admin' : 'Account unbanned by Master Admin');

    const ok = store.toggleUserStatus(selectedUser.uid, nextStatus, reason, adminId);
    if (ok) {
      await rtdbUpdate(rtdbRef(rtdb, `users/${selectedUser.uid}`), {
        isBanned: nextBanned,
        status: nextStatus,
        updatedAt: Date.now()
      }).catch(() => {});
      const updatedUser = store.getUser(selectedUser.uid);
      if (updatedUser) {
        await firebaseSync.pushUserToFirestore(updatedUser).catch(() => {});
      }
      await apiClient.updateUserStatus(selectedUser.uid, nextStatus, reason, adminId, tokenToUse).catch(() => {});
      showToast(
        `User ${selectedUser.uid} is now ${nextStatus.toUpperCase()}`,
        nextStatus === 'active' ? 'success' : 'info'
      );
      setShowBanModal(false);
      setBanReason('');
    }
  };

  const handleCompleteUserDelete = async (targetUser: UserRecord) => {
    if (!targetUser || !targetUser.uid) return;
    if (store.isMasterAdminPhone(targetUser.phone) || targetUser.role === 'master_admin') {
      showToast('Primary Super Admins (7088961883 & 9012634797) cannot be deleted.', 'error');
      return;
    }
    setIsHardDeleting(true);

    const uid = targetUser.uid;
    const phone = targetUser.phone;
    const username = targetUser.username;

    setLocalDeletedUids((prev) => new Set([...prev, uid]));
    if (selectedUserUid === uid) {
      setSelectedUserUid(null);
    }
    setConfirmDeleteUser(null);

    try {
      store.hardDeleteUser(uid, adminId, 'Permanently deleted by Master Admin');
      await apiClient.hardDeleteUser(uid, adminId, tokenToUse, phone).catch((err) => {
        console.warn('Backend hard-delete error:', err);
      });
      await firebaseSync.hardDeleteUserFromFirebase(uid, phone).catch((err) => {
        console.warn('FirebaseSync purge error:', err);
      });
      showToast(
        `User ${username} (${uid}) permanently deleted and wiped from all databases and Auth.`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Error occurred during complete user deletion', 'error');
    } finally {
      setIsHardDeleting(false);
    }
  };

  const activeWalletTarget = walletEditTargetUser
    ? usersMap[walletEditTargetUser.uid] || walletEditTargetUser
    : selectedUser;

  // ============================================================================
  // UNIFIED RENDER: USER DETAILS SUB-SCREEN OR MAIN USER LIST + SHARED MODALS
  // ============================================================================
  return (
    <div className="space-y-2.5">
      {selectedUser ? (() => {
        const totalUserDeposits = getUserTotalDeposit(selectedUser);
        const totalUserWithdrawals = getUserTotalWithdraw(selectedUser);
        const userTransactions = store.getTransactions(selectedUser.uid);
        const userBets = store.getLiveBets().filter((b) => b.uid === selectedUser.uid);
        const userReferralEntries = store.getReferralHistoryForUser(selectedUser.uid, false);
        const userReferrals = userReferralEntries;
        const uplineRecord = store.getReferralByReferred(selectedUser.uid);
        const uplineUser = selectedUser.referredBy
          ? usersMap[selectedUser.referredBy]
          : uplineRecord?.referrerUid
          ? usersMap[uplineRecord.referrerUid]
          : undefined;
        const devicesList = Object.values(selectedUser.devices || {});
        const selectedIsAdmin = isUserAdmin(selectedUser);

        return (
          <div className="space-y-4">
            {/* Sub-screen Back Bar */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setSelectedUserUid(null);
              setActiveDrillDown('none');
            }}
            className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-slate-900 font-bold text-xs flex items-center space-x-1.5 shadow-sm transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to User Management</span>
          </button>
          <span className="font-mono text-xs text-slate-500">UID: {selectedUser.uid}</span>
        </div>

        {/* 1. Top User Identity Card + Login Credentials & Password Management */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-sm space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center space-x-3.5 min-w-0">
              <div className="w-14 h-14 rounded-full bg-blue-100 text-[#2563EB] flex items-center justify-center shrink-0">
                <User className="w-8 h-8" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-black text-slate-900 text-base sm:text-lg truncate">
                    {selectedUser.uid}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      !isUserBanned(selectedUser)
                        ? 'bg-emerald-500 text-white'
                        : 'bg-rose-500 text-white'
                    }`}
                  >
                    {!isUserBanned(selectedUser) ? 'Active' : 'Banned'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-indigo-100 text-indigo-800">
                    VIP {selectedUser.vipLevel}
                  </span>
                  {selectedIsAdmin && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500 text-slate-950 shadow-sm">
                      👑 ADMIN
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-700 font-semibold mt-0.5">
                  {selectedUser.name || selectedUser.username} · +91 {selectedUser.phone}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Joined: {formatDateTime(selectedUser.createdAt)} · Last Active:{' '}
                  {formatDateTime(selectedUser.lastLogin || selectedUser.lastActive)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveDrillDown('bonus');
                  setTimeout(() => {
                    bonusSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 50);
                }}
                className="px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center space-x-1.5 shadow-sm"
              >
                <Users className="w-3.5 h-3.5" />
                <span>
                  Referrals ({userReferralEntries.length})
                  {userReferralEntries.length > 0
                    ? ` · ✓${userReferralEntries.filter((e) => e.hasDeposited).length}/✗${userReferralEntries.filter((e) => !e.hasDeposited).length}`
                    : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => openEditUserModal(selectedUser)}
                className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center space-x-1.5 shadow-sm"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Full Edit</span>
              </button>
            </div>
          </div>

          {/* User Login Credentials */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Mobile Number</span>
                  <span className="font-mono font-black text-slate-900 text-xs">+91 {selectedUser.phone}</span>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(selectedUser.phone, 'Mobile Number')}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
                  title="Copy Phone"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-amber-700 flex items-center space-x-1">
                    <Key className="w-3 h-3" />
                    <span>Login Password</span>
                  </span>
                  <span className="font-mono font-black text-slate-950 text-sm">
                    {selectedUser.passwordHash || 'Not Set'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(selectedUser.passwordHash || '', 'Password')}
                  className="p-1.5 rounded-lg bg-amber-200/70 hover:bg-amber-300 text-amber-900"
                  title="Copy Password"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Actual Login Device ({store.getUserAssociatedDevices(selectedUser).length} Recorded)
                  </span>
                  <span className="font-mono font-black text-blue-700 text-xs block">
                    📱 {getUserDeviceLabel(selectedUser)}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    ID: {selectedUser.boundDeviceId || getPrimaryDeviceId(selectedUser) || 'Unbound'}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDevicesModalUserUid(selectedUser.uid);
                    }}
                    className="px-2 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] flex items-center space-x-1"
                    title="View All Associated Devices"
                  >
                    <Smartphone className="w-3 h-3" />
                    <span>View Devices</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `${getUserDeviceLabel(selectedUser)} (${selectedUser.boundDeviceId || getPrimaryDeviceId(selectedUser) || 'Unbound'})`,
                        'Login Device'
                      )
                    }
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
                    title="Copy Device Info"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Instant Password Change Row */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                placeholder="Enter new password to change..."
                value={quickNewPassword}
                onChange={(e) => setQuickNewPassword(e.target.value)}
                className="flex-1 min-w-[160px] bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!quickNewPassword.trim()) {
                    showToast('Please enter a new password first', 'error');
                    return;
                  }
                  const res = store.updateUserProfile(
                    selectedUser.uid,
                    {
                      password: quickNewPassword.trim(),
                      reason: 'Password updated by Admin'
                    },
                    adminId
                  );
                  if (res.success) {
                    await rtdbUpdate(rtdbRef(rtdb, `users/${selectedUser.uid}`), {
                      passwordHash: quickNewPassword.trim(),
                      updatedAt: Date.now()
                    }).catch(() => {});
                    showToast(
                      `Password updated to "${quickNewPassword.trim()}" for ${selectedUser.username}!`,
                      'success'
                    );
                    setQuickNewPassword('');
                  }
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs flex items-center space-x-1.5 shadow-sm transition shrink-0"
              >
                <Key className="w-3.5 h-3.5" />
                <span>Update Password</span>
              </button>
            </div>
          </div>
        </div>

        {/* 1B. Admin Selection & Device Binding Control Card */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div>
              <div className="flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-600" />
                <span className="font-bold text-xs sm:text-sm text-slate-900">
                  Admin Access & Device Binding ({adminUsersList.length}/{maxAdminSlots} Admins)
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Promoting to Admin sets <code className="font-mono">boundDeviceId: null</code> and binds their persistent device on first Admin Panel login.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => handleQuickResetDeviceLock(selectedUser, e)}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center space-x-1.5 transition"
              >
                <Unlock className="w-3.5 h-3.5 text-amber-600" />
                <span>Reset Device Lock 🔓</span>
              </button>
              <button
                type="button"
                onClick={(e) => handleQuickToggleAdmin(selectedUser, e)}
                className={`px-3.5 py-2 rounded-xl font-bold text-xs shadow-sm transition shrink-0 ${
                  selectedIsAdmin
                    ? 'bg-rose-100 hover:bg-rose-200 text-rose-700 border border-rose-200'
                    : 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                }`}
              >
                {selectedIsAdmin ? 'Remove Admin Role 👑' : 'Make Admin 👑'}
              </button>
            </div>
          </div>
        </div>

        {/* 2. Wallet Balance Card with Add / Deduct / Set Buttons */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-sm flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-2xl bg-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-sm">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs text-slate-500 font-medium">Wallet Balance</div>
              <div className="font-mono font-black text-xl sm:text-2xl text-slate-900 tabular-nums">
                ₹{getUserWallet(selectedUser).toLocaleString('en-IN', {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 2
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setWalletEditTargetUser(selectedUser);
                setBalanceModalMode('credit');
                setAdjustAmount(500);
                setAdjustReason('');
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shadow-sm transition active:scale-95"
            >
              + Add
            </button>
            <button
              type="button"
              onClick={() => {
                setWalletEditTargetUser(selectedUser);
                setBalanceModalMode('debit');
                setAdjustAmount(100);
                setAdjustReason('');
              }}
              className="px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs shadow-sm transition active:scale-95"
            >
              - Deduct
            </button>
            <button
              type="button"
              onClick={() => {
                setWalletEditTargetUser(selectedUser);
                setBalanceModalMode('set');
                setAdjustAmount(getUserWallet(selectedUser));
                setAdjustReason('');
              }}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition active:scale-95"
            >
              ✏️ Set
            </button>
          </div>
        </div>

        {/* 3. 2x2 Summary Metrics Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-sm flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <ArrowDownCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 font-medium">Total Deposits</div>
              <div className="font-mono font-black text-base text-slate-900 tabular-nums truncate">
                ₹{totalUserDeposits.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-sm flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <ArrowUpCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 font-medium">Total Withdrawals</div>
              <div className="font-mono font-black text-base text-slate-900 tabular-nums truncate">
                ₹{totalUserWithdrawals.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-sm flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 font-medium">Total Bets</div>
              <div className="font-mono font-black text-base text-slate-900 tabular-nums">
                {selectedUser.totalBetsCount}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-sm flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 font-medium">Total Win</div>
              <div className="font-mono font-black text-base text-slate-900 tabular-nums truncate">
                ₹{selectedUser.totalWonAmount.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>

        {/* 4. Interactive Drill-Down Navigation Rows */}
        <div className="space-y-2">
          {(
            [
              {
                id: 'transactions',
                label: 'Transaction History',
                count: userTransactions.length,
                icon: FileSpreadsheet,
                iconColor: 'text-blue-600 bg-blue-50'
              },
              {
                id: 'bets',
                label: 'Bet History',
                count: userBets.length,
                icon: ShieldCheck,
                iconColor: 'text-amber-600 bg-amber-50'
              },
              {
                id: 'bonus',
                label:
                  userReferrals.length > 0
                    ? `Bonus & Referral · Invited ${userReferrals.length} (✓${userReferrals.filter((r) => r.hasDeposited).length} Dep / ✗${userReferrals.filter((r) => !r.hasDeposited).length} No Dep)`
                    : 'Bonus & Referral',
                count: userReferrals.length,
                icon: Gift,
                iconColor: 'text-orange-600 bg-orange-50'
              },
              {
                id: 'login',
                label: 'Login & Device History',
                count: devicesList.length,
                icon: Clock,
                iconColor: 'text-amber-600 bg-amber-50'
              },
              {
                id: 'settings',
                label: 'Account Settings & Hard Delete',
                count: undefined,
                icon: Settings,
                iconColor: 'text-blue-600 bg-blue-50'
              }
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isOpen = activeDrillDown === item.id;
            return (
              <div
                key={item.id}
                ref={item.id === 'bonus' ? bonusSectionRef : undefined}
                className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setActiveDrillDown(isOpen ? 'none' : item.id)}
                  className="w-full p-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition"
                >
                  <div className="flex items-center space-x-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${item.iconColor}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="font-bold text-slate-800 text-xs sm:text-sm">
                      {item.label} {item.id !== 'bonus' && item.count !== undefined ? `(${item.count})` : ''}
                    </span>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-90' : ''}`}
                  />
                </button>

                {isOpen && (
                  <div className="p-3.5 bg-slate-50 border-t border-slate-100 space-y-2 max-h-64 overflow-y-auto text-xs">
                    {item.id === 'transactions' &&
                      (userTransactions.length === 0 ? (
                        <div className="text-slate-400 py-3 text-center">
                          No wallet transactions for this user.
                        </div>
                      ) : (
                        userTransactions.map((tx) => (
                          <div
                            key={tx.id}
                            className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between"
                          >
                            <div>
                              <div className="font-bold text-slate-800">{tx.description}</div>
                              <div className="text-[11px] text-slate-400 font-mono">
                                {formatDateTime(tx.timestamp)}
                              </div>
                            </div>
                            <div
                              className={`font-mono font-bold tabular-nums ${
                                tx.category === 'credit' ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {tx.category === 'credit' ? '+' : '-'}₹{tx.amount.toFixed(2)}
                            </div>
                          </div>
                        ))
                      ))}

                    {item.id === 'bets' &&
                      (userBets.length === 0 ? (
                        <div className="text-slate-400 py-3 text-center">
                          No recent bets recorded in active session.
                        </div>
                      ) : (
                        userBets.map((b) => (
                          <div
                            key={b.betId}
                            className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-slate-800 truncate">
                                Period {b.roundPeriod} · Pick: {b.betValue.toUpperCase()}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {b.gameType.toUpperCase()} · Stake: ₹{b.amount} ({b.multiplier}x)
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  b.status === 'won'
                                    ? 'bg-emerald-500 text-white'
                                    : b.status === 'lost'
                                    ? 'bg-rose-500 text-white'
                                    : 'bg-amber-500 text-white'
                                }`}
                              >
                                {b.status} {b.actualPayout > 0 ? `(+₹${b.actualPayout})` : ''}
                              </span>
                              <button
                                type="button"
                                onClick={() => openEditUserBetModal(b)}
                                className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-600 transition"
                                title="Edit Bet"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeletingUserBet(b);
                                  setDeleteBetReverseWallet(true);
                                  setDeleteBetReason('');
                                }}
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 transition"
                                title="Delete Bet"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      ))}

                    {item.id === 'bonus' && (() => {
                      const depCount = userReferralEntries.filter((e) => e.hasDeposited).length;
                      const notDepCount = userReferralEntries.length - depCount;
                      const depVol = userReferralEntries.reduce((s, e) => s + (e.totalDepositedAmount || 0), 0);
                      const bonusCreditedTotal = userReferralEntries.reduce(
                        (s, e) => s + (e.creditedDirectBonus || 0),
                        0
                      );
                      const refQuery = accountRefSearch.trim().toLowerCase();
                      const filteredAccountRefs = userReferralEntries.filter((e) => {
                        if (accountRefDepositFilter === 'deposited' && !e.hasDeposited) return false;
                        if (accountRefDepositFilter === 'not_deposited' && e.hasDeposited) return false;
                        if (!refQuery) return true;
                        return (
                          e.referredUsername.toLowerCase().includes(refQuery) ||
                          e.referredUid.toLowerCase().includes(refQuery) ||
                          (e.referredPhone || '').toLowerCase().includes(refQuery)
                        );
                      });
                      const tokenForReview = masterToken || localStorage.getItem('bingo777_master_admin_token') || '';

                      return (
                        <div className="space-y-2.5 text-slate-700">
                          <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                            <span>Referral Code:</span>
                            <div className="flex items-center gap-1.5">
                              <strong className="font-mono text-blue-600">
                                {selectedUser.referralCode || 'N/A'}
                              </strong>
                              {selectedUser.referralCode && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await copyToClipboard(selectedUser.referralCode || '');
                                    showToast(`Copied code ${selectedUser.referralCode}`, 'info');
                                  }}
                                  className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600"
                                  title="Copy referral code"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
                            <span>Referred By (Upline):</span>
                            {uplineUser ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedUserUid(uplineUser.uid);
                                  setAccountRefDepositFilter('all');
                                  setAccountRefSearch('');
                                  setActiveDrillDown('bonus');
                                }}
                                className="font-mono font-bold text-blue-600 hover:underline"
                              >
                                {uplineUser.name || uplineUser.username} (#{uplineUser.uid}) &rarr;
                              </button>
                            ) : (
                              <strong className="font-mono text-slate-900">
                                {selectedUser.referredByCode
                                  ? `Code: ${selectedUser.referredByCode}`
                                  : 'Direct Signup'}
                              </strong>
                            )}
                          </div>

                          <div className="flex justify-between p-2 rounded-lg bg-white border border-slate-200">
                            <span>Signup Bonus Status:</span>
                            <strong>
                              {selectedUser.signupBonusStatus === 'credited' || selectedUser.signupBonusClaimed
                                ? `Credited (₹${selectedUser.signupBonusAmount || 200})`
                                : `Pending (₹${selectedUser.signupBonusPending || selectedUser.signupBonusAmount || 0})`}
                            </strong>
                          </div>

                          {/* 5-Card Account Referral & Deposit Summary */}
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-1">
                            <div className="p-2 rounded-lg bg-white border border-slate-200 text-center">
                              <div className="text-[10px] text-slate-500 font-bold">Total Referred</div>
                              <div className="font-mono font-black text-slate-900">{userReferralEntries.length}</div>
                            </div>
                            <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-center">
                              <div className="text-[10px] text-emerald-700 font-bold">Deposited ✓</div>
                              <div className="font-mono font-black text-emerald-700">{depCount}</div>
                            </div>
                            <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-center">
                              <div className="text-[10px] text-rose-700 font-bold">Not Deposited ✗</div>
                              <div className="font-mono font-black text-rose-700">{notDepCount}</div>
                            </div>
                            <div className="p-2 rounded-lg bg-blue-50 border border-blue-200 text-center">
                              <div className="text-[10px] text-blue-700 font-bold">Deposit Volume</div>
                              <div className="font-mono font-black text-blue-700">₹{depVol.toLocaleString('en-IN')}</div>
                            </div>
                            <div className="col-span-2 sm:col-span-1 p-2 rounded-lg bg-amber-50 border border-amber-200 text-center">
                              <div className="text-[10px] text-amber-800 font-bold">Bonus Earned</div>
                              <div className="font-mono font-black text-amber-700">₹{bonusCreditedTotal.toLocaleString('en-IN')}</div>
                            </div>
                          </div>

                          {/* Account Referral Filters & Search */}
                          {userReferralEntries.length > 0 && (
                            <div className="flex flex-col sm:flex-row gap-1.5 pt-1">
                              <div className="relative flex-1">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
                                <input
                                  type="text"
                                  value={accountRefSearch}
                                  onChange={(e) => setAccountRefSearch(e.target.value)}
                                  placeholder="Search referred player name, UID, phone..."
                                  className="w-full bg-white border border-slate-200 rounded-lg pl-8 pr-2.5 py-1.5 text-[11px] text-slate-800 focus:outline-none focus:border-blue-500"
                                />
                              </div>
                              <div className="flex flex-wrap items-center gap-1">
                                {([
                                  { id: 'all', label: `All (${userReferralEntries.length})` },
                                  { id: 'deposited', label: `Deposited ✓ (${depCount})` },
                                  { id: 'not_deposited', label: `Not Dep ✗ (${notDepCount})` }
                                ] as const).map((pill) => (
                                  <button
                                    key={pill.id}
                                    type="button"
                                    onClick={() => setAccountRefDepositFilter(pill.id)}
                                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition ${
                                      accountRefDepositFilter === pill.id
                                        ? pill.id === 'deposited'
                                          ? 'bg-emerald-600 text-white border-emerald-600'
                                          : pill.id === 'not_deposited'
                                          ? 'bg-rose-600 text-white border-rose-600'
                                          : 'bg-blue-600 text-white border-blue-600'
                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                    }`}
                                  >
                                    {pill.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {userReferralEntries.length === 0 ? (
                            <div className="text-slate-400 py-3 text-center">
                              This user has not invited any players yet.
                            </div>
                          ) : filteredAccountRefs.length === 0 ? (
                            <div className="text-slate-400 py-3 text-center">
                              No invited players match this deposit filter or search.
                            </div>
                          ) : (
                            <div className="space-y-1.5 pt-1 max-h-96 overflow-y-auto pr-0.5">
                              {filteredAccountRefs.map((entry) => {
                                const isCredited = entry.directBonusStatus === 'credited';
                                const isRejected = entry.directBonusStatus === 'rejected';
                                return (
                                  <div
                                    key={entry.referredUid}
                                    className="p-2.5 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0 space-y-0.5">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="font-bold text-slate-900 truncate">
                                          {entry.referredUsername}
                                        </span>
                                        <span className="font-mono text-[10px] text-slate-500">
                                          #{entry.referredUid}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setSelectedUserUid(entry.referredUid);
                                            setAccountRefDepositFilter('all');
                                            setAccountRefSearch('');
                                            setActiveDrillDown('none');
                                          }}
                                          className="px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[10px] border border-blue-200 transition"
                                        >
                                          Open Account &rarr;
                                        </button>
                                      </div>
                                      <div className="text-[10px] text-slate-500 font-mono">
                                        +91 {entry.referredPhone || 'N/A'} · Joined {formatDateTime(entry.registeredAt)}
                                      </div>
                                      {entry.hasDeposited && (
                                        <div className="text-[10px] text-emerald-700 font-semibold">
                                          {entry.depositCount} approved deposit{entry.depositCount > 1 ? 's' : ''}
                                          {entry.firstDepositAt ? ` · 1st Dep: ${formatDateTime(entry.firstDepositAt)}` : ''}
                                        </div>
                                      )}
                                    </div>
                                    <div className="flex flex-col sm:items-end gap-1 shrink-0">
                                      {entry.hasDeposited ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                                          <CheckCircle2 className="w-3 h-3" />
                                          Deposited ₹{entry.totalDepositedAmount.toLocaleString('en-IN')} ✓
                                        </span>
                                      ) : entry.pendingDepositAmount > 0 ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200">
                                          <Clock className="w-3 h-3" />
                                          Reviewing ₹{entry.pendingDepositAmount.toLocaleString('en-IN')}
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                                          <XCircle className="w-3 h-3" />
                                          Not Deposited ✗
                                        </span>
                                      )}

                                      <div className="flex items-center gap-1.5">
                                        {isCredited ? (
                                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                            Bonus Credited ₹{entry.directBonusAmount} ✓
                                          </span>
                                        ) : isRejected ? (
                                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                            Bonus Rejected
                                          </span>
                                        ) : (
                                          <>
                                            <span className="text-[10px] text-amber-700 font-semibold">
                                              {entry.hasDeposited
                                                ? `Pending Credit ₹${entry.directBonusAmount}`
                                                : `Awaiting 1st Deposit (₹${entry.directBonusAmount})`}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={async () => {
                                                const res = store.adminApproveReferral(
                                                  entry.referral.id,
                                                  adminId,
                                                  'Credited from Admin User Account Referral Panel'
                                                );
                                                await apiClient
                                                  .reviewReferral(
                                                    entry.referral.id,
                                                    'approve',
                                                    'Credited from Admin User Account Referral Panel',
                                                    adminId,
                                                    tokenForReview
                                                  )
                                                  .catch(() => {});
                                                if (res.success) {
                                                  showToast(
                                                    `₹${entry.directBonusAmount} referral bonus credited to ${selectedUser.username}!`,
                                                    'success'
                                                  );
                                                } else {
                                                  showToast(res.error || 'Could not credit bonus', 'error');
                                                }
                                              }}
                                              className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] transition"
                                            >
                                              Credit ₹{entry.directBonusAmount}
                                            </button>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {item.id === 'login' && (
                      <div className="space-y-1.5 text-slate-700">
                        <div className="flex justify-between p-2 rounded-lg bg-white border border-slate-200">
                          <span>Bound Admin Device ID:</span>
                          <strong className="font-mono text-amber-700">
                            {selectedUser.boundDeviceId || 'None (Will bind on next login)'}
                          </strong>
                        </div>
                        <div className="flex justify-between p-2 rounded-lg bg-white border border-slate-200">
                          <span>Last Used Device ID:</span>
                          <strong className="font-mono text-slate-900">
                            {selectedUser.lastUsedDeviceId || getPrimaryDeviceId(selectedUser) || 'N/A'}
                          </strong>
                        </div>
                        <div className="flex justify-between p-2 rounded-lg bg-white border border-slate-200">
                          <span>Registration Device ID:</span>
                          <strong className="font-mono text-slate-900">
                            {selectedUser.registrationDeviceId || getPrimaryDeviceId(selectedUser) || 'N/A'}
                          </strong>
                        </div>
                      </div>
                    )}

                    {item.id === 'settings' && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openEditUserModal(selectedUser)}
                          className="px-3 py-2 rounded-xl bg-blue-600 text-white font-bold text-xs"
                        >
                          Edit Profile & VIP Tier
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUser(selectedUser)}
                          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-bold text-xs flex items-center space-x-1.5 shadow-md shadow-rose-600/30 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete User (Permanent Hard-Delete)</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Primary Action Buttons */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={() => setShowBanModal(true)}
            className="py-3.5 rounded-2xl bg-[#EF4444] hover:bg-rose-600 text-white font-bold text-sm shadow-md flex items-center justify-center space-x-2 transition active:scale-[0.99]"
          >
            <Ban className="w-4 h-4" />
            <span>{!isUserBanned(selectedUser) ? 'Ban User' : 'Unban User'}</span>
          </button>

          <button
            type="button"
            onClick={() => openEditUserModal(selectedUser)}
            className="py-3.5 rounded-2xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-sm shadow-md flex items-center justify-center space-x-2 transition active:scale-[0.99]"
          >
            <Edit3 className="w-4 h-4" />
            <span>Edit User</span>
          </button>
        </div>

        {/* Edit User Modal */}
        {showEditModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
            <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-5 shadow-2xl space-y-4 text-slate-900">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="font-bold text-base text-slate-900">Edit User — {selectedUser.uid}</h3>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="text-slate-400 hover:text-slate-700 font-bold"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSaveEditUser} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1 block">Name / Username</label>
                  <input
                    type="text"
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-900"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 mb-1 block">Phone (10 digits)</label>
                    <input
                      type="text"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 font-mono text-xs font-bold text-slate-900"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-amber-700 mb-1 block">Login Password</label>
                    <input
                      type="text"
                      placeholder="Set / Change Password"
                      value={editPassword}
                      onChange={(e) => setEditPassword(e.target.value)}
                      className="w-full bg-amber-50/70 border border-amber-200 rounded-xl px-3.5 py-2 font-mono text-xs font-black text-slate-950"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 mb-1 block">VIP Level</label>
                    <select
                      value={editVip}
                      onChange={(e) => setEditVip(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900"
                    >
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
                        <option key={v} value={v}>
                          VIP {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 mb-1 block">Account Status</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as UserRecord['status'])}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900"
                    >
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                      <option value="banned">Banned</option>
                      <option value="deactivated">Deactivated</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 mb-1 block">Referral Code</label>
                    <input
                      type="text"
                      value={editReferralCode}
                      onChange={(e) => setEditReferralCode(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 font-mono text-xs font-bold text-slate-900"
                    />
                  </div>
                </div>
                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-xs shadow-md"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Ban / Unban Modal */}
        {showBanModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
            <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-5 shadow-2xl space-y-4 text-slate-900">
              <h3 className="font-bold text-base text-slate-900">
                {!isUserBanned(selectedUser)
                  ? `Ban User ${selectedUser.uid}?`
                  : `Unban User ${selectedUser.uid}?`}
              </h3>
              <form onSubmit={handleConfirmBanToggle} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1 block">
                    Administrative Reason *
                  </label>
                  <input
                    type="text"
                    placeholder="Enter reason for audit log..."
                    value={banReason}
                    onChange={(e) => setBanReason(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900"
                    required
                  />
                </div>
                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowBanModal(false)}
                    className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md"
                  >
                    Confirm
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
          </div>
        );
      })() : (
        <div className="space-y-2.5">
          {/* 1. COMPACT TOP SEARCH + SORT + QUICK TOOLBAR */}
      <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Instant Search Bar by Username, Phone Number, UID, or Device Name */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-amber-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by Username, Phone, UID, or Device (Samsung, Vivo...)"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700/90 rounded-lg pl-8 pr-16 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
            {searchTerm && (
              <div className="absolute right-2 top-1.5 flex items-center space-x-1">
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono font-bold text-[9px]">
                  {filteredAndSortedUsers.length}
                </span>
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="p-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white"
                  title="Clear search"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          {/* Compact Sort Select */}
          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5">
            <ArrowUpDown className="w-3 h-3 text-amber-400 mr-1 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="bg-transparent text-[11px] font-bold text-slate-200 focus:outline-none"
            >
              <option value="newest" className="bg-slate-900">Newest</option>
              <option value="wallet_desc" className="bg-slate-900">Wallet: High</option>
              <option value="wallet_asc" className="bg-slate-900">Wallet: Low</option>
              <option value="recent_active" className="bg-slate-900">Active</option>
              <option value="highest_deposit" className="bg-slate-900">Top Deposit</option>
              <option value="oldest" className="bg-slate-900">Oldest</option>
            </select>
          </div>

          {/* Toggle Advanced Date & Export/Import Drawer */}
          <button
            type="button"
            onClick={() => setShowAdvancedFilters((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center space-x-1 border transition ${
              showAdvancedFilters || datePreset !== 'all'
                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
            }`}
            title="Date Filters & CSV/JSON Export"
          >
            <Filter className="w-3 h-3" />
            <span>Filters & CSV</span>
          </button>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={handleForceFirebaseSync}
            disabled={isSyncingFirebase}
            className="p-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 transition"
            title="Sync Firebase Users"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingFirebase ? 'animate-spin' : ''}`} />
          </button>

          {/* Add User Button */}
          <button
            type="button"
            onClick={() => setShowAddUserModal(true)}
            className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] flex items-center space-x-1 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>

        {/* Single Sleek Horizontal Filter Pill Bar */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-0.5">
          {(
            [
              { id: 'all', mode: 'role', label: `All (${counts.all})` },
              { id: 'referrers', mode: 'fraud', label: `🤝 Referrers (${counts.referrers})` },
              { id: 'online', mode: 'role', label: `🟢 Online (${counts.online})` },
              { id: 'admins', mode: 'role', label: `👑 Admins (${counts.admins})` },
              { id: 'vip_deposited', mode: 'fraud', label: `💎 Deposited (${counts.vip_deposited})` },
              { id: 'free_bonus', mode: 'fraud', label: `🎁 Free (${counts.free_bonus})` },
              { id: 'low_balance', mode: 'fraud', label: `📉 Low ₹ (${counts.low_balance})` },
              { id: 'duplicate_device', mode: 'fraud', label: `⚠️ Dup (${counts.duplicate_device})` },
              { id: 'banned', mode: 'role', label: `🚫 Banned (${counts.banned})` }
            ] as const
          ).map((pill) => {
            const isActive =
              pill.mode === 'role'
                ? roleStatusFilter === pill.id && (pill.id !== 'all' || fraudWalletFilter === 'all')
                : fraudWalletFilter === pill.id;

            return (
              <button
                key={`${pill.mode}_${pill.id}`}
                type="button"
                onClick={() => {
                  if (pill.id === 'all') {
                    setRoleStatusFilter('all');
                    setFraudWalletFilter('all');
                  } else if (pill.mode === 'role') {
                    setRoleStatusFilter(pill.id as RoleStatusFilter);
                    setFraudWalletFilter('all');
                  } else {
                    setRoleStatusFilter('all');
                    setFraudWalletFilter(pill.id as FraudWalletFilter);
                  }
                }}
                className={`px-2 py-1 rounded-md text-[10px] font-bold whitespace-nowrap transition ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 font-black'
                    : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
          {(roleStatusFilter !== 'all' || fraudWalletFilter !== 'all' || datePreset !== 'all' || searchTerm) && (
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="px-2 py-1 rounded-md text-[10px] font-bold text-rose-300 bg-rose-500/15 hover:bg-rose-500/25 whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </div>

        {/* Collapsible Date Range & CSV/JSON Export/Import Drawer */}
        {showAdvancedFilters && (
          <div className="pt-2 border-t border-slate-800 space-y-2 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1">
                <Calendar className="w-3 h-3 text-amber-400" />
                <select
                  value={dateFilterMode}
                  onChange={(e) => setDateFilterMode(e.target.value as DateFilterMode)}
                  className="bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-[10px] font-bold text-amber-300"
                >
                  <option value="createdAt">Joined Date</option>
                  <option value="lastLogin">Last Active</option>
                </select>
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'today', label: 'Today' },
                    { id: 'yesterday', label: 'Yesterday' },
                    { id: 'last7', label: '7D' },
                    { id: 'last30', label: '30D' }
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setDatePreset(preset.id);
                      setCustomFromDate('');
                      setCustomToDate('');
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      datePreset === preset.id
                        ? 'bg-emerald-500 text-slate-950 font-black'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 text-[10px]">
                <input
                  type="date"
                  value={customFromDate}
                  onChange={(e) => {
                    setCustomFromDate(e.target.value);
                    setDatePreset('custom');
                  }}
                  className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] text-slate-200 font-mono"
                />
                <span className="text-slate-500">-</span>
                <input
                  type="date"
                  value={customToDate}
                  onChange={(e) => {
                    setCustomToDate(e.target.value);
                    setDatePreset('custom');
                  }}
                  className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] text-slate-200 font-mono"
                />
              </div>
            </div>

            {/* Export / Import Row */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-800/80">
              <span className="text-[10px] text-slate-400">
                Showing <strong className="text-amber-300">{filteredAndSortedUsers.length}</strong> of {users.length} users
              </span>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleExportCSV(filteredAndSortedUsers, 'filtered')}
                  className="px-2 py-1 rounded bg-emerald-600 text-white font-bold text-[10px] flex items-center space-x-1"
                >
                  <Download className="w-2.5 h-2.5" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportJSON(filteredAndSortedUsers, 'filtered')}
                  className="px-2 py-1 rounded bg-sky-600 text-white font-bold text-[10px] flex items-center space-x-1"
                >
                  <Download className="w-2.5 h-2.5" />
                  <span>JSON</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.csv,application/json,text/csv"
                  onChange={handleImportUsersFile}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isImporting}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2 py-1 rounded bg-amber-500 text-slate-950 font-black text-[10px] flex items-center space-x-1"
                >
                  <Upload className="w-2.5 h-2.5" />
                  <span>{isImporting ? '...' : 'Import'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. CLEAN, COMPACT USER LIST TABLE / ROWS */}
      <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden shadow-md">
        {/* Compact Table Header */}
        <div className="px-3 py-2 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <span>Users · Phone · Device ({filteredAndSortedUsers.length})</span>
          <div className="flex items-center space-x-6">
            <span>Wallet / D·W</span>
            <span className="hidden sm:inline">Quick Actions</span>
          </div>
        </div>

        {filteredAndSortedUsers.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs space-y-2">
            <div>No users found matching &ldquo;{searchTerm || 'active filters'}&rdquo;.</div>
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {filteredAndSortedUsers.map((u) => {
              const uIsAdmin = isUserAdmin(u);
              const uIsBanned = isUserBanned(u);
              const uIsOnline = isUserOnlineNow(u);
              const uWallet = getUserWallet(u);
              const uTotalDep = getUserTotalDeposit(u);
              const uTotalWit = getUserTotalWithdraw(u);
              const isDupDevice = duplicateDeviceUidSet.has(u.uid);
              const uDeviceName = getUserDeviceLabel(u);

              return (
                <div
                  key={u.uid}
                  onClick={() => setSelectedUserUid(u.uid)}
                  className={`px-2.5 sm:px-3 py-2 hover:bg-slate-800/60 cursor-pointer flex items-center justify-between gap-2 transition ${
                    isDupDevice ? 'bg-rose-950/20' : ''
                  }`}
                >
                  {/* Left: Compact Avatar + Name/UID + Phone/Password/Login Device Name */}
                  <div className="flex items-center space-x-2 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                          uIsAdmin
                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                            : uIsBanned
                            ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                            : 'bg-slate-800 text-sky-400 border border-slate-700'
                        }`}
                      >
                        {uIsAdmin ? <Crown className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                      </div>
                      {uIsOnline && (
                        <span
                          className="w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-slate-900 absolute -bottom-0.5 -right-0.5"
                          title="Online"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      {/* Row Line 1: Name, UID, Tiny Status Indicators */}
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-slate-100 text-xs truncate max-w-[100px] sm:max-w-[160px]">
                          {u.name || u.username}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          #{u.uid}
                        </span>
                        {uIsAdmin && (
                          <span className="px-1 py-0.2 rounded text-[9px] font-black bg-amber-500 text-slate-950 shrink-0">
                            ADMIN
                          </span>
                        )}
                        {uIsBanned ? (
                          <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0">
                            Banned
                          </span>
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" title="Active" />
                        )}
                        {uTotalDep > 0 && (
                          <span className="text-[10px] shrink-0" title="VIP Depositor">💎</span>
                        )}
                        {isDupDevice && (
                          <span className="text-[10px] text-rose-400 font-bold shrink-0" title="Duplicate Device">
                            ⚠️
                          </span>
                        )}
                      </div>

                      {/* Row Line 2: Phone, Password & Actual Login Device Name + View Devices Trigger + Referral Badge */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-400 mt-0.5">
                        <span className="text-slate-300 font-semibold">{u.phone}</span>
                        <span className="text-amber-300/90">🔑 {u.passwordHash || '—'}</span>
                        {(() => {
                          const refStats = referrerSummaryMap.get(u.uid);
                          const invitedInfo = referredByMap.get(u.uid);
                          return (
                            <>
                              {refStats && refStats.total > 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedUserUid(u.uid);
                                    setAccountRefDepositFilter('all');
                                    setAccountRefSearch('');
                                    setActiveDrillDown('bonus');
                                    setTimeout(() => {
                                      bonusSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                    }, 60);
                                  }}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-500/20 hover:bg-purple-500/35 border border-purple-500/40 text-purple-200 font-sans font-bold text-[9px] transition"
                                  title={`Click to view account referrals: Invited ${refStats.total} | Deposited: ${refStats.deposited} | Not Deposited: ${refStats.notDeposited}`}
                                >
                                  Ref: {refStats.total} (✓{refStats.deposited}/✗{refStats.notDeposited}) &rarr;
                                </button>
                              )}
                              {invitedInfo && (
                                <span
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded border font-sans font-bold text-[9px] ${
                                    invitedInfo.hasDeposited
                                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                                      : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                                  }`}
                                  title={`Referred by ${invitedInfo.referrerUsername} (#${invitedInfo.referrerUid})`}
                                >
                                  By {invitedInfo.referrerUsername}:{' '}
                                  {invitedInfo.hasDeposited
                                    ? `Dep ₹${invitedInfo.totalDepositedAmount.toLocaleString('en-IN')} ✓`
                                    : 'No Dep ✗'}
                                </span>
                              )}
                            </>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDevicesModalUserUid(u.uid);
                          }}
                          className="inline-flex items-center space-x-0.5 px-1.5 py-0.2 rounded bg-sky-500/15 hover:bg-sky-500/30 border border-sky-500/30 text-sky-300 font-sans font-bold text-[9px] truncate max-w-[155px] sm:max-w-none transition"
                          title={`Click to view device history (${uDeviceName})`}
                        >
                          <Smartphone className="w-2.5 h-2.5 mr-0.5 shrink-0 text-sky-400" />
                          <span className="truncate">{uDeviceName}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right: Compact Balance + View Devices Button + Small Icon Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right leading-tight">
                      <div className="font-mono font-black text-xs text-emerald-400 tabular-nums">
                        ₹{uWallet.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                      </div>
                      <div className="font-mono text-[9px] text-slate-400 tabular-nums">
                        <span className="text-sky-400">D:{uTotalDep}</span> · <span className="text-rose-400">W:{uTotalWit}</span>
                      </div>
                    </div>

                    {/* Compact Small Icon Buttons */}
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => {
                          setDevicesModalUserUid(u.uid);
                        }}
                        className="h-6 sm:h-7 px-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/30 border border-sky-500/30 text-sky-300 font-bold text-[10px] flex items-center space-x-1 transition"
                        title="View Associated Devices History"
                      >
                        <Smartphone className="w-3 h-3 shrink-0 text-sky-400" />
                        <span className="hidden md:inline">View Devices</span>
                        <span className="font-mono text-[9px] bg-sky-500/20 px-1 rounded">
                          {store.getUserAssociatedDevices(u).length}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setWalletEditTargetUser(u);
                          setBalanceModalMode('set');
                          setAdjustAmount(uWallet);
                          setAdjustReason('Quick Wallet Edit');
                        }}
                        className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-blue-500/15 hover:bg-blue-500/30 border border-blue-500/30 text-blue-400 flex items-center justify-center transition"
                        title="Edit Wallet"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleQuickToggleAdmin(u, e)}
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg border flex items-center justify-center transition ${
                          uIsAdmin
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-800 hover:bg-amber-500/20 border-slate-700 text-slate-400 hover:text-amber-300'
                        }`}
                        title={uIsAdmin ? 'Remove Admin' : 'Make Admin'}
                      >
                        <Crown className="w-3 h-3" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleQuickResetDeviceLock(u, e)}
                        className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-400 flex items-center justify-center transition"
                        title="Reset Device Lock"
                      >
                        <Unlock className="w-3 h-3" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleQuickToggleBan(u, e)}
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg border flex items-center justify-center transition ${
                          uIsBanned
                            ? 'bg-emerald-600 text-white border-emerald-500'
                            : 'bg-rose-500/15 hover:bg-rose-500/30 border-rose-500/30 text-rose-400'
                        }`}
                        title={uIsBanned ? 'Unban User' : 'Ban User'}
                      >
                        <Ban className="w-3 h-3" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setConfirmDeleteUser(u)}
                        className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-slate-800 hover:bg-rose-600/30 border border-slate-700 hover:border-rose-500/40 text-slate-400 hover:text-rose-400 flex items-center justify-center transition"
                        title="Delete User"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Archived User Backups if any */}
      {deletedBackups.length > 0 && (
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2">
          <h4 className="font-bold text-slate-800 text-xs">
            Archived User Backups ({deletedBackups.length})
          </h4>
          {deletedBackups.map((bk) => (
            <div
              key={bk.uid}
              className="flex items-center justify-between text-xs p-2 rounded-xl bg-slate-50"
            >
              <span>
                {bk.username} ({bk.uid}) · ₹{bk.balance.toFixed(0)}
              </span>
              <button
                type="button"
                onClick={() => {
                  const res = store.restoreDeletedUser(bk.uid, adminId);
                  if (res.success) showToast(`Restored ${bk.username}`, 'success');
                }}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-xs flex items-center space-x-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restore</span>
              </button>
            </div>
          ))}
        </div>
      )}
        </div>
      )}

      {/* Quick Wallet Edit Modal (Set / Add / Deduct) */}
      {balanceModalMode && activeWalletTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-5 shadow-2xl space-y-4 text-slate-900">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                Edit Wallet ✏️ — {activeWalletTarget.name || activeWalletTarget.username} ({activeWalletTarget.uid})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setBalanceModalMode(null);
                  setWalletEditTargetUser(null);
                }}
                className="text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setBalanceModalMode('set');
                  setAdjustAmount(getUserWallet(activeWalletTarget));
                }}
                className={`py-2 rounded-lg transition ${
                  balanceModalMode === 'set' ? 'bg-blue-600 text-white' : 'text-slate-600'
                }`}
              >
                Set Exact Balance
              </button>
              <button
                type="button"
                onClick={() => {
                  setBalanceModalMode('credit');
                  setAdjustAmount(500);
                }}
                className={`py-2 rounded-lg transition ${
                  balanceModalMode === 'credit' ? 'bg-emerald-600 text-white' : 'text-slate-600'
                }`}
              >
                + Add Funds
              </button>
              <button
                type="button"
                onClick={() => {
                  setBalanceModalMode('debit');
                  setAdjustAmount(100);
                }}
                className={`py-2 rounded-lg transition ${
                  balanceModalMode === 'debit' ? 'bg-rose-600 text-white' : 'text-slate-600'
                }`}
              >
                - Deduct Funds
              </button>
            </div>

            <form onSubmit={handleExecuteBalanceAdjustment} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">
                  {balanceModalMode === 'set' ? 'New Wallet Balance (₹)' : 'Amount (₹)'}
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 font-mono font-bold text-base text-slate-900"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">
                  Audit Note / Reason
                </label>
                <input
                  type="text"
                  placeholder="e.g. Manual VIP bonus / Balance update"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900"
                />
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setBalanceModalMode(null);
                    setWalletEditTargetUser(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md"
                >
                  Save Wallet Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Bet Modal */}
      {editingUserBet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-5 shadow-2xl space-y-4 text-slate-900 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  Edit Bet — {editingUserBet.username || editingUserBet.uid}
                </h3>
                <p className="text-[11px] text-slate-500 font-mono">
                  Period {editingUserBet.roundPeriod} · {editingUserBet.betId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUserBet(null)}
                className="text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveUserBetEdit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1 block">Category</label>
                  <select
                    value={editBetType}
                    onChange={(e) => setEditBetType(e.target.value as LiveBet['betType'])}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900"
                  >
                    <option value="color">Color</option>
                    <option value="size">Big / Small</option>
                    <option value="number">Number (0-9)</option>
                    <option value="dragon_tiger">Dragon Tiger</option>
                    <option value="k3_sum">K3 Sum</option>
                    <option value="k3_dice">K3 Dice</option>
                    <option value="5d_digit">5D Digit</option>
                    <option value="crash_multiplier">Crash Multiplier</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1 block">Pick / Selection</label>
                  <input
                    type="text"
                    value={editBetValue}
                    onChange={(e) => setEditBetValue(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1 block">Stake Amount (₹)</label>
                  <input
                    type="number"
                    min={1}
                    step="any"
                    value={editBetAmount}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setEditBetAmount(val);
                      const pot = Math.round(val * editBetMultiplier * 100) / 100;
                      setEditBetPotential(pot);
                      if (editBetStatus === 'won') setEditBetActualPayout(pot);
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono font-bold text-xs text-slate-900"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1 block">Multiplier (x)</label>
                  <input
                    type="number"
                    min={0.1}
                    step="0.1"
                    value={editBetMultiplier}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setEditBetMultiplier(val);
                      const pot = Math.round(editBetAmount * val * 100) / 100;
                      setEditBetPotential(pot);
                      if (editBetStatus === 'won') setEditBetActualPayout(pot);
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono font-bold text-xs text-slate-900"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1 block">Status</label>
                  <select
                    value={editBetStatus}
                    onChange={(e) => {
                      const st = e.target.value as LiveBet['status'];
                      setEditBetStatus(st);
                      if (st === 'lost' || st === 'pending') {
                        setEditBetActualPayout(0);
                      } else if (st === 'won' && editBetActualPayout <= 0) {
                        setEditBetActualPayout(editBetPotential || Math.round(editBetAmount * editBetMultiplier * 100) / 100);
                      }
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900"
                  >
                    <option value="pending">Pending</option>
                    <option value="won">Won</option>
                    <option value="lost">Lost</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1 block">Potential (₹)</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={editBetPotential}
                    onChange={(e) => setEditBetPotential(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 font-mono font-bold text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1 block">Actual Payout (₹)</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={editBetActualPayout}
                    disabled={editBetStatus === 'lost'}
                    onChange={(e) => setEditBetActualPayout(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 font-mono font-bold text-xs text-emerald-700 disabled:opacity-50"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editBetAdjustWallet}
                  onChange={(e) => setEditBetAdjustWallet(e.target.checked)}
                  className="mt-0.5 rounded accent-blue-600"
                />
                <div className="text-xs">
                  <div className="font-bold text-slate-800">Sync difference to User Wallet</div>
                  <div className="text-slate-500 text-[11px]">
                    {editBetAdjustWallet
                      ? userBetEditWalletDelta === 0
                        ? 'No net wallet change.'
                        : userBetEditWalletDelta > 0
                        ? `User wallet credited +₹${userBetEditWalletDelta.toFixed(2)}`
                        : `User wallet debited -₹${Math.abs(userBetEditWalletDelta).toFixed(2)}`
                      : 'Edit bet record only (wallet untouched).'}
                  </div>
                </div>
              </label>

              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">Audit Reason</label>
                <input
                  type="text"
                  placeholder="Optional note for editing bet"
                  value={editBetReason}
                  onChange={(e) => setEditBetReason(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUserBet(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md"
                >
                  Save Bet Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete User Bet Confirmation Modal */}
      {deletingUserBet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white border border-rose-200 rounded-3xl p-5 shadow-2xl space-y-4 text-slate-900">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-base text-rose-700">Delete User Bet?</h3>
                <p className="text-[11px] text-slate-500 font-mono">
                  Period {deletingUserBet.roundPeriod} · Pick {deletingUserBet.betValue.toUpperCase()} · ₹{deletingUserBet.amount}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeletingUserBet(null)}
                className="text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={deleteBetReverseWallet}
                onChange={(e) => setDeleteBetReverseWallet(e.target.checked)}
                className="mt-0.5 rounded accent-rose-600"
              />
              <div className="text-xs">
                <div className="font-bold text-slate-800">Reverse Bet Wallet Impact</div>
                <div className="text-slate-500 text-[11px]">
                  {deleteBetReverseWallet
                    ? userBetDeleteWalletDelta >= 0
                      ? `Refunds +₹${userBetDeleteWalletDelta.toFixed(2)} stake to user wallet.`
                      : `Deducts -₹${Math.abs(userBetDeleteWalletDelta).toFixed(2)} net win payout from user wallet.`
                    : 'Delete record only without modifying wallet balance.'}
                </div>
              </div>
            </label>

            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1 block">Reason (optional)</label>
              <input
                type="text"
                placeholder="e.g. Cancelled invalid bet"
                value={deleteBetReason}
                onChange={(e) => setDeleteBetReason(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900"
              />
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDeletingUserBet(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteUserBet}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md"
              >
                Delete Bet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Manual User Modal */}
      {showAddUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-5 shadow-2xl space-y-4 text-slate-900">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Add Manual User</h3>
              <button
                type="button"
                onClick={() => setShowAddUserModal(false)}
                className="text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateManualUser} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1 block">
                  Full Name / Username
                </label>
                <input
                  type="text"
                  placeholder="e.g. Rahul Sharma"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-900"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1 block">
                    Mobile Number (10 digits)
                  </label>
                  <input
                    type="tel"
                    placeholder="9876543210"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 font-mono text-xs font-bold text-slate-900"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-amber-700 mb-1 block">
                    Login Password
                  </label>
                  <input
                    type="text"
                    placeholder="123456"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-amber-50/70 border border-amber-200 rounded-xl px-3.5 py-2 font-mono text-xs font-black text-slate-950"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1 block">
                    Opening Balance (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newBalance}
                    onChange={(e) => setNewBalance(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 font-mono text-xs font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1 block">VIP Tier</label>
                  <select
                    value={newVip}
                    onChange={(e) => setNewVip(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-900"
                  >
                    {[1, 2, 3, 4, 5].map((v) => (
                      <option key={v} value={v}>
                        VIP {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-xs shadow-md"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Permanent Hard-Delete Confirmation Modal */}
      {confirmDeleteUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white border-2 border-rose-500 rounded-3xl p-5 shadow-2xl space-y-4 text-slate-900 overflow-hidden">
            <div className="flex items-center space-x-3 text-rose-600 pb-3 border-b border-rose-100">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="font-black text-base text-slate-900">Permanent Hard-Delete User</h3>
                <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wider">
                  Irreversible Action
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-600">UID:</span>
                <span className="font-mono font-black text-slate-900">{confirmDeleteUser.uid}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600">Username:</span>
                <span className="font-bold text-slate-900">
                  {confirmDeleteUser.name || confirmDeleteUser.username}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600">Mobile Phone:</span>
                <span className="font-mono font-bold text-slate-900">+91 {confirmDeleteUser.phone}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600">Wallet Balance:</span>
                <span className="font-mono font-black text-rose-700">
                  ₹{getUserWallet(confirmDeleteUser).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                disabled={isHardDeleting}
                onClick={() => setConfirmDeleteUser(null)}
                className="flex-1 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isHardDeleting}
                onClick={() => handleCompleteUserDelete(confirmDeleteUser)}
                className="flex-1 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-black text-xs shadow-lg shadow-rose-600/30 flex items-center justify-center space-x-1.5 transition disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isHardDeleting ? 'Deleting Permanently...' : 'Confirm Hard Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW DEVICES HISTORY MODAL */}
      {devicesModalUserUid && (() => {
        const modalUser = store.getUser(devicesModalUserUid);
        if (!modalUser) return null;
        const associatedDevices: DeviceRecord[] = store.getUserAssociatedDevices(modalUser);

        const handleBindSpecificDevice = async (devId: string) => {
          try {
            await rtdbUpdate(rtdbRef(rtdb, `users/${modalUser.uid}`), {
              boundDeviceId: devId,
              lastUsedDeviceId: devId,
              updatedAt: Date.now()
            });
            store.updateUserFromFirestore({
              uid: modalUser.uid,
              boundDeviceId: devId,
              lastUsedDeviceId: devId
            });
            showToast(`Bound user ${modalUser.username} to device ${devId}`, 'success');
          } catch {
            showToast('Failed to bind device', 'error');
          }
        };

        const handleRemoveDeviceFromHistory = async (devId: string) => {
          try {
            const nextDevices = { ...(modalUser.devices || {}) };
            delete nextDevices[devId];
            const patch: Record<string, any> = {
              devices: nextDevices,
              updatedAt: Date.now()
            };
            if (modalUser.boundDeviceId === devId) patch.boundDeviceId = null;
            if (modalUser.lastUsedDeviceId === devId) {
              const remaining = Object.keys(nextDevices)[0] || null;
              patch.lastUsedDeviceId = remaining;
            }
            await rtdbUpdate(rtdbRef(rtdb, `users/${modalUser.uid}`), patch);
            store.updateUserFromFirestore({
              uid: modalUser.uid,
              ...patch
            });
            showToast(`Removed device ${devId} from user history`, 'info');
          } catch {
            showToast('Failed to remove device entry', 'error');
          }
        };

        return (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: 'spring', stiffness: 350, damping: 27 }}
              className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-4 text-slate-100 max-h-[90vh] flex flex-col overflow-hidden"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800 shrink-0">
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-black text-sm sm:text-base text-white truncate">
                        {modalUser.name || modalUser.username} (#{modalUser.uid})
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                        📱 {getUserDeviceLabel(modalUser)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                      +91 {modalUser.phone} · Bound ID: {modalUser.boundDeviceId || 'Unbound'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDevicesModalUserUid(null)}
                  className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Content Body */}
              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-[11px]">
                  <div className="text-slate-300">
                    Showing <strong>only actual devices</strong> where this user logged in ({associatedDevices.length}).
                  </div>
                  {modalUser.boundDeviceId && (
                    <button
                      type="button"
                      onClick={(e) => handleQuickResetDeviceLock(modalUser, e)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 font-bold text-[10px] flex items-center space-x-1"
                    >
                      <Unlock className="w-3 h-3" />
                      <span>Reset Bound Device Lock</span>
                    </button>
                  )}
                </div>

                {associatedDevices.length === 0 ? (
                  <div className="p-8 text-center rounded-2xl bg-slate-950 border border-slate-800 text-slate-400 text-xs">
                    No login device recorded for this user yet. Their real device ID &amp; model will appear automatically as soon as they log in.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {associatedDevices.map((dev, idx) => {
                      const isCurrentUsed = modalUser.lastUsedDeviceId === dev.deviceId || idx === 0;
                      const isBound = modalUser.boundDeviceId === dev.deviceId;
                      const isRegDevice = modalUser.registrationDeviceId === dev.deviceId;

                      // Check if any other users share this exact deviceId
                      const otherUsersSharing = users.filter(
                        (other) =>
                          other.uid !== modalUser.uid &&
                          (other.lastUsedDeviceId === dev.deviceId ||
                            other.boundDeviceId === dev.deviceId ||
                            other.registrationDeviceId === dev.deviceId ||
                            Boolean(other.devices?.[dev.deviceId]))
                      );

                      return (
                        <div
                          key={dev.deviceId}
                          className={`p-3 rounded-2xl border space-y-2 ${
                            isCurrentUsed
                              ? 'bg-sky-950/25 border-sky-500/40'
                              : 'bg-slate-950/80 border-slate-800'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-xs sm:text-sm text-white flex items-center gap-1">
                                  <Smartphone className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                  <span>{dev.deviceName || dev.deviceModel || 'Logged-in Device'}</span>
                                </span>
                                {isCurrentUsed && (
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                    Active Login Device
                                  </span>
                                )}
                                {isBound && (
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                    🔒 Bound Lock
                                  </span>
                                )}
                                {isRegDevice && (
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                    Signup Device
                                  </span>
                                )}
                                {otherUsersSharing.length > 0 && (
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                    ⚠️ Shared with {otherUsersSharing.length} other account(s)
                                  </span>
                                )}
                              </div>

                              {/* Device ID with Copy */}
                              <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-300">
                                <span className="text-slate-500">Device ID:</span>
                                <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-sky-300 font-bold">
                                  {dev.deviceId}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => copyText(dev.deviceId, 'Device ID')}
                                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                                  title="Copy Device ID"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            {/* Per-Device Quick Actions */}
                            <div className="flex items-center gap-1.5 shrink-0">
                              {!isBound ? (
                                <button
                                  type="button"
                                  onClick={() => handleBindSpecificDevice(dev.deviceId)}
                                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold text-[10px] flex items-center space-x-1 transition"
                                  title="Bind User Account to This Device ID"
                                >
                                  <Lock className="w-3 h-3" />
                                  <span>Bind Device</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => handleQuickResetDeviceLock(modalUser, e)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold text-[10px] flex items-center space-x-1 transition"
                                >
                                  <Unlock className="w-3 h-3" />
                                  <span>Unbind</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveDeviceFromHistory(dev.deviceId)}
                                className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 transition"
                                title="Remove Device from History"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          {/* Timestamps & Hardware Specs */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[10px]">
                            <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800/80">
                              <span className="text-slate-500 uppercase font-bold block">
                                Last Login Timestamp
                              </span>
                              <span className="font-mono font-bold text-emerald-400">
                                {formatDateTime(dev.lastUsedAt || modalUser.lastLogin)}
                              </span>
                            </div>
                            <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800/80">
                              <span className="text-slate-500 uppercase font-bold block">
                                First Login / Registered
                              </span>
                              <span className="font-mono font-bold text-slate-200">
                                {formatDateTime(dev.registeredAt || modalUser.createdAt)}
                              </span>
                            </div>
                            <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800/80">
                              <span className="text-slate-500 uppercase font-bold block">
                                OS · Browser · Screen
                              </span>
                              <span className="font-mono font-bold text-sky-300">
                                {dev.osVersion || dev.os || 'Android'} · {dev.browser || 'Chrome'}
                                {dev.screenResolution ? ` · ${dev.screenResolution}` : ''}
                              </span>
                            </div>
                          </div>

                          {dev.userAgent && (
                            <div className="text-[9px] font-mono text-slate-500 truncate px-1" title={dev.userAgent}>
                              UA: {dev.userAgent}
                            </div>
                          )}

                          {otherUsersSharing.length > 0 && (
                            <div className="p-2 rounded-xl bg-rose-950/40 border border-rose-500/30 text-[10px] text-rose-200">
                              <span className="font-bold">Also logged in on this Device ID: </span>
                              {otherUsersSharing.map((o) => `${o.name || o.username} (#${o.uid} · ${o.phone})`).join(', ')}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        );
      })()}
    </div>
  );
};
