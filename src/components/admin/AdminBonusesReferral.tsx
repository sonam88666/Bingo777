import React, { useState, useEffect, useMemo } from 'react';
import {
  Gift,
  Percent,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  ChevronDown,
  ChevronRight,
  IndianRupee,
  UserCheck,
  UserX,
  Layers
} from 'lucide-react';
import { store } from '../../services/store';
import { firebaseSync } from '../../services/firebaseSync';
import { apiClient } from '../../services/apiClient';
import { useToast } from '../common/Toast';
import { ReferralHistoryEntry } from '../../types';

interface AdminBonusesReferralProps {
  adminId: string;
  masterToken?: string;
}

export const AdminBonusesReferral: React.FC<AdminBonusesReferralProps> = ({ adminId, masterToken }) => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'referrer_overview' | 'settings' | 'referral_list' | 'history'>('referrer_overview');
  const [tick, setTick] = useState(0);
  const [overviewSearch, setOverviewSearch] = useState('');
  const [depositFilter, setDepositFilter] = useState<'all' | 'deposited' | 'not_deposited'>('all');
  const [overviewMode, setOverviewMode] = useState<'by_referrer' | 'all_referrals'>('by_referrer');
  const [expandedReferrerUid, setExpandedReferrerUid] = useState<string | null>(null);
  const [expandAllReferrers, setExpandAllReferrers] = useState<boolean>(true);

  useEffect(() => {
    store.bindPendingReferrals();
    const unsub = store.subscribe(() => setTick((t) => t + 1));
    return unsub;
  }, []);

  const currentSettings = store.getAdminSettings();
  const allDetailedReferrals = useMemo(() => store.getAllReferralsDetailed(), [tick]);
  const referrerSummaries = useMemo(() => store.getAdminReferrerSummaries(), [tick]);

  const [signupBonusEnabled, setSignupBonusEnabled] = useState<boolean>(currentSettings.featureSignupBonus !== false);
  const [signupBonusAmount, setSignupBonusAmount] = useState<number>(currentSettings.signupBonusAmount ?? 200);

  const [firstDepositEnabled, setFirstDepositEnabled] = useState<boolean>(currentSettings.featureFirstDepositBonus !== false);
  const [firstDepositPercent, setFirstDepositPercent] = useState<number>(currentSettings.firstDepositBonusPercent ?? 100);

  const [referralEnabled, setReferralEnabled] = useState<boolean>(currentSettings.featureReferrals !== false);
  const [referralBonusAmount, setReferralBonusAmount] = useState<number>(currentSettings.referralBonusAmount ?? 120);

  const [qualifyingBetAmount, setQualifyingBetAmount] = useState<number>(currentSettings.referralDailyBetRequirement ?? 100);
  const [qualificationDays, setQualificationDays] = useState<number>(currentSettings.referralRequiredDays ?? 10);
  const [checkInBonuses, setCheckInBonuses] = useState<number[]>(
    currentSettings.checkInBonuses || [10, 25, 50, 80, 150, 250, 500]
  );

  useEffect(() => {
    setSignupBonusEnabled(currentSettings.featureSignupBonus !== false);
    if (typeof currentSettings.signupBonusAmount === 'number') {
      setSignupBonusAmount(currentSettings.signupBonusAmount);
    }
    setFirstDepositEnabled(currentSettings.featureFirstDepositBonus !== false);
    if (typeof currentSettings.firstDepositBonusPercent === 'number') {
      setFirstDepositPercent(currentSettings.firstDepositBonusPercent);
    }
    setReferralEnabled(currentSettings.featureReferrals !== false);
    if (typeof currentSettings.referralBonusAmount === 'number') {
      setReferralBonusAmount(currentSettings.referralBonusAmount);
    }
    if (typeof currentSettings.referralDailyBetRequirement === 'number') {
      setQualifyingBetAmount(currentSettings.referralDailyBetRequirement);
    }
    if (typeof currentSettings.referralRequiredDays === 'number') {
      setQualificationDays(currentSettings.referralRequiredDays);
    }
    if (Array.isArray(currentSettings.checkInBonuses) && currentSettings.checkInBonuses.length > 0) {
      setCheckInBonuses(currentSettings.checkInBonuses);
    }
  }, [currentSettings.updatedAt]);

  const tokenToUse = masterToken || sessionStorage.getItem('bingo777_master_admin_token') || 'BINGO_MASTER_2026_KEY';

  const handleToggleProgram = (
    program: 'signup_bonus' | 'first_deposit_bonus' | 'referrals',
    nextState: boolean
  ) => {
    if (program === 'signup_bonus') setSignupBonusEnabled(nextState);
    if (program === 'first_deposit_bonus') setFirstDepositEnabled(nextState);
    if (program === 'referrals') setReferralEnabled(nextState);

    store.toggleFeatureModule(
      program,
      nextState,
      true,
      adminId,
      `Toggled ${program} from Bonuses & Referral screen`
    );
    firebaseSync.pushAdminSettingsToRtdb(store.getAdminSettings()).catch(() => {});
    apiClient.toggleFeature(program, nextState, true, 'Bonus toggle update', adminId, tokenToUse).catch(() => {});
    showToast(`${program.replace(/_/g, ' ').toUpperCase()} ${nextState ? 'Enabled' : 'Disabled'}`, 'info');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSignup = Math.max(200, Number(signupBonusAmount) || 200);
    const updated = {
      signupBonusAmount: cleanSignup,
      signup_bonus: cleanSignup,
      signupBonus: cleanSignup,
      firstDepositBonusPercent: Math.max(0, Number(firstDepositPercent) || 0),
      referralBonusAmount: Math.max(0, Number(referralBonusAmount) || 0),
      referralDailyBetRequirement: Math.max(10, Number(qualifyingBetAmount) || 100),
      referralRequiredDays: Math.max(1, Number(qualificationDays) || 10),
      checkInBonuses: checkInBonuses.map((v) => Math.max(0, Number(v) || 0)),
      featureSignupBonus: signupBonusEnabled,
      featureFirstDepositBonus: firstDepositEnabled,
      featureReferrals: referralEnabled
    };

    store.updateAdminSettings(updated, adminId);
    await firebaseSync.pushAdminSettingsToRtdb(store.getAdminSettings()).catch(() => {});
    await apiClient.updateSettings(updated, adminId, tokenToUse).catch(() => {});
    showToast('Bonus & Referral settings saved and synchronized!', 'success');
  };

  const handleReviewReferral = async (refId: string, action: 'approve' | 'reject') => {
    store.bindPendingReferrals();
    const reason =
      action === 'approve'
        ? 'Qualifying activity verified by Master Admin'
        : 'Did not meet qualifying activity requirements';

    if (action === 'approve') {
      const res = store.adminApproveReferral(refId, adminId, reason);
      await apiClient.reviewReferral(refId, action, reason, adminId, tokenToUse).catch(() => {});
      if (res.success) {
        showToast('Referral bonus approved & credited to referrer wallet!', 'success');
      } else {
        showToast(res.error || 'Could not approve referral bonus', 'error');
      }
    } else {
      const res = store.adminRejectReferral(refId, adminId, reason);
      await apiClient.reviewReferral(refId, action, reason, adminId, tokenToUse).catch(() => {});
      if (res.success) {
        showToast('Referral request rejected', 'info');
      } else {
        showToast(res.error || 'Could not reject referral', 'error');
      }
    }
  };

  const totalDepositedCount = useMemo(
    () => allDetailedReferrals.filter((r) => r.hasDeposited).length,
    [allDetailedReferrals]
  );
  const totalNotDepositedCount = allDetailedReferrals.length - totalDepositedCount;
  const totalDepositVolume = useMemo(
    () => Math.round(allDetailedReferrals.reduce((sum, r) => sum + (r.totalDepositedAmount || 0), 0) * 100) / 100,
    [allDetailedReferrals]
  );

  const matchesDepositFilter = (entry: ReferralHistoryEntry) => {
    if (depositFilter === 'deposited') return entry.hasDeposited;
    if (depositFilter === 'not_deposited') return !entry.hasDeposited;
    return true;
  };

  const matchesSearch = (entry: ReferralHistoryEntry, query: string) => {
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      entry.referrerUsername.toLowerCase().includes(q) ||
      entry.referrerUid.toLowerCase().includes(q) ||
      entry.referrerPhone.toLowerCase().includes(q) ||
      entry.referrerCode.toLowerCase().includes(q) ||
      entry.referredUsername.toLowerCase().includes(q) ||
      entry.referredUid.toLowerCase().includes(q) ||
      entry.referredPhone.toLowerCase().includes(q)
    );
  };

  const filteredOverviewReferrals = useMemo(
    () =>
      allDetailedReferrals.filter(
        (entry) => matchesDepositFilter(entry) && matchesSearch(entry, overviewSearch.trim())
      ),
    [allDetailedReferrals, depositFilter, overviewSearch]
  );

  const filteredReferrerSummaries = useMemo(() => {
    const q = overviewSearch.trim().toLowerCase();
    return referrerSummaries
      .map((summary) => {
        const referrerMatch =
          !q ||
          summary.referrerUsername.toLowerCase().includes(q) ||
          summary.referrerUid.toLowerCase().includes(q) ||
          summary.referrerPhone.toLowerCase().includes(q) ||
          summary.referrerCode.toLowerCase().includes(q);

        const matchingChildren = summary.referrals.filter((child) => {
          if (!matchesDepositFilter(child)) return false;
          if (!q || referrerMatch) return true;
          return (
            child.referredUsername.toLowerCase().includes(q) ||
            child.referredUid.toLowerCase().includes(q) ||
            child.referredPhone.toLowerCase().includes(q)
          );
        });

        if (matchingChildren.length === 0) {
          if (referrerMatch && depositFilter === 'all') {
            return summary;
          }
          return null;
        }
        return {
          ...summary,
          visibleReferrals: matchingChildren
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [referrerSummaries, overviewSearch, depositFilter]);

  const activeReferrals = useMemo(
    () =>
      allDetailedReferrals.filter(
        (r) =>
          r.directBonusStatus !== 'credited' &&
          r.directBonusStatus !== 'rejected' &&
          matchesDepositFilter(r) &&
          matchesSearch(r, overviewSearch.trim())
      ),
    [allDetailedReferrals, depositFilter, overviewSearch]
  );

  const historyReferrals = useMemo(
    () =>
      allDetailedReferrals.filter(
        (r) =>
          (r.directBonusStatus === 'credited' || r.directBonusStatus === 'rejected') &&
          matchesDepositFilter(r) &&
          matchesSearch(r, overviewSearch.trim())
      ),
    [allDetailedReferrals, depositFilter, overviewSearch]
  );

  const renderDepositBadge = (entry: ReferralHistoryEntry) => {
    if (entry.hasDeposited) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
          <UserCheck className="w-3 h-3" />
          Deposited ₹{entry.totalDepositedAmount.toLocaleString('en-IN')} ✓
        </span>
      );
    }
    if (entry.pendingDepositAmount > 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
          <Clock className="w-3 h-3" />
          Reviewing ₹{entry.pendingDepositAmount.toLocaleString('en-IN')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
        <UserX className="w-3 h-3" />
        Not Deposited ✗
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Segmented Tabs */}
      <div className="bg-slate-900 border border-slate-800 p-1 rounded-2xl grid grid-cols-2 sm:grid-cols-4 gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('referrer_overview')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeTab === 'referrer_overview'
              ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-sm'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          Referrals & Deposits ({allDetailedReferrals.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('referral_list')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeTab === 'referral_list'
              ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-sm'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          Pending Review ({allDetailedReferrals.filter((r) => r.directBonusStatus !== 'credited' && r.directBonusStatus !== 'rejected').length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeTab === 'history'
              ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-sm'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          Settled ({allDetailedReferrals.filter((r) => r.directBonusStatus === 'credited' || r.directBonusStatus === 'rejected').length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeTab === 'settings'
              ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-sm'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          Bonus Settings
        </button>
      </div>

      {/* TAB 1: SETTINGS */}
      {activeTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="space-y-3.5">
          {/* Card 1: Signup Bonus */}
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl flex items-center justify-between gap-3">
            <div className="flex items-center space-x-3.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                <Gift className="w-6 h-6" />
              </div>
              <div>
                <div className="font-bold text-slate-100 text-sm">Signup Bonus</div>
                <div className="flex items-center space-x-1.5 mt-1">
                  <span className="font-mono font-black text-base text-amber-400">₹</span>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={signupBonusAmount}
                    onChange={(e) => setSignupBonusAmount(Number(e.target.value))}
                    className="w-24 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 font-mono font-black text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Credited automatically on new user Sign Up</div>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={signupBonusEnabled}
              onClick={() => handleToggleProgram('signup_bonus', !signupBonusEnabled)}
              className={`w-14 h-8 rounded-full transition-colors p-1 flex items-center shrink-0 ${
                signupBonusEnabled ? 'bg-emerald-500 justify-end' : 'bg-slate-700 justify-start'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white shadow-md block" />
            </button>
          </div>

          {/* Card 2: First Deposit Bonus */}
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl flex items-center justify-between gap-3">
            <div className="flex items-center space-x-3.5">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                <Percent className="w-6 h-6" />
              </div>
              <div>
                <div className="font-bold text-slate-100 text-sm">First Deposit Bonus</div>
                <div className="flex items-center space-x-1.5 mt-1">
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={firstDepositPercent}
                    onChange={(e) => setFirstDepositPercent(Number(e.target.value))}
                    className="w-24 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 font-mono font-black text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                  <span className="font-mono font-black text-base text-amber-400">%</span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">On first approved deposit</div>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={firstDepositEnabled}
              onClick={() => handleToggleProgram('first_deposit_bonus', !firstDepositEnabled)}
              className={`w-14 h-8 rounded-full transition-colors p-1 flex items-center shrink-0 ${
                firstDepositEnabled ? 'bg-emerald-500 justify-end' : 'bg-slate-700 justify-start'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white shadow-md block" />
            </button>
          </div>

          {/* Card 3: Referral Bonus */}
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl flex items-center justify-between gap-3">
            <div className="flex items-center space-x-3.5">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shrink-0">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <div className="font-bold text-slate-100 text-sm">Referral Bonus</div>
                <div className="flex items-center space-x-1.5 mt-1">
                  <span className="font-mono font-black text-base text-amber-400">₹</span>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={referralBonusAmount}
                    onChange={(e) => setReferralBonusAmount(Number(e.target.value))}
                    className="w-24 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 font-mono font-black text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  After {qualificationDays} days betting activity
                </div>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={referralEnabled}
              onClick={() => handleToggleProgram('referrals', !referralEnabled)}
              className={`w-14 h-8 rounded-full transition-colors p-1 flex items-center shrink-0 ${
                referralEnabled ? 'bg-emerald-500 justify-end' : 'bg-slate-700 justify-start'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white shadow-md block" />
            </button>
          </div>

          {/* Referral Settings Section */}
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-3">
            <h4 className="font-bold text-slate-100 text-sm">Referral Settings</h4>

            <div className="flex items-center justify-between gap-3">
              <label className="text-xs sm:text-sm font-medium text-slate-300">
                Qualifying Bet Amount
              </label>
              <div className="flex items-center bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 w-40">
                <span className="font-mono font-bold text-amber-400 text-xs mr-1">₹</span>
                <input
                  type="number"
                  min={10}
                  value={qualifyingBetAmount}
                  onChange={(e) => setQualifyingBetAmount(Number(e.target.value))}
                  className="w-full bg-transparent font-mono font-bold text-xs text-slate-100 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label className="text-xs sm:text-sm font-medium text-slate-300">
                Qualification Days
              </label>
              <select
                value={qualificationDays}
                onChange={(e) => setQualificationDays(Number(e.target.value))}
                className="w-40 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-bold text-slate-100 focus:outline-none focus:border-amber-500"
              >
                <option value={3}>3 Days</option>
                <option value={5}>5 Days</option>
                <option value={7}>7 Days</option>
                <option value={10}>10 Days</option>
                <option value={15}>15 Days</option>
                <option value={30}>30 Days</option>
              </select>
            </div>
          </div>

          {/* 7-Day Attendance Streak Bonus Configuration */}
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-3">
            <h4 className="font-bold text-slate-100 text-sm">7-Day Attendance Streak Bonus Amounts</h4>
            <p className="text-[11px] text-slate-400">Configure daily check-in rewards for Day 1 through Day 7 (Jackpot)</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              {checkInBonuses.map((val, idx) => (
                <div key={idx} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-bold">Day {idx + 1} {idx === 6 ? '(Jackpot)' : ''}</span>
                  <div className="flex items-center mt-1">
                    <span className="font-mono text-amber-400 text-xs mr-1">₹</span>
                    <input
                      type="number"
                      min={0}
                      value={val}
                      onChange={(e) => {
                        const newArr = [...checkInBonuses];
                        newArr[idx] = Number(e.target.value);
                        setCheckInBonuses(newArr);
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 font-mono font-bold text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-sm shadow-lg shadow-amber-500/20 transition active:scale-[0.99]"
            >
              Save Bonus Settings
            </button>

            <button
              type="button"
              onClick={async () => {
                const cleanSignup = Math.max(200, Number(signupBonusAmount) || 200);
                const updated = {
                  signupBonusAmount: cleanSignup,
                  signup_bonus: cleanSignup,
                  signupBonus: cleanSignup,
                  firstDepositBonusPercent: Math.max(0, Number(firstDepositPercent) || 0),
                  referralBonusAmount: Math.max(0, Number(referralBonusAmount) || 0),
                  referralDailyBetRequirement: Math.max(10, Number(qualifyingBetAmount) || 100),
                  referralRequiredDays: Math.max(1, Number(qualificationDays) || 10),
                  checkInBonuses: checkInBonuses.map((v) => Math.max(0, Number(v) || 0)),
                  featureSignupBonus: signupBonusEnabled,
                  featureFirstDepositBonus: firstDepositEnabled,
                  featureReferrals: referralEnabled,
                  app_popup: {
                    ...(store.getAdminSettings().app_popup || {}),
                    enabled: true,
                    popupType: 'deposit_offer' as const,
                    badgeText: 'MEGA BONUS OFFER',
                    discountTag: `₹${cleanSignup} FREE + ${firstDepositPercent}% EXTRA`,
                    title: `🎁 ₹${cleanSignup} Signup Bonus + ${firstDepositPercent}% Deposit Offer!`,
                    message: `Claim ₹${cleanSignup} Welcome Signup Bonus + ${firstDepositPercent}% Extra Deposit Bonus + ₹${referralBonusAmount} Per Refer right now!`,
                    buttonText: 'Deposit & Claim Bonus',
                    actionUrl: 'deposit',
                    showEveryTime: true,
                    forceShowId: Date.now(),
                    updatedAt: Date.now(),
                  },
                };
                store.updateAdminSettings(updated, adminId);
                await firebaseSync.pushAdminSettingsToRtdb(store.getAdminSettings()).catch(() => {});
                await apiClient.updateSettings(updated, adminId, tokenToUse).catch(() => {});
                showToast('Bonus Settings Saved & Offer Popup Shown Live on All User Screens!', 'success');
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-500 hover:brightness-105 text-slate-950 font-black text-sm shadow-lg shadow-emerald-500/20 transition active:scale-[0.99]"
            >
              🚀 Save & Show Offer Popup to Users Now
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: BY USER & DEPOSITS OVERVIEW */}
      {activeTab === 'referrer_overview' && (
        <div className="space-y-3.5">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-0.5">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Referrers</span>
              <span className="font-mono font-black text-xl text-amber-400">{referrerSummaries.length}</span>
            </div>
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-0.5">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Invited Users</span>
              <span className="font-mono font-black text-xl text-white">{allDetailedReferrals.length}</span>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-950/30 border border-emerald-500/30 space-y-0.5">
              <span className="text-[10px] font-bold uppercase text-emerald-300 block">Deposited ✓</span>
              <span className="font-mono font-black text-xl text-emerald-400">{totalDepositedCount}</span>
            </div>
            <div className="p-3 rounded-2xl bg-rose-950/30 border border-rose-500/30 space-y-0.5">
              <span className="text-[10px] font-bold uppercase text-rose-300 block">Not Deposited ✗</span>
              <span className="font-mono font-black text-xl text-rose-400">{totalNotDepositedCount}</span>
            </div>
            <div className="col-span-2 sm:col-span-1 p-3 rounded-2xl bg-slate-900 border border-amber-500/30 space-y-0.5">
              <span className="text-[10px] font-bold uppercase text-amber-300 block">Deposit Volume</span>
              <span className="font-mono font-black text-xl text-amber-400">
                ₹{totalDepositVolume.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Search, Deposit Filter & View Mode Controls */}
          <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={overviewSearch}
                  onChange={(e) => setOverviewSearch(e.target.value)}
                  placeholder="Search referrer/invited name, UID, phone, referral code..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex bg-slate-950 border border-slate-800 rounded-xl p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setOverviewMode('by_referrer')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition flex items-center gap-1 ${
                    overviewMode === 'by_referrer'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>By Referrer (Kiske Kitne)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOverviewMode('all_referrals')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition flex items-center gap-1 ${
                    overviewMode === 'all_referrals'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>All Referrals ({filteredOverviewReferrals.length})</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `All (${allDetailedReferrals.length})` },
                    { id: 'deposited', label: `Deposited ✓ (${totalDepositedCount})` },
                    { id: 'not_deposited', label: `Not Deposited ✗ (${totalNotDepositedCount})` }
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setDepositFilter(pill.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold border transition ${
                      depositFilter === pill.id
                        ? pill.id === 'deposited'
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : pill.id === 'not_deposited'
                          ? 'bg-rose-500 text-white border-rose-400'
                          : 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-100'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              {overviewMode === 'by_referrer' && filteredReferrerSummaries.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setExpandAllReferrers((prev) => !prev);
                    setExpandedReferrerUid(null);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[10px] font-bold text-slate-300 hover:text-white transition"
                >
                  {expandAllReferrers ? 'Collapse All' : 'Expand All'}
                </button>
              )}
            </div>
          </div>

          {/* VIEW A: BY REFERRER (Kiske Kitne Referrals) */}
          {overviewMode === 'by_referrer' && (
            <div className="space-y-2.5">
              {filteredReferrerSummaries.length === 0 ? (
                <div className="p-10 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
                  No referrers matched your search or deposit filter.
                </div>
              ) : (
                filteredReferrerSummaries.map((summary) => {
                  const isExpanded = expandAllReferrers || expandedReferrerUid === summary.referrerUid;
                  const visibleChildren = 'visibleReferrals' in summary ? summary.visibleReferrals : summary.referrals;
                  return (
                    <div
                      key={summary.referrerUid}
                      className="rounded-2xl bg-slate-900/95 border border-slate-800 overflow-hidden shadow-lg"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (expandAllReferrers) {
                            setExpandAllReferrers(false);
                            setExpandedReferrerUid(null);
                          } else {
                            setExpandedReferrerUid(isExpanded ? null : summary.referrerUid);
                          }
                        }}
                        className="w-full p-3.5 sm:p-4 text-left hover:bg-slate-800/40 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="mt-0.5 text-amber-400 shrink-0">
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-white truncate">
                                {summary.referrerUsername}
                              </span>
                              <span className="font-mono text-[11px] text-amber-400">
                                #{summary.referrerUid}
                              </span>
                              {summary.referrerCode && (
                                <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 font-mono text-[10px] text-sky-300">
                                  Code: {summary.referrerCode}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                              {summary.referrerPhone ? `+91 ${summary.referrerPhone}` : 'No phone'}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 sm:justify-end shrink-0">
                          <span className="px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-black">
                            Total: {summary.totalReferrals}
                          </span>
                          <span className="px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-black">
                            Deposited ✓: {summary.depositedCount}
                          </span>
                          <span className="px-2.5 py-1 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] font-black">
                            Not Dep ✗: {summary.notDepositedCount}
                          </span>
                          <span className="px-2.5 py-1 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 font-mono text-[11px] font-bold">
                            Dep ₹{summary.totalDepositContribution.toLocaleString('en-IN')}
                          </span>
                          <span className="px-2.5 py-1 rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-300 font-mono text-[11px] font-bold">
                            Pend ₹{summary.pendingCommissionTotal.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="border-t border-slate-800 bg-slate-950/70 p-3 space-y-2">
                          <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                            <span>
                              Showing <strong className="text-white">{visibleChildren.length}</strong> invited player(s)
                            </span>
                            <span>
                              Paid Commissions:{' '}
                              <strong className="font-mono text-emerald-400">
                                ₹{summary.paidCommissionTotal.toLocaleString('en-IN')}
                              </strong>
                            </span>
                          </div>

                          <div className="space-y-2">
                            {visibleChildren.map((entry) => (
                              <div
                                key={`${entry.referrerUid}_${entry.referredUid}`}
                                className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                              >
                                <div className="space-y-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-bold text-xs text-white">
                                      {entry.referredUsername}
                                    </span>
                                    <span className="font-mono text-[10px] text-slate-400">
                                      #{entry.referredUid}
                                    </span>
                                    {entry.referredPhone && (
                                      <span className="font-mono text-[10px] text-slate-400">
                                        +91 {entry.referredPhone}
                                      </span>
                                    )}
                                    {renderDepositBadge(entry)}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
                                    <span>Joined: {new Date(entry.registeredAt).toLocaleDateString('en-IN')}</span>
                                    <span>Deposits: {entry.depositCount}</span>
                                    <span>Turnover: ₹{entry.totalTurnover.toLocaleString('en-IN')}</span>
                                    <span>
                                      Days: {entry.qualifyingDaysCompleted}/{currentSettings.referralRequiredDays}
                                    </span>
                                    <span className="text-amber-300 font-semibold">
                                      Pending Payout: ₹{entry.pendingCommissionTotal.toFixed(2)}
                                    </span>
                                    <span className="text-emerald-300 font-semibold">
                                      Paid: ₹{entry.paidCommissionTotal.toFixed(2)}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                      entry.directBonusStatus === 'credited'
                                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                        : entry.directBonusStatus === 'rejected'
                                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                        : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                    }`}
                                  >
                                    {entry.directBonusStatus.replace(/_/g, ' ')}
                                  </span>

                                  {entry.directBonusStatus !== 'credited' && entry.directBonusStatus !== 'rejected' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleReviewReferral(entry.referral.id, 'approve')}
                                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] flex items-center gap-1 transition"
                                      >
                                        <CheckCircle2 className="w-3 h-3" />
                                        <span>Credit ₹{entry.directBonusAmount}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleReviewReferral(entry.referral.id, 'reject')}
                                        className="px-2 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[10px] flex items-center gap-1 transition"
                                      >
                                        <XCircle className="w-3 h-3" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* VIEW B: ALL REFERRALS FLAT LIST */}
          {overviewMode === 'all_referrals' && (
            <div className="space-y-2.5">
              {filteredOverviewReferrals.length === 0 ? (
                <div className="p-10 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
                  No referrals found matching the selected filters.
                </div>
              ) : (
                filteredOverviewReferrals.map((entry) => (
                  <div
                    key={`${entry.referrerUid}_${entry.referredUid}`}
                    className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-amber-300">
                          {entry.referrerUsername} (#{entry.referrerUid})
                        </span>
                        <span className="text-slate-500">&rarr;</span>
                        <span className="font-bold text-white">
                          {entry.referredUsername} (#{entry.referredUid})
                        </span>
                        {renderDepositBadge(entry)}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                        <span>Phone: {entry.referredPhone ? `+91 ${entry.referredPhone}` : 'N/A'}</span>
                        <span>Joined: {new Date(entry.registeredAt).toLocaleDateString('en-IN')}</span>
                        <span>Turnover: ₹{entry.totalTurnover.toLocaleString('en-IN')}</span>
                        <span>
                          Days: {entry.qualifyingDaysCompleted}/{currentSettings.referralRequiredDays}
                        </span>
                        <span className="text-amber-300">
                          Pending Payout: ₹{entry.pendingCommissionTotal.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${
                          entry.directBonusStatus === 'credited'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            : entry.directBonusStatus === 'rejected'
                            ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                            : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                        }`}
                      >
                        {entry.directBonusStatus.replace(/_/g, ' ')}
                      </span>
                      {entry.directBonusStatus !== 'credited' && entry.directBonusStatus !== 'rejected' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleReviewReferral(entry.referral.id, 'approve')}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] flex items-center gap-1 transition"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve ₹{entry.directBonusAmount}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewReferral(entry.referral.id, 'reject')}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] flex items-center gap-1 transition"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: REFERRAL LIST */}
      {activeTab === 'referral_list' && (
        <div className="space-y-3">
          <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={overviewSearch}
                onChange={(e) => setOverviewSearch(e.target.value)}
                placeholder="Filter active referrals by user, UID, phone..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'deposited', label: 'Deposited ✓' },
                  { id: 'not_deposited', label: 'Not Deposited ✗' }
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setDepositFilter(pill.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                    depositFilter === pill.id
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {activeReferrals.length === 0 ? (
            <div className="p-10 rounded-2xl bg-slate-900/90 border border-slate-800 text-center text-slate-400 text-xs">
              No active or pending referral qualifications right now.
            </div>
          ) : (
            activeReferrals.map((entry) => (
              <div
                key={entry.referral.id}
                className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-100">
                      Referrer: <span className="font-mono text-amber-400">{entry.referrerUid}</span> ({entry.referrerUsername})
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5 flex flex-wrap items-center gap-2">
                      <span>
                        Referred User: <span className="font-mono font-bold text-slate-100">{entry.referredUid}</span> ({entry.referredUsername})
                      </span>
                      {renderDepositBadge(entry)}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center space-x-1">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        <span>
                          Progress: {entry.qualifyingDaysCompleted}/{currentSettings.referralRequiredDays} Days (₹{entry.directBonusAmount} Bonus)
                        </span>
                      </span>
                      <span className="inline-flex items-center space-x-1 text-sky-300">
                        <IndianRupee className="w-3 h-3" />
                        <span>Turnover: ₹{entry.totalTurnover.toLocaleString('en-IN')}</span>
                      </span>
                    </div>
                  </div>

                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase self-start">
                    {entry.directBonusStatus.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleReviewReferral(entry.referral.id, 'approve')}
                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center space-x-1.5 transition"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve & Credit ₹{entry.directBonusAmount}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewReferral(entry.referral.id, 'reject')}
                    className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center justify-center space-x-1.5 transition"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: HISTORY */}
      {activeTab === 'history' && (
        <div className="space-y-3">
          {historyReferrals.length === 0 ? (
            <div className="p-10 rounded-2xl bg-slate-900/90 border border-slate-800 text-center text-slate-400 text-xs">
              No settled referral bonus history yet.
            </div>
          ) : (
            historyReferrals.map((entry) => (
              <div
                key={entry.referral.id}
                className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-100 flex flex-wrap items-center gap-2">
                    <span>
                      {entry.referrerUsername} ({entry.referrerUid}) &rarr; {entry.referredUsername} ({entry.referredUid})
                    </span>
                    {renderDepositBadge(entry)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Direct Bonus: ₹{entry.directBonusAmount} · Days: {entry.qualifyingDaysCompleted}/{currentSettings.referralRequiredDays} · MLM Paid: ₹{entry.mlmClaimedCommission.toFixed(2)}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase self-start sm:self-center ${
                    entry.directBonusStatus === 'credited'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  }`}
                >
                  {entry.directBonusStatus}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

