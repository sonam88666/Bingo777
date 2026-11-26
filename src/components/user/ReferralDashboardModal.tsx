import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Copy, 
  Share2, 
  Gift, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  TrendingUp, 
  ShieldCheck, 
  Award,
  XCircle,
  Sparkles,
  Layers,
  Wallet,
  Zap,
  Calculator,
  ArrowUpRight,
  History,
  Search,
  IndianRupee
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { motion } from 'motion/react';
import { UserRecord, ReferralRecord, AdminSettings, MlmDashboardData, ReferralHistoryEntry } from '../../types';
import { store } from '../../services/store';
import { apiClient } from '../../services/apiClient';
import { useToast } from '../common/Toast';
import { copyToClipboard } from '../../utils/clipboard';

interface ReferralDashboardModalProps {
  user: UserRecord;
  onClose: () => void;
  onOpenDeposit?: () => void;
}

export const ReferralDashboardModal: React.FC<ReferralDashboardModalProps> = ({
  user,
  onClose,
  onOpenDeposit
}) => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'mlm_hub' | 'referral_history' | 'direct_bonus'>('mlm_hub');
  const [selectedTierFilter, setSelectedTierFilter] = useState<'all' | 1 | 2 | 3>('all');
  const [teamDepositFilter, setTeamDepositFilter] = useState<'all' | 'deposited' | 'not_deposited'>('all');
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'deposited' | 'not_deposited' | 'pending_payout'>('all');
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [isClaimingMlm, setIsClaimingMlm] = useState(false);

  // Interactive MLM Calculator state
  const [calcL1Count, setCalcL1Count] = useState<number>(10);
  const [calcDailyTurnover, setCalcDailyTurnover] = useState<number>(2000);

  const [mlmData, setMlmData] = useState<MlmDashboardData>(() => store.getMlmDashboardData(user.uid));
  const adminSettings: AdminSettings = store.getAdminSettings();
  const [referrals, setReferrals] = useState<ReferralRecord[]>(() => store.getUserReferrals(user.uid));
  const [referralHistory, setReferralHistory] = useState<ReferralHistoryEntry[]>(() =>
    store.getReferralHistoryForUser(user.uid, true)
  );
  const [pendingMlmTxAmount, setPendingMlmTxAmount] = useState<number>(() =>
    store.getUserPendingMlmTransactionAmount(user.uid)
  );

  useEffect(() => {
    store.bindPendingReferrals();
    setMlmData(store.getMlmDashboardData(user.uid));
    setReferrals(store.getUserReferrals(user.uid));
    setReferralHistory(store.getReferralHistoryForUser(user.uid, true));
    setPendingMlmTxAmount(store.getUserPendingMlmTransactionAmount(user.uid));
    const unsub = store.subscribe(() => {
      setMlmData(store.getMlmDashboardData(user.uid));
      setReferrals(store.getUserReferrals(user.uid));
      setReferralHistory(store.getReferralHistoryForUser(user.uid, true));
      setPendingMlmTxAmount(store.getUserPendingMlmTransactionAmount(user.uid));
    });
    return () => unsub();
  }, [user.uid]);

  const referralCode = user.referralCode || 'BINGO777';
  const shareUrl = `https://www.bingo777.in/?ref=${encodeURIComponent(referralCode)}`;

  const handleCopyCode = async () => {
    const copied = await copyToClipboard(referralCode);
    showToast(
      copied ? `Referral Code "${referralCode}" copied to clipboard!` : 'Copy not supported on this device',
      copied ? 'info' : 'error'
    );
  };

  const handleCopyLink = async () => {
    await copyToClipboard(shareUrl);
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'VIP Gaming Invite',
          text: `Download & Play using my Refer Code: ${referralCode} to claim your Welcome Bonus!`,
          url: shareUrl
        });
        return;
      } catch {
        // User cancelled share sheet; link is already copied
      }
    }
    showToast(`Referral invite link (${shareUrl}) copied!`, 'info');
  };

  const handleClaimMlmCommission = () => {
    if (mlmData.unclaimedCommission <= 0) {
      showToast('No unclaimed Refer & Earn commission available right now. Invite friends to earn!', 'info');
      return;
    }
    setIsClaimingMlm(true);
    setTimeout(() => {
      const res = store.claimMlmCommission(user.uid);
      setIsClaimingMlm(false);
      if (res.success) {
        confetti({ particleCount: 110, spread: 80, origin: { y: 0.55 } });
        showToast(
          `🎉 ₹${res.claimedAmount?.toFixed(2)} Refer & Earn Commission credited to your main wallet!`,
          'success'
        );
        setMlmData(store.getMlmDashboardData(user.uid));
      } else {
        showToast(res.error || 'Could not claim Refer & Earn commission', 'error');
      }
    }, 300);
  };

  const handleClaimBonus = async (ref: ReferralRecord) => {
    if (ref.status === 'credited') {
      showToast('This referral bonus has already been credited to your wallet.', 'info');
      return;
    }
    if (ref.qualifyingDaysCompleted < adminSettings.referralRequiredDays) {
      showToast(
        `Requires ${adminSettings.referralRequiredDays} qualifying betting days (Current: ${ref.qualifyingDaysCompleted}/${adminSettings.referralRequiredDays})`,
        'error'
      );
      return;
    }

    setClaimingId(ref.id);
    try {
      const serverRes = await apiClient.claimReferral(ref.id, user.uid);
      if (!serverRes.success) {
        showToast(serverRes.error || 'Failed to claim referral bonus from server', 'error');
        setClaimingId(null);
        return;
      }

      store.claimReferralBonus(ref.id, user.uid);
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      showToast(`🎉 ₹${ref.bonusAmount} Referral Bonus successfully credited to your wallet!`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error claiming bonus', 'error');
    } finally {
      setClaimingId(null);
    }
  };

  const totalEarned = referrals
    .filter((r) => r.status === 'credited')
    .reduce((sum, r) => sum + r.bonusAmount, 0);

  const pendingCount = referrals.filter(
    (r) => r.status === 'pending_deposit' || r.status === 'activity_in_progress'
  ).length;

  const l1Rate = Number(adminSettings.mlmLevel1Rate ?? 1.0);
  const l2Rate = Number(adminSettings.mlmLevel2Rate ?? 0.5);
  const l3Rate = Number(adminSettings.mlmLevel3Rate ?? 0.25);

  // Projected MLM Earnings Calculator math (assuming each L1 invites 3 L2, and each L2 invites 3 L3)
  const calcL2Count = calcL1Count * 3;
  const calcL3Count = calcL2Count * 3;
  const projL1Daily = (calcL1Count * calcDailyTurnover * l1Rate) / 100;
  const projL2Daily = (calcL2Count * calcDailyTurnover * l2Rate) / 100;
  const projL3Daily = (calcL3Count * calcDailyTurnover * l3Rate) / 100;
  const projTotalDaily = projL1Daily + projL2Daily + projL3Daily;
  const projTotalMonthly = projTotalDaily * 30;

  const historyByReferredUid = new Map<string, ReferralHistoryEntry>(
    referralHistory.map((item) => [item.referredUid, item])
  );
  const totalDepositedReferrals = referralHistory.filter((i) => i.hasDeposited).length;
  const totalNotDepositedReferrals = referralHistory.length - totalDepositedReferrals;
  const totalReferralDepositVolume =
    Math.round(referralHistory.reduce((s, i) => s + (i.totalDepositedAmount || 0), 0) * 100) / 100;

  const allNetworkMembers = [
    ...mlmData.level1Members,
    ...mlmData.level2Members,
    ...mlmData.level3Members
  ];
  const filteredMembers = allNetworkMembers.filter((m) => {
    if (selectedTierFilter !== 'all' && m.level !== selectedTierFilter) return false;
    const h = historyByReferredUid.get(m.uid);
    const hasDep = Boolean(h?.hasDeposited);
    if (teamDepositFilter === 'deposited' && !hasDep) return false;
    if (teamDepositFilter === 'not_deposited' && hasDep) return false;
    return true;
  });

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 14 }}
        transition={{ type: 'spring', stiffness: 350, damping: 27 }}
        className="w-full max-w-2xl bg-slate-900 border border-amber-500/30 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
      >
        {/* Header Banner */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-indigo-900 via-purple-900 to-amber-700 text-white flex items-center justify-between shadow-lg relative shrink-0 border-b border-amber-400/30">
          <div className="space-y-0.5">
            <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-full inline-flex items-center space-x-1 shadow-sm">
              <Layers className="w-3 h-3" />
              <span>REFER & EARN · ₹{adminSettings.referralBonusAmount} REWARDS HUB</span>
            </span>
            <h3 className="font-brand font-black text-xl sm:text-2xl text-white leading-tight">
              Refer & Earn Partner Center
            </h3>
            <p className="text-xs font-medium text-amber-200/90">
              Invite friends & earn ₹{adminSettings.referralBonusAmount ?? 120} direct bonus + L1 ({l1Rate}%) · L2 ({l2Rate}%) · L3 ({l3Rate}%) team rewards!
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-950/40 hover:bg-slate-950/70 text-white flex items-center justify-center font-bold text-sm shrink-0 border border-white/15"
          >
            ✕
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-3 sm:px-4 pt-3 bg-slate-950 border-b border-slate-800 grid grid-cols-3 gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('mlm_hub')}
            className={`py-2.5 px-2 rounded-t-2xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 border-b-2 transition ${
              activeTab === 'mlm_hub'
                ? 'bg-indigo-950/60 text-amber-300 border-amber-400'
                : 'bg-slate-900/50 text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Commission (L1·L2·L3)</span>
            {mlmData.unclaimedCommission > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-slate-950 text-[9px] font-black shrink-0">
                ₹{mlmData.unclaimedCommission}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('referral_history')}
            className={`py-2.5 px-2 rounded-t-2xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 border-b-2 transition ${
              activeTab === 'referral_history'
                ? 'bg-emerald-950/50 text-emerald-300 border-emerald-400'
                : 'bg-slate-900/50 text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Referral History</span>
            <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-amber-300 text-[9px] font-black shrink-0">
              {referralHistory.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('direct_bonus')}
            className={`py-2.5 px-2 rounded-t-2xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 border-b-2 transition ${
              activeTab === 'direct_bonus'
                ? 'bg-amber-950/40 text-amber-300 border-amber-400'
                : 'bg-slate-900/50 text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            <Gift className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Direct ₹{adminSettings.referralBonusAmount} Bonus</span>
          </button>
        </div>

        {/* Content Scrollable */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Shared Referral Code & Invite Link Bar */}
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-amber-500/30 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-500 block uppercase font-bold">Your Refer Code</span>
                <span className="font-mono font-black text-amber-300 text-base tracking-wider">
                  {referralCode}
                </span>
              </div>
              <button
                onClick={handleCopyCode}
                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center space-x-1 active:scale-95 transition"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <div className="truncate mr-2">
                <span className="text-[10px] text-slate-500 block uppercase font-bold">Refer & Earn Invite Link</span>
                <span className="font-mono text-xs text-slate-300 truncate block">{shareUrl}</span>
              </div>
              <button
                onClick={handleCopyLink}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-black flex items-center space-x-1 active:scale-95 transition shrink-0"
              >
                <Share2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Share</span>
              </button>
            </div>
          </div>

          {/* Live Referral & Deposit Status Strip (Visible Across All Tabs) */}
          <div className="grid grid-cols-4 gap-2 text-center">
            <button
              type="button"
              onClick={() => {
                setHistoryFilter('all');
                setActiveTab('referral_history');
              }}
              className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/40 transition"
            >
              <span className="text-[9px] text-slate-400 uppercase font-bold block">Invited</span>
              <span className="font-mono font-black text-sm text-white">{referralHistory.length}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setHistoryFilter('deposited');
                setActiveTab('referral_history');
              }}
              className="p-2 rounded-xl bg-emerald-950/30 border border-emerald-500/30 hover:border-emerald-400 transition"
            >
              <span className="text-[9px] text-emerald-300 uppercase font-bold block">Deposited ✓</span>
              <span className="font-mono font-black text-sm text-emerald-400">{totalDepositedReferrals}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setHistoryFilter('not_deposited');
                setActiveTab('referral_history');
              }}
              className="p-2 rounded-xl bg-rose-950/30 border border-rose-500/30 hover:border-rose-400 transition"
            >
              <span className="text-[9px] text-rose-300 uppercase font-bold block">No Deposit ✗</span>
              <span className="font-mono font-black text-sm text-rose-400">{totalNotDepositedReferrals}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setHistoryFilter('deposited');
                setActiveTab('referral_history');
              }}
              className="p-2 rounded-xl bg-slate-950 border border-amber-500/30 hover:border-amber-400 transition"
            >
              <span className="text-[9px] text-amber-300 uppercase font-bold block">Dep Volume</span>
              <span className="font-mono font-black text-xs sm:text-sm text-amber-300 truncate block">
                ₹{totalReferralDepositVolume.toLocaleString('en-IN')}
              </span>
            </button>
          </div>

          {activeTab === 'mlm_hub' ? (
            <>
              {/* 1. UNCLAIMED REFER & EARN COMMISSION VAULT & INSTANT WALLET WITHDRAWAL */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-950 via-slate-950 to-emerald-950/60 border-2 border-emerald-500/40 shadow-xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-black uppercase">
                        Refer & Earn Reward Vault
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Today: +₹{(Number(mlmData.todayCommission) || 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-baseline space-x-2">
                      <span className="font-mono font-black text-2xl sm:text-3xl text-emerald-400">
                        ₹{(Number(mlmData.unclaimedCommission) || 0).toFixed(2)}
                      </span>
                      <span className="text-xs text-slate-400 font-semibold">
                        Available to Claim
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Lifetime Earned: <strong className="text-amber-300">₹{(Number(mlmData.lifetimeCommission) || 0).toFixed(2)}</strong> · Total Withdrawn: <strong className="text-slate-200">₹{(Number(mlmData.totalClaimedCommission) || 0).toFixed(2)}</strong>
                    </p>
                  </div>

                  <div className="flex flex-col sm:items-end gap-2">
                    <button
                      type="button"
                      onClick={handleClaimMlmCommission}
                      disabled={isClaimingMlm || mlmData.unclaimedCommission <= 0}
                      className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-500 hover:brightness-105 disabled:opacity-40 text-slate-950 font-black text-xs shadow-lg shadow-emerald-950/60 flex items-center justify-center space-x-1.5 active:scale-95 transition"
                    >
                      <Wallet className="w-4 h-4" />
                      <span>
                        {isClaimingMlm
                          ? 'Transferring...'
                          : `Withdraw ₹${(Number(mlmData.unclaimedCommission) || 0).toFixed(2)} to Main Wallet`}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 2. 3-LEVEL PYRAMID TIER BREAKDOWN CARDS */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* Level 1 */}
                <div className="p-3.5 rounded-2xl bg-slate-950 border border-amber-500/40 space-y-2 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-black text-[10px]">
                      LEVEL 1 · DIRECT
                    </span>
                    <span className="font-mono font-black text-sm text-amber-400">{l1Rate.toFixed(2)}%</span>
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-bold">Members</span>
                      <span className="font-mono font-black text-lg text-white">
                        {mlmData.level1Members.length}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 block uppercase font-bold">Commission</span>
                      <span className="font-mono font-black text-sm text-emerald-400">
                        ₹{mlmData.level1Members.reduce((s, m) => s + (Number(m.commissionGenerated) || 0), 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400 border-t border-slate-800/80 pt-1.5">
                    Friends directly invited by your referral code
                  </p>
                </div>

                {/* Level 2 */}
                <div className="p-3.5 rounded-2xl bg-slate-950 border border-purple-500/40 space-y-2 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-300 font-black text-[10px]">
                      LEVEL 2 · SUB-TEAM
                    </span>
                    <span className="font-mono font-black text-sm text-purple-400">{l2Rate.toFixed(2)}%</span>
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-bold">Members</span>
                      <span className="font-mono font-black text-lg text-white">
                        {mlmData.level2Members.length}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 block uppercase font-bold">Commission</span>
                      <span className="font-mono font-black text-sm text-emerald-400">
                        ₹{mlmData.level2Members.reduce((s, m) => s + (Number(m.commissionGenerated) || 0), 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400 border-t border-slate-800/80 pt-1.5">
                    Players invited by your Level 1 direct team
                  </p>
                </div>

                {/* Level 3 */}
                <div className="p-3.5 rounded-2xl bg-slate-950 border border-sky-500/40 space-y-2 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-300 font-black text-[10px]">
                      LEVEL 3 · NETWORK
                    </span>
                    <span className="font-mono font-black text-sm text-sky-400">{l3Rate.toFixed(2)}%</span>
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-bold">Members</span>
                      <span className="font-mono font-black text-lg text-white">
                        {mlmData.level3Members.length}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 block uppercase font-bold">Commission</span>
                      <span className="font-mono font-black text-sm text-emerald-400">
                        ₹{mlmData.level3Members.reduce((s, m) => s + (Number(m.commissionGenerated) || 0), 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400 border-t border-slate-800/80 pt-1.5">
                    Extended network invited by Level 2 members
                  </p>
                </div>
              </div>

              {/* 3. INTERACTIVE REFER & EARN PASSIVE INCOME CALCULATOR */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Calculator className="w-4 h-4 text-amber-400" />
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      Refer & Earn Passive Income Estimator
                    </h4>
                  </div>
                  <span className="text-[10px] text-emerald-400 font-mono font-bold">
                    Est. Monthly: ₹{Math.round(projTotalMonthly).toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Direct Invites (Level 1):</span>
                      <span className="font-mono font-black text-amber-300">{calcL1Count} Players</span>
                    </div>
                    <input
                      type="range"
                      min="2"
                      max="100"
                      step="2"
                      value={calcL1Count}
                      onChange={(e) => setCalcL1Count(Number(e.target.value))}
                      className="w-full accent-amber-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                    />
                    <span className="text-[10px] text-slate-500 block">
                      Cascades to ~{calcL2Count} L2 & ~{calcL3Count} L3 players (3x viral ratio)
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Avg. Daily Bet Volume / Player:</span>
                      <span className="font-mono font-black text-emerald-400">₹{calcDailyTurnover}</span>
                    </div>
                    <input
                      type="range"
                      min="500"
                      max="10000"
                      step="500"
                      value={calcDailyTurnover}
                      onChange={(e) => setCalcDailyTurnover(Number(e.target.value))}
                      className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                    />
                    <span className="text-[10px] text-slate-500 block">
                      Daily Passive Commission: <strong className="text-emerald-300">₹{projTotalDaily.toFixed(0)}/day</strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* 4. DOWNLINE TEAM ROSTER WITH LEVEL & DEPOSIT FILTER */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center space-x-1.5">
                    <Users className="w-3.5 h-3.5 text-amber-400" />
                    <span>Refer & Earn Team Network ({filteredMembers.length})</span>
                  </h4>
                  <div className="flex gap-1">
                    {(['all', 1, 2, 3] as const).map((tier) => (
                      <button
                        key={String(tier)}
                        type="button"
                        onClick={() => setSelectedTierFilter(tier)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition ${
                          selectedTierFilter === tier
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {tier === 'all' ? 'All Tiers' : `L${tier}`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Deposit Status Quick Filters */}
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: `All (${allNetworkMembers.length})` },
                      { id: 'deposited', label: `Deposited ✓ (${totalDepositedReferrals})` },
                      { id: 'not_deposited', label: `No Deposit ✗ (${totalNotDepositedReferrals})` }
                    ] as const
                  ).map((df) => (
                    <button
                      key={df.id}
                      type="button"
                      onClick={() => setTeamDepositFilter(df.id)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                        teamDepositFilter === df.id
                          ? df.id === 'deposited'
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : df.id === 'not_deposited'
                            ? 'bg-rose-500 text-white border-rose-400'
                            : 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {df.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                  {filteredMembers.length === 0 ? (
                    <div className="col-span-full p-4 rounded-xl bg-slate-950/70 border border-dashed border-slate-800 text-center text-xs text-slate-400">
                      {allNetworkMembers.length === 0
                        ? `No referral members in this tier yet. Share your link or Refer Code (${referralCode}) — new signups appear here automatically!`
                        : 'No invited members match this deposit filter.'}
                    </div>
                  ) : (
                    filteredMembers.map((member) => {
                      const hist = historyByReferredUid.get(member.uid);
                      const hasDep = Boolean(hist?.hasDeposited);
                      const depAmt = hist?.totalDepositedAmount || 0;
                      const pendDep = hist?.pendingDepositAmount || 0;
                      return (
                        <div
                          key={member.uid}
                          className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center space-x-1.5 flex-wrap">
                              <span
                                className={`px-1.5 py-0.2 rounded text-[9px] font-black ${
                                  member.level === 1
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : member.level === 2
                                    ? 'bg-purple-500/20 text-purple-300'
                                    : 'bg-sky-500/20 text-sky-300'
                                }`}
                              >
                                L{member.level}
                              </span>
                              <span className="font-bold text-slate-200 truncate">{member.username}</span>
                              {member.isActiveToday && (
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="Active Today" />
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1">
                              {hasDep ? (
                                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                  Deposited ₹{depAmt.toLocaleString('en-IN')} ✓
                                </span>
                              ) : pendDep > 0 ? (
                                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  Reviewing ₹{pendDep.toLocaleString('en-IN')}
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                                  No Deposit ✗
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-500 font-mono block">
                              Turnover: ₹{member.totalTurnover.toLocaleString('en-IN')}
                            </span>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="font-mono font-black text-emerald-400 text-xs block">
                              +₹{(Number(member.commissionGenerated) || 0).toFixed(2)}
                            </span>
                            <span className="text-[9px] text-slate-500">
                              {member.level === 1 ? `${l1Rate}% Rate` : member.level === 2 ? `${l2Rate}% Rate` : `${l3Rate}% Rate`}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 5. REAL-TIME MLM COMMISSION LEDGER */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center space-x-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Live Commission Feed (L1 · L2 · L3)</span>
                  </h4>
                  <span className="text-[10px] text-slate-500">Instant Settlement</span>
                </div>

                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {mlmData.recentCommissions.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800/90 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center space-x-2.5">
                        <span
                          className={`w-7 h-7 rounded-lg font-mono font-black text-[10px] flex items-center justify-center shrink-0 ${
                            item.level === 1
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : item.level === 2
                              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                              : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                          }`}
                        >
                          L{item.level}
                        </span>
                        <div>
                          <div className="flex items-center space-x-1.5">
                            <span className="font-bold text-slate-200">{item.sourceUsername}</span>
                            <span className="text-[10px] text-slate-400">· {item.gameName}</span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono">
                            Bet Volume: ₹{item.betTurnover} ({item.ratePercent}% tier rate)
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="font-mono font-black text-emerald-400 flex items-center justify-end space-x-0.5">
                          <ArrowUpRight className="w-3 h-3" />
                          <span>+₹{(Number(item.commissionAmount) || 0).toFixed(2)}</span>
                        </div>
                        <span
                          className={`text-[9px] font-bold ${
                            item.claimed ? 'text-slate-500' : 'text-amber-300'
                          }`}
                        >
                          {item.claimed ? 'Withdrawn ✓' : 'Unclaimed'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : activeTab === 'referral_history' ? (
            (() => {
              const depositedEntries = referralHistory.filter((item) => item.hasDeposited);
              const notDepositedCount = referralHistory.length - depositedEntries.length;
              const totalDepositContributions =
                Math.round(referralHistory.reduce((s, item) => s + (item.totalDepositedAmount || 0), 0) * 100) / 100;
              const totalPendingDirectBonuses =
                Math.round(referralHistory.reduce((s, item) => s + (item.pendingDirectBonus || 0), 0) * 100) / 100;
              const totalPendingCommissions =
                Math.round(
                  (totalPendingDirectBonuses + (Number(mlmData.unclaimedCommission) || 0) + pendingMlmTxAmount) * 100
                ) / 100;

              const q = historySearch.trim().toLowerCase();
              const filteredHistory = referralHistory.filter((item) => {
                if (historyFilter === 'deposited' && !item.hasDeposited) return false;
                if (historyFilter === 'not_deposited' && item.hasDeposited) return false;
                if (historyFilter === 'pending_payout' && item.pendingCommissionTotal <= 0) return false;
                if (!q) return true;
                return (
                  item.referredUsername.toLowerCase().includes(q) ||
                  item.referredPhone.toLowerCase().includes(q) ||
                  item.referredUid.toLowerCase().includes(q)
                );
              });

              return (
                <div className="space-y-4">
                  {/* Referral History Summary KPIs */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Invited Users</span>
                      <span className="font-mono font-black text-xl text-white block">{referralHistory.length}</span>
                      <span className="text-[10px] text-slate-500 block">
                        {depositedEntries.length} Deposited · {notDepositedCount} No Deposit
                      </span>
                    </div>

                    <div className="p-3 rounded-2xl bg-slate-950 border border-emerald-500/30 space-y-1">
                      <span className="text-[10px] text-emerald-400 uppercase font-bold block">Deposit Contributions</span>
                      <span className="font-mono font-black text-xl text-emerald-400 block">
                        ₹{totalDepositContributions.toLocaleString('en-IN')}
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        From {depositedEntries.length} invited depositor{depositedEntries.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="p-3 rounded-2xl bg-slate-950 border border-amber-500/30 space-y-1">
                      <span className="text-[10px] text-amber-400 uppercase font-bold block">Pending Payouts</span>
                      <span className="font-mono font-black text-xl text-amber-300 block">
                        ₹{totalPendingCommissions.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        Bonus ₹{totalPendingDirectBonuses.toFixed(0)} + Comm ₹
                        {((Number(mlmData.unclaimedCommission) || 0) + pendingMlmTxAmount).toFixed(2)}
                      </span>
                    </div>

                    <div className="p-3 rounded-2xl bg-slate-950 border border-purple-500/30 space-y-1">
                      <span className="text-[10px] text-purple-300 uppercase font-bold block">Paid / Claimed</span>
                      <span className="font-mono font-black text-xl text-purple-300 block">
                        ₹{(totalEarned + (Number(mlmData.totalClaimedCommission) || 0)).toLocaleString('en-IN', {
                          maximumFractionDigits: 2
                        })}
                      </span>
                      <span className="text-[10px] text-slate-400 block">Verified wallet payouts</span>
                    </div>
                  </div>

                  {/* Quick Claim Bar when Unclaimed MLM or Pending Payout Exists */}
                  {(mlmData.unclaimedCommission > 0 || pendingMlmTxAmount > 0) && (
                    <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950/70 via-slate-950 to-amber-950/40 border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="text-xs space-y-0.5">
                        <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                          <IndianRupee className="w-3.5 h-3.5" />
                          <span>
                            Unclaimed Tier Commission: ₹{(Number(mlmData.unclaimedCommission) || 0).toFixed(2)}
                          </span>
                        </div>
                        {pendingMlmTxAmount > 0 && (
                          <div className="text-[11px] text-amber-300">
                            Pending Admin Approval Withdrawal: ₹{pendingMlmTxAmount.toFixed(2)}
                          </div>
                        )}
                      </div>
                      {mlmData.unclaimedCommission > 0 && (
                        <button
                          type="button"
                          onClick={handleClaimMlmCommission}
                          disabled={isClaimingMlm}
                          className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shrink-0 transition"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          <span>
                            {isClaimingMlm
                              ? 'Submitting...'
                              : `Claim ₹${(Number(mlmData.unclaimedCommission) || 0).toFixed(2)}`}
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Search & Deposit/Payout Filters */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={historySearch}
                        onChange={(e) => setHistorySearch(e.target.value)}
                        placeholder="Search invited friend by name or phone..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {([
                        { id: 'all', label: `All (${referralHistory.length})` },
                        { id: 'deposited', label: `Deposited (${depositedEntries.length})` },
                        { id: 'not_deposited', label: `No Deposit (${notDepositedCount})` },
                        {
                          id: 'pending_payout',
                          label: `Pending Payout (${referralHistory.filter((i) => i.pendingCommissionTotal > 0).length})`
                        }
                      ] as const).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setHistoryFilter(f.id)}
                          className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold transition ${
                            historyFilter === f.id
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Invited Users List */}
                  {filteredHistory.length === 0 ? (
                    <div className="p-8 rounded-2xl bg-slate-950/70 border border-dashed border-slate-800 text-center space-y-2">
                      <Users className="w-7 h-7 text-slate-600 mx-auto" />
                      <div className="text-xs font-bold text-slate-300">
                        {referralHistory.length === 0
                          ? 'No invited users yet'
                          : 'No invited users match this filter'}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Share your referral code ({referralCode}) or link to invite friends and track their deposits & pending payouts here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                      {filteredHistory.map((item) => {
                        const phoneMasked = item.referredPhone
                          ? `+91 ${item.referredPhone.slice(0, 3)}****${item.referredPhone.slice(-2)}`
                          : item.referredUid;
                        const isEligibleDirect =
                          item.tier === 1 &&
                          item.qualifyingDaysCompleted >= (adminSettings.referralRequiredDays || 10) &&
                          item.directBonusStatus !== 'credited' &&
                          item.directBonusStatus !== 'rejected';

                        return (
                          <div
                            key={`${item.tier}_${item.referredUid}`}
                            className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition space-y-2.5"
                          >
                            {/* Row Header: User + Tier + Join Date + Deposit Badge */}
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
                                      item.tier === 1
                                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                        : item.tier === 2
                                        ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                        : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                                    }`}
                                  >
                                    L{item.tier} {item.tier === 1 ? 'DIRECT' : 'TEAM'}
                                  </span>
                                  <span className="font-bold text-slate-100 text-sm">{item.referredUsername}</span>
                                  <span className="text-[10px] font-mono text-slate-500">{phoneMasked}</span>
                                </div>
                                <div className="text-[10px] text-slate-500 mt-0.5">
                                  Joined: {new Date(item.registeredAt).toLocaleDateString('en-IN')} · Turnover: ₹
                                  {item.totalTurnover.toLocaleString('en-IN')}
                                </div>
                              </div>

                              <div>
                                {item.hasDeposited ? (
                                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-black inline-flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Deposited ✓</span>
                                  </span>
                                ) : item.pendingDepositAmount > 0 ? (
                                  <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    <span>Deposit Reviewing (₹{item.pendingDepositAmount})</span>
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[10px] font-bold inline-flex items-center gap-1">
                                    <XCircle className="w-3 h-3" />
                                    <span>No Deposit Yet</span>
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Deposit Contribution & Commission Payout Breakdown */}
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800/90">
                                <span className="text-[10px] text-slate-400 uppercase font-bold block">
                                  Deposit Contribution
                                </span>
                                <span
                                  className={`font-mono font-black text-sm block mt-0.5 ${
                                    item.hasDeposited ? 'text-emerald-400' : 'text-slate-500'
                                  }`}
                                >
                                  ₹{item.totalDepositedAmount.toLocaleString('en-IN')}
                                </span>
                                <span className="text-[10px] text-slate-500 block">
                                  {item.hasDeposited
                                    ? `${item.depositCount} approved deposit${item.depositCount > 1 ? 's' : ''}${
                                        item.firstDepositAt
                                          ? ` · ${new Date(item.firstDepositAt).toLocaleDateString('en-IN')}`
                                          : ''
                                      }`
                                    : 'Awaiting 1st approved deposit'}
                                </span>
                              </div>

                              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800/90">
                                <span className="text-[10px] text-slate-400 uppercase font-bold block">
                                  Pending Commission Payout
                                </span>
                                <span
                                  className={`font-mono font-black text-sm block mt-0.5 ${
                                    item.pendingCommissionTotal > 0 ? 'text-amber-300' : 'text-slate-400'
                                  }`}
                                >
                                  ₹{item.pendingCommissionTotal.toFixed(2)}
                                </span>
                                <span className="text-[10px] text-slate-500 block">
                                  {item.pendingDirectBonus > 0 && (
                                    <>
                                      Bonus: ₹{item.pendingDirectBonus} (
                                      {item.directBonusStatus === 'pending_deposit'
                                        ? 'Needs Deposit'
                                        : isEligibleDirect
                                        ? 'Ready!'
                                        : `${item.qualifyingDaysCompleted}/${adminSettings.referralRequiredDays || 10}d`}
                                      )
                                    </>
                                  )}
                                  {item.pendingDirectBonus > 0 && item.mlmUnclaimedCommission > 0 && ' · '}
                                  {item.mlmUnclaimedCommission > 0 && (
                                    <>Tier Comm: ₹{item.mlmUnclaimedCommission.toFixed(2)}</>
                                  )}
                                  {item.pendingCommissionTotal === 0 && (
                                    <>Paid Total: ₹{item.paidCommissionTotal.toFixed(2)}</>
                                  )}
                                </span>
                              </div>
                            </div>

                            {isEligibleDirect && (
                              <div className="flex justify-end pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleClaimBonus(item.referral)}
                                  disabled={claimingId === item.referral.id}
                                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black text-[11px] flex items-center gap-1.5 shadow"
                                >
                                  <Gift className="w-3.5 h-3.5" />
                                  <span>
                                    {claimingId === item.referral.id
                                      ? 'Claiming...'
                                      : `Claim ₹${item.directBonusAmount} Direct Bonus`}
                                  </span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <>
              {/* TAB 3: DIRECT ₹120 REFERRAL BONUSES & WELCOME BONUS STATUS */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-amber-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider flex items-center space-x-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Your Real-Time Welcome & First Deposit Status</span>
                  </span>
                  <span className="text-[10px] text-slate-400">Ledger Verified</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-200">Signup Bonus</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          user.signupBonusStatus === 'credited'
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse'
                        }`}
                      >
                        {user.signupBonusStatus === 'credited' ? 'Credited ✓' : 'Pending 1st Deposit'}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between">
                      <span className="font-mono font-black text-amber-300 text-lg">
                        ₹{user.signupBonusAmount || adminSettings.signupBonusAmount || 200}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {user.signupBonusStatus === 'credited'
                          ? 'In Available Balance'
                          : 'Unlocks on 1st verified deposit'}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-200">100% First Deposit Bonus</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          user.firstDepositBonusStatus === 'credited'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse'
                        }`}
                      >
                        {user.firstDepositBonusStatus === 'credited' ? 'Credited ✓' : 'Pending 1st Deposit'}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between">
                      <span className="font-mono font-black text-emerald-400 text-lg">
                        {user.firstDepositBonusAmount ? `₹${user.firstDepositBonusAmount}` : '100% Cash Match'}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {user.firstDepositBonusStatus === 'credited'
                          ? 'In Available Balance'
                          : 'Matches 100% of 1st deposit'}
                      </span>
                    </div>
                  </div>
                </div>

                {user.signupBonusStatus !== 'credited' && (
                  <button
                    onClick={() => {
                      onClose();
                      if (onOpenDeposit) onOpenDeposit();
                    }}
                    className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-black text-xs shadow-md transition active:scale-95 flex items-center justify-center space-x-1.5"
                  >
                    <span>Make 1st UPI Deposit to Claim ₹{adminSettings.signupBonusAmount || 200} + 100% Bonus &rarr;</span>
                  </button>
                )}
              </div>

              {/* Quick Metrics */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Direct Invited</span>
                  <span className="font-mono font-black text-base text-slate-100">{referrals.length}</span>
                </div>
                <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">In Progress</span>
                  <span className="font-mono font-black text-base text-sky-400">{pendingCount}</span>
                </div>
                <div className="p-3 rounded-2xl bg-slate-950/70 border border-emerald-500/30">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Bonus Earned</span>
                  <span className="font-mono font-black text-base text-emerald-400">₹{totalEarned}</span>
                </div>
              </div>

              {/* 3-Step Qualification Rules */}
              <div className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-2.5">
                <div className="flex items-center space-x-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                    Direct ₹{adminSettings.referralBonusAmount} Bonus Qualification Rules
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                    <span className="font-mono font-bold text-amber-400 text-[10px] block">STEP 1</span>
                    <span className="font-bold text-slate-200 block">Sign Up via Code</span>
                    <span className="text-slate-400 text-[10px] block leading-tight">
                      Friend registers with your unique referral code.
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                    <span className="font-mono font-bold text-amber-400 text-[10px] block">STEP 2</span>
                    <span className="font-bold text-slate-200 block">1st Deposit Approved</span>
                    <span className="text-slate-400 text-[10px] block leading-tight">
                      Friend deposits via UPI and is verified by Master Admin.
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                    <span className="font-mono font-bold text-amber-400 text-[10px] block">STEP 3</span>
                    <span className="font-bold text-slate-200 block">10-Day Betting Activity</span>
                    <span className="text-slate-400 text-[10px] block leading-tight">
                      Friend completes {adminSettings.referralRequiredDays} days of settled bets (min ₹{adminSettings.referralDailyBetRequirement}/day).
                    </span>
                  </div>
                </div>
              </div>

              {/* User's Direct Referrals List */}
              <div className="space-y-2.5">
                {referrals.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-slate-950/70 border border-dashed border-slate-800 text-center text-xs text-slate-400">
                    No direct referrals yet. Share your code ({referralCode}) to invite friends and track their deposit status here.
                  </div>
                ) : (
                  referrals.map((ref) => {
                    const hist = historyByReferredUid.get(ref.referredUid);
                    const hasDep = Boolean(hist?.hasDeposited);
                    const depAmt = hist?.totalDepositedAmount || 0;
                    const pendDep = hist?.pendingDepositAmount || 0;
                    const percent = Math.min(
                      100,
                      Math.round((ref.qualifyingDaysCompleted / adminSettings.referralRequiredDays) * 100)
                    );
                    const isEligible =
                      ref.qualifyingDaysCompleted >= adminSettings.referralRequiredDays &&
                      ref.status !== 'credited';
                    const isCredited = ref.status === 'credited';

                    return (
                      <div
                        key={ref.id}
                        className={`p-4 rounded-2xl border transition-all ${
                          isCredited
                            ? 'bg-slate-950/80 border-purple-500/30'
                            : isEligible
                            ? 'bg-amber-950/30 border-amber-400/80 shadow-lg shadow-amber-500/10'
                            : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center space-x-2 flex-wrap">
                              <span className="font-bold text-slate-200 text-sm">{ref.referredUsername}</span>
                              <span className="text-[10px] font-mono text-slate-500">
                                +91 {ref.referredPhone.slice(0, 3)}****{ref.referredPhone.slice(-2)}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span className="text-[10px] text-slate-500">
                                Registered: {new Date(ref.registeredAt).toLocaleDateString('en-IN')}
                              </span>
                              {hasDep ? (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black">
                                  Deposited ₹{depAmt.toLocaleString('en-IN')} ✓
                                </span>
                              ) : pendDep > 0 ? (
                                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                                  Deposit Reviewing (₹{pendDep.toLocaleString('en-IN')})
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[10px] font-bold">
                                  Not Deposited ✗
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-right">
                            {isCredited ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-bold inline-flex items-center space-x-1">
                                <CheckCircle2 className="w-3 h-3 text-purple-400" />
                                <span>Credited (₹{ref.bonusAmount}) ✓</span>
                              </span>
                            ) : isEligible ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold inline-flex items-center space-x-1 animate-pulse">
                                <Award className="w-3 h-3 text-emerald-400" />
                                <span>Ready to Claim</span>
                              </span>
                            ) : hasDep || ref.status === 'activity_in_progress' ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30 text-[10px] font-bold inline-flex items-center space-x-1">
                                <Clock className="w-3 h-3 text-sky-400" />
                                <span>10-Day Activity In Progress</span>
                              </span>
                            ) : ref.status === 'rejected' ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold inline-flex items-center space-x-1">
                                <XCircle className="w-3 h-3 text-rose-400" />
                                <span>Rejected</span>
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold inline-flex items-center space-x-1">
                                <AlertCircle className="w-3 h-3 text-amber-400" />
                                <span>Pending Deposit</span>
                              </span>
                            )}
                          </div>
                        </div>

                      <div className="mt-3 space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 font-semibold flex items-center space-x-1">
                            <Calendar className="w-3.5 h-3.5 text-amber-400" />
                            <span>10-Day Qualifying Betting Progress:</span>
                          </span>
                          <span className="font-mono font-bold text-amber-300">
                            {ref.qualifyingDaysCompleted} / {adminSettings.referralRequiredDays} Days ({percent}%)
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isCredited
                                ? 'bg-purple-500'
                                : isEligible
                                ? 'bg-emerald-400'
                                : 'bg-gradient-to-r from-amber-500 to-yellow-500'
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>

                      {isEligible && (
                        <div className="mt-3 pt-2 border-t border-amber-500/30 flex justify-end">
                          <button
                            onClick={() => handleClaimBonus(ref)}
                            disabled={claimingId === ref.id}
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 text-slate-950 font-black text-xs shadow-lg flex items-center space-x-1.5 active:scale-95 transition"
                          >
                            <Gift className="w-3.5 h-3.5" />
                            <span>
                              {claimingId === ref.id
                                ? 'Claiming...'
                                : `Claim ₹${ref.bonusAmount} Referral Bonus Now`}
                            </span>
                          </button>
                        </div>
                      )}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <span>Refer & Earn Commission (1% · 0.5% · 0.25%) + Direct Referral Ledger</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold"
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
